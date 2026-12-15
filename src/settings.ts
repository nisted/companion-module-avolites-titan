// Rebel Titan: the connection settings that the 'Set connection settings' action can change, the Change back
// pattern used on the connection page, and the IP field that picks from this computer's networks.
// Same design as the other Rebels (OSCPoint, QLab, V-160HD, SQ), written for one console per connection.
import { networkInterfaces } from 'node:os'
import type { JsonObject, JsonValue } from '@companion-module/base'
import { str } from './options.js'

export type Config = JsonObject

export const Defaults = {
	host: '127.0.0.1',
	port: 4430,
	poll_interval: 5,
	timeout: 5,
} as const

/** Ranges shown in tooltips and checked by the action */
export const Ranges = {
	port: { min: 1, max: 65535 },
	poll_interval: { min: 1, max: 60 },
	timeout: { min: 1, max: 30 },
} as const

// ---------------------------------------------------------------------------------------------
// This computer's networks (rule 8: type the full IP, or pick a network and type the last number)

export interface LocalNetwork {
	prefix: string
	address: string
	name: string
}

/** This computer's IPv4 networks, as the first three numbers ("10.66.200.") and the full address */
export function localNetworks(): LocalNetwork[] {
	const out: LocalNetwork[] = []
	let ifaces: ReturnType<typeof networkInterfaces>
	try {
		ifaces = networkInterfaces()
	} catch {
		return out
	}
	for (const [name, list] of Object.entries(ifaces)) {
		for (const a of list ?? []) {
			if (a.family !== 'IPv4' || a.internal) continue
			const parts = a.address.split('.')
			if (parts.length !== 4) continue
			const prefix = parts.slice(0, 3).join('.') + '.'
			if (!out.some((n) => n.prefix === prefix)) out.push({ prefix, address: a.address, name })
		}
	}
	return out
}

export interface NetChoice {
	id: string
	label: string
	here: LocalNetwork | null
}

/** The tickbox id for one network choice: net_10_66_200, net_full */
export function netKey(choice: string): string {
	return `net_${choice === 'full' ? 'full' : choice.replace(/\.$/, '').replace(/\./g, '_')}`
}

/** The network choices: this computer's networks, a saved one that isn't here, and Type the full IP */
export function netOptions(config: Config | undefined, nets: LocalNetwork[] = localNetworks()): NetChoice[] {
	const list: NetChoice[] = nets.map((n) => ({ id: n.prefix, label: `${n.prefix}…`, here: n }))
	const saved = config?.net
	if (typeof saved === 'string' && saved !== 'full' && saved !== 'none' && !list.some((c) => c.id === saved)) {
		list.push({ id: saved, label: `${saved}… (not on this computer)`, here: null })
	}
	list.push({ id: 'full', label: 'Type the full IP', here: null })
	return list
}

/**
 * Keep the network tickboxes and the stored network (config.net) in step. The tickboxes win when the page has
 * them; only one can be ticked, and if a newly ticked one sits beside the old one, the new one wins.
 */
export function syncNetTicks(config: Config, nets: LocalNetwork[] = localNetworks()): void {
	const all = Object.keys(config).filter((k) => k.startsWith('net_') && typeof config[k] === 'boolean')
	if (all.length === 0) {
		for (const o of netOptions(config, nets)) config[netKey(o.id)] = o.id === config.net
		return
	}
	const ticked = all.filter((k) => config[k] === true)
	let pick: string | null = null
	if (ticked.length > 0) {
		const old = typeof config.net === 'string' ? netKey(config.net) : ''
		const chosen = ticked.find((k) => k !== old) ?? ticked[0]
		pick = chosen === 'net_full' ? 'full' : chosen.slice(4).replace(/_/g, '.') + '.'
	}
	config.net = pick ?? 'none'
	for (const k of all) config[k] = false
	if (pick) config[netKey(pick)] = true
	for (const o of netOptions(config, nets)) if (config[netKey(o.id)] === undefined) config[netKey(o.id)] = false
}

/** The IP the module talks to: set by an action, else network + last number, else the full IP typed */
export function consoleHost(config: Config | undefined): string {
	if (config?.host_set === true) return str(config?.host)
	const net = str(config?.net) || 'full'
	if (net === 'none') return ''
	if (net !== 'full' && /^\d{1,3}\.\d{1,3}\.\d{1,3}\.$/.test(net)) {
		const last = str(config?.octet)
		return /^\d{1,3}$/.test(last) && Number(last) <= 255 ? net + last : ''
	}
	return str(config?.host)
}

export function numberSetting(config: Config | undefined, id: keyof typeof Ranges): number {
	const range = Ranges[id]
	const n = Number(config?.[id])
	return Number.isInteger(n) && n >= range.min && n <= range.max ? n : Defaults[id]
}

/**
 * Fill in anything missing (new fields on an older connection, or a fresh one) and keep the network tickboxes
 * in step. Returns whether anything changed, so the caller saves it back (Companion greys out Save otherwise).
 */
export function fillConfig(config: Config): boolean {
	const before = JSON.stringify(config)
	if (typeof config.host !== 'string') config.host = Defaults.host
	for (const id of ['port', 'poll_interval', 'timeout'] as const) {
		if (typeof config[id] !== 'number' || !Number.isFinite(config[id])) config[id] = Defaults[id]
	}
	if (typeof config.net !== 'string') config.net = 'full'
	if (typeof config.octet !== 'string') config.octet = ''
	for (const f of Settable) {
		if (typeof config[setId(f.id)] !== 'boolean') config[setId(f.id)] = false
		if (typeof config[changeBackId(f.id)] !== 'boolean') config[changeBackId(f.id)] = false
	}
	syncNetTicks(config)
	return JSON.stringify(config) !== before
}

// ---------------------------------------------------------------------------------------------
// The 'Set connection settings' action

export interface SettableField {
	id: 'host' | 'port' | 'poll_interval' | 'timeout'
	label: string
	hint: string
	kind: 'host' | 'whole'
}

export const Settable: SettableField[] = [
	{ id: 'host', label: 'Target IP', hint: 'An IPv4 address, e.g. 192.168.1.20.', kind: 'host' },
	{ id: 'port', label: 'Target Port', hint: 'A whole number from 1 to 65535 (Titan default 4430).', kind: 'whole' },
	{
		id: 'poll_interval',
		label: 'Check the console every (seconds)',
		hint: 'Whole seconds, 1 to 60 (default 5).',
		kind: 'whole',
	},
	{
		id: 'timeout',
		label: 'Give up on a request after (seconds)',
		hint: 'Whole seconds, 1 to 30 (default 5).',
		kind: 'whole',
	},
]

export const setId = (id: string): string => `${id}_set`
export const changeBackId = (id: string): string => `${id}_back`
export const SavedId = 'action_saved'

type Parsed = { ok: true; value: JsonValue } | { ok: false; why: string }

const IPv4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

/** Check a value given to the action for one field; return what the config holds */
export function parseSetting(field: SettableField, text: string): Parsed {
	const t = text.trim()
	if (field.kind === 'host') {
		return IPv4.test(t) ? { ok: true, value: t } : { ok: false, why: 'needs an IPv4 address such as 192.168.1.20' }
	}
	const range = Ranges[field.id as keyof typeof Ranges]
	if (!/^\d+$/.test(t)) return { ok: false, why: `needs a whole number from ${range.min} to ${range.max}` }
	const n = Number(t)
	if (n < range.min || n > range.max)
		return { ok: false, why: `needs a whole number from ${range.min} to ${range.max}` }
	return { ok: true, value: n }
}

function savedValues(config: Config | undefined): Record<string, JsonValue> {
	try {
		const parsed: unknown = JSON.parse(str(config?.[SavedId]) || '{}')
		return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, JsonValue>) : {}
	} catch {
		return {}
	}
}

function storeSaved(config: Config, saved: Record<string, JsonValue>): void {
	if (Object.keys(saved).length > 0) config[SavedId] = JSON.stringify(saved)
	else delete config[SavedId]
}

/**
 * A config just saved from the connection page. A field the action has set keeps the action's value unless its
 * Change back tickbox is ticked; Change back brings back what was there before the action changed it.
 * @returns whether newConfig was changed (so it must be saved back)
 */
export function applyConnectionPage(oldConfig: Config | undefined, newConfig: Config): boolean {
	const before = JSON.stringify(newConfig)
	const saved = savedValues(oldConfig)
	for (const field of Settable) {
		const id = field.id
		const owned = oldConfig?.[setId(id)] === true
		if (owned && newConfig[changeBackId(id)] === true) {
			if (id in saved) {
				if (saved[id] === null) delete newConfig[id]
				else newConfig[id] = saved[id]
			}
			delete saved[id]
			newConfig[setId(id)] = false
		} else if (owned) {
			newConfig[id] = oldConfig[id] ?? null
			newConfig[setId(id)] = true
		} else {
			newConfig[setId(id)] = false
		}
		newConfig[changeBackId(id)] = false
	}
	storeSaved(newConfig, saved)
	return JSON.stringify(newConfig) !== before
}

/**
 * Values from the 'Set connection settings' action. Blank = leave alone; values that don't fit are skipped and
 * reported through warn.
 * @returns the new config, or null if nothing changed
 */
export function applyActionSettings(
	config: Config,
	values: Record<string, unknown>,
	warn: (message: string) => void,
): Config | null {
	const next: Config = { ...config }
	const saved = savedValues(config)
	let changed = false
	for (const field of Settable) {
		const raw = values[field.id]
		const text = str(raw)
		if (text === '') continue
		const parsed = parseSetting(field, text)
		if (!parsed.ok) {
			warn(`Set connection settings: "${field.label}" ${parsed.why}, and "${text}" isn't. Left it as it was.`)
			continue
		}
		if (next[setId(field.id)] !== true) {
			// The network tickboxes and last number are left alone, so Change back restores them as they were
			saved[field.id] = config[field.id] ?? null
			next[setId(field.id)] = true
			changed = true
		}
		if (JSON.stringify(next[field.id]) !== JSON.stringify(parsed.value)) {
			next[field.id] = parsed.value
			changed = true
		}
	}
	if (!changed) return null
	storeSaved(next, saved)
	return next
}

/** What a field shows while an action has set it */
export function shownValue(config: Config | undefined, id: string): string {
	const v = config?.[id]
	return str(v) || 'blank'
}
