import type { CompanionActionDefinition, CompanionActionDefinitions } from '@companion-module/base'
import type { ModuleInstance } from './instance.js'
import * as fields from './fields.js'
import { getCommonActions } from './actions/common.js'
import { bool, choice, num, userNumber, type Options } from './options.js'
import { applyActionSettings, Settable } from './settings.js'

type Callback = (options: Options) => Promise<void>

/** An action whose option checks log a plain reason and send nothing when a value doesn't fit */
export function checkedAction(
	self: ModuleInstance,
	name: string,
	options: CompanionActionDefinition['options'],
	run: Callback,
	description?: string,
): CompanionActionDefinition {
	return {
		name,
		description,
		options,
		callback: async (action): Promise<void> => {
			try {
				await run(action.options)
			} catch (error) {
				self.log('warn', `${name}: ${error instanceof Error ? error.message : String(error)}. Nothing was sent.`)
			}
		},
	}
}

/** Every action's definition (presets read their option defaults from here) */
export function buildActions(self: ModuleInstance): CompanionActionDefinitions {
	const send = async (path: string): Promise<boolean> => self.sendCommand(path)
	const a = (
		name: string,
		options: CompanionActionDefinition['options'],
		run: Callback,
		description?: string,
	): CompanionActionDefinition => checkedAction(self, name, options, run, description)

	const actions: CompanionActionDefinitions = {
		...getCommonActions(self),
		playbackAtPercentage: a(
			'Playback @ Percentage',
			[fields.USERNUMBER, fields.PERCENTAGE, fields.ALWAYSREFIRE],
			async (o) => {
				const un = userNumber(o)
				const level = num(o, 'percentage', 'Percentage', 0, 100) / 100
				const refire = bool(o, 'refire', 'Always Refire')
				await send(
					`script/2/Playbacks/FirePlaybackAtLevel?handle_userNumber=${un}&level_level=${level}&alwaysRefire=${refire}`,
				)
			},
		),
		playbackFlash: a('Playback Flash', [fields.USERNUMBER, fields.ONOFF, fields.ALWAYSREFIRE], async (o) => {
			const un = userNumber(o)
			const level = choice(o, fields.ONOFF) === 'on' ? '1' : '0'
			const refire = bool(o, 'refire', 'Always Refire')
			await send(
				`script/2/Playbacks/FirePlaybackAtLevel?handle_userNumber=${un}&level_level=${level}&alwaysRefire=${refire}`,
			)
		}),
		playbackSwop: a('Playback Swop', [fields.USERNUMBER, fields.ONOFF], async (o) => {
			const un = userNumber(o)
			const command = choice(o, fields.ONOFF) === 'on' ? 'SwopPlayback' : 'ClearSwopPlayback'
			await send(`script/2/Playbacks/${command}?handle_userNumber=${un}`)
		}),
		cuelistGo: a('Cuelist GO / BACK', [fields.USERNUMBER, fields.CLACTION], async (o) => {
			const un = userNumber(o)
			await send(`script/2/CueLists/${choice(o, fields.CLACTION)}?handle_userNumber=${un}`)
		}),
		cuelistSetNextCue: a('Cuelist set next cue', [fields.USERNUMBER, fields.CUENUMBER, fields.AUTOFIRE], async (o) => {
			const un = userNumber(o)
			const cueNumber = num(o, 'cn', 'Cue number', 1, 9999)
			const autofire = bool(o, 'af', 'Fire next cue automatically')
			const success = await send(`script/2/CueLists/SetNextCue?handle_userNumber=${un}&stepNumber=${cueNumber}`)
			if (success && autofire) await send(`script/2/CueLists/Play?handle_userNumber=${un}`)
		}),
		cuelistAdvDecrNextStep: a(
			'Cuelist advance/decrement next step',
			[fields.USERNUMBER, fields.ADV_DECR],
			async (o) => {
				const un = userNumber(o)
				await send(`script/2/CueLists/${choice(o, fields.ADV_DECR)}?handle_userNumber=${un}`)
			},
		),
		releasePlayback: a(
			'Release playback',
			[fields.USERNUMBER, fields.FADETIME, fields.USERMASTERFADETIME],
			async (o) => {
				const un = userNumber(o)
				const ft = num(o, 'ft', 'Fade time', 0, 9999)
				const master = bool(o, 'masterft', 'Use master fade time')
				await send(
					`script/2/Playbacks/ReleasePlayback?handle_userNumber=${un}&fadeTime=${ft}&useMasterReleaseTime=${master}`,
				)
			},
		),
		releaseAllPlaybacks: a('Release all playbacks', [fields.FADETIME, fields.USERMASTERFADETIME], async (o) => {
			const ft = num(o, 'ft', 'Fade time', 0, 9999)
			const master = bool(o, 'masterft', 'Use master fade time')
			await send(`script/2/Playbacks/ReleaseAllPlaybacks?fadeTime=${ft}&useMasterReleaseTime=${master}`)
		}),
		recallMacro: a('Recall macro', [fields.macroField(Array.isArray(self.macros) ? self.macros : [])], async (o) => {
			await send(`script/2/UserMacros/RecallMacro?handle_userNumber=${userNumber(o)}`)
		}),
		blackoutDesk: a('Blackout desk', [fields.BOSTATE], async (o) => {
			await send(`script/2/Masters/BlackOutDesk?deskBlackOutState=${choice(o, fields.BOSTATE)}`)
		}),
		setGrandMasterFaderLevel: a('Set grand master fader level', [fields.PERCENTAGE], async (o) => {
			const value = num(o, 'percentage', 'Percentage', 0, 100)
			await send(`script/2/Masters/SetGrandMasterFaderLevel?oldValue=&value=${value}`)
		}),
		tapTempo: a('Tap tempo', [fields.USERNUMBER], async (o) => {
			await send(`script/2/Playbacks/TapTempo?handle_userNumber=${userNumber(o)}&panelTimeStamp=`)
		}),
		timelineControl: a('Timeline control', [fields.USERNUMBER, fields.TIMELINE_ACTION], async (o) => {
			const un = userNumber(o)
			await send(`script/2/Timelines/${choice(o, fields.TIMELINE_ACTION)}?handle_userNumber=${un}`)
		}),
		releaseTimeline: a('Release timeline', [fields.USERNUMBER], async (o) => {
			await send(`script/2/Timelines/ReleaseTimeline?handle_userNumber=${userNumber(o)}`)
		}),
		timelineReleaseAll: a('Timeline - Release all', [], async () => {
			await send(`script/2/Timelines/ReleaseAllTimelines`)
		}),
		freezeDmx: a('Enable / Disable DMX Out', [fields.ONOFFDMX], async (o) => {
			const command = choice(o, fields.ONOFFDMX) === 'on' ? 'true' : 'false'
			await send(`script/2/Dmx/FreezeDmx?freeze=${command}`)
		}),
		timecodeSource: a('Timecode - Set source', [fields.TIMECODE_SELECT, fields.TIMECODE_SOURCE], async (o) => {
			await send(
				`script/2/Timecode/${choice(o, fields.TIMECODE_SELECT)}/SetSource?source=${choice(o, fields.TIMECODE_SOURCE)}`,
			)
		}),
		timecodeAction: a('Timecode control', [fields.TIMECODE_SELECT, fields.TIMECODE_ACTION], async (o) => {
			await send(`script/2/Timecode/${choice(o, fields.TIMECODE_SELECT)}/${choice(o, fields.TIMECODE_ACTION)}`)
		}),
		playbackLevelStep: a(
			'Playback level up/down (Rebel)',
			[fields.USERNUMBER, fields.STEP_DIRECTION, fields.STEP_PERCENT, fields.STEP_REFIRE],
			async (o) => {
				const un = userNumber(o)
				const step = num(o, 'step', 'Step (%)', 0.01, 100) / 100
				const delta = choice(o, fields.STEP_DIRECTION) === 'down' ? -step : step
				const refire = bool(o, 'refire', 'Always Refire')
				await send(
					`script/2/Playbacks/FirePlaybackAtLevel?handle_userNumber=${un}&level_levelDelta=${delta}&alwaysRefire=${refire}`,
				)
			},
			"Moves a playback's level up or down by a step from wherever it is now. Titan does the sum, so it stays in step with the desk even if the fader is moved there.",
		),
		connectionSetSettings: {
			name: 'Set connection settings',
			description:
				"Changes this connection's settings. Fill in only what you want to change; blank = leave as is. Anything set here shows on the " +
				'connection page as set by an action, with a Change back tickbox. Put it in a trigger on "variable changed" to drive the connection from a variable.',
			options: Settable.map((f) => ({
				type: 'textinput' as const,
				id: f.id,
				label: f.label,
				default: '',
				useVariables: true,
				tooltip: `${f.hint} Blank (default) = leave as is. Values that don't fit are skipped and logged. Can be an expression.`,
			})),
			callback: async (action): Promise<void> => {
				const next = applyActionSettings(self.config, action.options, (message) => self.log('warn', message))
				if (next === null) return
				await self.useConfig(next, true)
			},
		},
	}
	return actions
}

export function UpdateActions(self: ModuleInstance): void {
	self.setActionDefinitions(buildActions(self))
}
