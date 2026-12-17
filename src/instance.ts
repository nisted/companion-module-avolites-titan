import {
	InstanceBase,
	InstanceStatus,
	type CompanionVariableValues,
	type InstanceTypes,
	type SomeCompanionConfigField,
} from '@companion-module/base'
import { GetConfigFields, type ModuleConfig } from './config.js'
import { UpdateVariableDefinitions } from './variables.js'
import { UpdateActions } from './actions.js'
import { UpdateFeedbacks } from './feedbacks.js'
import { type Handle } from './Interfaces/Handle.js'
import { UpdatePresets } from './presets.js'
import { TitanClient, TitanRefused } from './api/client.js'
import { booleanProperties, readBoolean, type BooleanState } from './state.js'
import { applyConnectionPage, consoleHost, fillConfig, numberSetting } from './settings.js'
import { isPlayback, playbacksFrom, playbackVar, type Playback, macrosFrom, type Macro } from './playbacks.js'

export interface TitanTypes extends InstanceTypes {
	config: ModuleConfig
	secrets: undefined
}

/** The settings that need a fresh connection when they change */
function connectionKey(config: ModuleConfig): string {
	return JSON.stringify([
		consoleHost(config),
		numberSetting(config, 'port'),
		numberSetting(config, 'timeout'),
		numberSetting(config, 'poll_interval'),
	])
}

export class ModuleInstance extends InstanceBase<TitanTypes> {
	config: ModuleConfig = {}
	handles: Handle[] = []
	playbacks: Playback[] = []
	/** The console's macros, for the Recall macro dropdown */
	macros: Macro[] = []
	imageList: Record<string, string> = {}
	state: BooleanState = {}
	connected = false
	softwareVersion = ''
	pollInterval: NodeJS.Timeout | null = null
	recording = false
	private client?: TitanClient
	private icons = new Map<string, { data: string; expires: number }>()
	private lastVariables: CompanionVariableValues = {}
	private resendTimer: NodeJS.Timeout | null = null
	private lastState: BooleanState = {}
	private lastKey = ''

	async init(config: ModuleConfig): Promise<void> {
		const next = { ...config }
		// An upgraded or brand new connection can arrive with gaps; fill them and save them back, or Companion greys out Save
		if (fillConfig(next)) this.saveConfig(next)
		this.config = next
		this.updateActions()
		this.updateFeedbacks()
		this.updateVariableDefinitions()
		this.updatePresets()
		this.publishState()
		this.connect()
	}

	async destroy(): Promise<void> {
		if (this.resendTimer) clearTimeout(this.resendTimer)
		this.resendTimer = null
		this.stop()
	}

	async configUpdated(config: ModuleConfig): Promise<void> {
		const next = { ...config }
		const filled = fillConfig(next)
		const fromPage = applyConnectionPage(this.config, next)
		await this.useConfig(next, filled || fromPage)
	}

	/** Start using a config (from the connection page or the Set connection settings action) */
	async useConfig(next: ModuleConfig, save: boolean): Promise<void> {
		if (save) this.saveConfig(next)
		const reconnect = connectionKey(next) !== this.lastKey
		this.config = next
		if (reconnect) this.connect()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields(this.config)
	}
	updateActions(): void {
		UpdateActions(this)
	}
	updateFeedbacks(): void {
		UpdateFeedbacks(this)
	}
	updatePresets(): void {
		UpdatePresets(this)
	}
	updateVariableDefinitions(): void {
		UpdateVariableDefinitions(this)
		// Companion can drop values that arrive with new definitions (playback names went blank after a restart,
		// 16 Dec): forget what was sent, so the next publish re-sends every value, and send them all again a second
		// later in case the first lot arrived too soon
		this.lastVariables = {}
		if (this.resendTimer) clearTimeout(this.resendTimer)
		this.resendTimer = setTimeout(() => {
			this.resendTimer = null
			this.lastVariables = {}
			this.publishState()
		}, 1000)
	}

	/** Companion's action recorder: console changes the module can see are recorded as actions */
	handleStartStopRecordActions(isRecording: boolean): void {
		this.recording = isRecording
		this.lastState = { ...this.state }
	}

	private stop(): void {
		if (this.pollInterval) clearTimeout(this.pollInterval)
		this.pollInterval = null
		this.client?.abort()
		this.client = undefined
	}

	private connect(): void {
		this.stop()
		this.lastKey = connectionKey(this.config)
		this.invalidate()
		const host = consoleHost(this.config)
		if (!host) {
			this.updateStatus(InstanceStatus.BadConfig, 'Enter a target IP address')
			return
		}
		const client = new TitanClient(
			host,
			numberSetting(this.config, 'port'),
			numberSetting(this.config, 'timeout') * 1000,
		)
		this.client = client
		this.updateStatus(InstanceStatus.Connecting)
		void this.refresh(client)
	}

	/** Send only the variables that changed, and re-check only the feedbacks whose state changed */
	private publishState(): void {
		const values: CompanionVariableValues = {
			connected: this.connected ? 1 : 0,
			software_version: this.softwareVersion,
			host: consoleHost(this.config),
		}
		for (const key of Object.keys(booleanProperties) as (keyof BooleanState)[]) {
			const v = this.state[key]
			values[key] = v === undefined ? 'unknown' : v ? 1 : 0
		}
		for (const p of this.playbacks) {
			values[playbackVar.legend(p.key)] = p.legend
			values[playbackVar.active(p.key)] = p.active ? 1 : 0
			values[playbackVar.picture(p.key)] = this.imageList[p.un] ?? ''
		}
		const changed: CompanionVariableValues = {}
		for (const [k, v] of Object.entries(values)) if (this.lastVariables[k] !== v) changed[k] = v
		if (Object.keys(changed).length === 0) return
		this.lastVariables = { ...this.lastVariables, ...changed }
		this.setVariableValues(changed)
		const feedbacks: string[] = Object.keys(booleanProperties).filter((k) => k in changed || 'connected' in changed)
		if ('connected' in changed || Object.keys(changed).some((k) => /^playback_.+_active$/.test(k)))
			feedbacks.push('playbackActive')
		if (feedbacks.length > 0) this.checkFeedbacks(...(feedbacks as [string, ...string[]]))
	}

	/** While Companion is recording, turn console changes into actions */
	private recordChanges(state: BooleanState): void {
		if (!this.recording) return
		const was = this.lastState
		if (state.blackout !== undefined && was.blackout !== undefined && state.blackout !== was.blackout) {
			this.recordAction({ actionId: 'blackoutDesk', options: { bo: state.blackout ? 'true' : 'false' } }, 'blackout')
		}
		if (state.blind !== undefined && was.blind !== undefined && state.blind !== was.blind) {
			this.recordAction(
				{
					actionId: 'programmerBlind',
					options: { enabled: state.blind, setChangesLive: false, fade: 0, overlap: 100 },
				},
				'blind',
			)
		}
		if (state.highlight !== undefined && was.highlight !== undefined && state.highlight !== was.highlight) {
			this.recordAction({ actionId: 'fixtureHighlight', options: {} })
		}
		this.lastState = { ...state }
	}

	private invalidate(): void {
		this.connected = false
		this.state = {}
		this.softwareVersion = ''
		this.imageList = {}
		const hadHandles = this.handles.length > 0
		this.handles = []
		this.playbacks = []
		this.icons.clear()
		if (hadHandles) {
			this.updateVariableDefinitions()
			this.updatePresets()
		}
		this.publishState()
		this.checkFeedbacks('image')
	}

	async sendCommands(paths: string[]): Promise<boolean> {
		const client = this.client
		if (!client) {
			this.log('warn', 'Not connected to Titan (no target IP), so nothing was sent')
			return false
		}
		try {
			await client.commands(paths)
			return this.client === client
		} catch (error) {
			if (this.client !== client) return false
			if (error instanceof TitanRefused) {
				// Titan answered, so the connection is fine: only this command was refused (rebel.3)
				const which = paths.length === 1 ? paths[0] : paths.join(' then ')
				this.log('warn', `Titan refused a command (${which}): ${error.message}`)
				return false
			}
			this.log('error', error instanceof Error ? error.message : String(error))
			this.invalidate()
			this.updateStatus(InstanceStatus.ConnectionFailure, 'Command failed; see log')
			return false
		}
	}

	async sendCommand(path: string): Promise<boolean> {
		return this.sendCommands([path])
	}

	private async refresh(client: TitanClient): Promise<void> {
		try {
			const version = await client.read('get/2/System/SoftwareVersion')
			const response = await client.read('handles')
			if (!Array.isArray(response)) throw new Error('Invalid Titan handles response')
			const handles = response.filter((value: unknown): value is Handle => {
				if (!value || typeof value !== 'object') return false
				const handle = value as Partial<Handle>
				return (
					typeof handle.titanId === 'number' &&
					typeof handle.legend === 'string' &&
					typeof handle.type === 'string' &&
					!!handle.userNumber &&
					['string', 'number'].includes(typeof handle.userNumber.hashCode)
				)
			})
			const state: BooleanState = {}
			for (const [key, property] of Object.entries(booleanProperties)) {
				try {
					state[key as keyof BooleanState] = readBoolean(
						await client.read(`get/2/${property.member.replaceAll('.', '/')}`),
					)
				} catch {
					// An unavailable property is unknown, not a false state or a desk disconnect.
				}
			}
			if (this.client !== client) return
			const playbacks = playbacksFrom(handles)
			const macros = macrosFrom(handles)
			const macrosChanged = JSON.stringify(macros) !== JSON.stringify(this.macros)
			const shape = (list: Playback[]): string => JSON.stringify(list.map((p) => [p.un, p.legend, !!p.icon, p.titanId]))
			const playbacksChanged = shape(playbacks) !== shape(this.playbacks)
			this.handles = handles
			this.playbacks = playbacks
			this.macros = macros
			if (macrosChanged) this.updateActions()
			if (playbacksChanged) this.updateVariableDefinitions()
			this.recordChanges(state)
			this.state = state
			this.softwareVersion = typeof version === 'string' || typeof version === 'number' ? String(version) : ''
			this.connected = true
			// Presets only change when the playbacks' numbers, names or pictures do, not when one goes active
			if (playbacksChanged) this.updatePresets()
			this.updateStatus(InstanceStatus.Ok)
			this.publishState()
			const images: Record<string, string> = {}
			const icons = new Map<string, { data: string; expires: number }>()
			// Playbacks last, so a palette or group with the same user number can't take a playback's picture
			const ordered = [...handles.filter((h) => !isPlayback(h)), ...handles.filter((h) => isPlayback(h))]
			for (const handle of ordered) {
				if (typeof handle.icon !== 'string' || !handle.icon) continue
				try {
					let icon = icons.get(handle.icon) ?? this.icons.get(handle.icon)
					if (!icon || icon.expires <= Date.now())
						icon = { data: await client.image(handle.icon), expires: Date.now() + 30000 }
					icons.set(handle.icon, icon)
					images[String(handle.userNumber.hashCode)] = icon.data
				} catch {
					// One broken picture must not prevent state updates for the whole desk.
				}
			}
			if (this.client !== client) return
			this.icons = icons
			const imagesChanged = JSON.stringify(images) !== JSON.stringify(this.imageList)
			this.imageList = images
			if (imagesChanged) {
				this.checkFeedbacks('image')
				this.publishState()
			}
		} catch (error) {
			if (this.client !== client) return
			this.invalidate()
			this.updateStatus(InstanceStatus.ConnectionFailure, error instanceof Error ? error.message : String(error))
		} finally {
			if (this.client === client) {
				// Schedule after completion so slow requests cannot overlap the next poll.
				this.pollInterval = setTimeout(
					() => {
						void this.refresh(client)
					},
					numberSetting(this.config, 'poll_interval') * 1000,
				)
			}
		}
	}
}
