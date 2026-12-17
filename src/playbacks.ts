// Rebel: per-playback information from Titan's handle list (name, on/off, picture) for variables, feedbacks and
// presets. Titan's WebAPI can't report a playback's level, only whether it is active.
import type { Handle } from './Interfaces/Handle.js'

/** Handle types that are playbacks (Titan 15.1 reports cue playbacks as cueHandle) */
export const PlaybackTypes = ['cueHandle', 'cueListHandle', 'chaseHandle']

export interface Playback {
	/** The user number as Titan shows it, e.g. "1" or "2.5" */
	un: string
	/** Variable-safe key: 1, 2_5 */
	key: string
	legend: string
	active: boolean
	titanId: number
	icon: string | null
}

export function isPlayback(handle: Handle): boolean {
	return PlaybackTypes.includes(handle.type)
}

export function playbackKey(un: string): string {
	return un.replace(/[^0-9]/g, '_')
}

/** The playbacks in a handle list, one per user number, sorted by user number */
export function playbacksFrom(handles: Handle[]): Playback[] {
	const byUn = new Map<string, Playback>()
	for (const h of handles) {
		if (!isPlayback(h)) continue
		const un = String(h.userNumber.hashCode).trim()
		if (!/^\d+(?:\.\d+)?$/.test(un) || byUn.has(un)) continue
		byUn.set(un, {
			un,
			key: playbackKey(un),
			legend: h.legend,
			active: h.active === true,
			titanId: h.titanId,
			icon: typeof h.icon === 'string' && h.icon ? h.icon : null,
		})
	}
	return [...byUn.values()].sort((a, b) => Number(a.un) - Number(b.un))
}

/** A macro on the console: its user number and name (Titan reports macros as macroHandle) */
export interface Macro {
	un: string
	legend: string
}

/** The console's macros, one per user number, sorted by user number */
export function macrosFrom(handles: Handle[]): Macro[] {
	const byUn = new Map<string, Macro>()
	for (const h of handles) {
		if (h.type !== 'macroHandle') continue
		const un = String(h.userNumber?.hashCode ?? '').trim()
		if (!/^\d+(?:\.\d+)?$/.test(un) || byUn.has(un)) continue
		byUn.set(un, { un, legend: String(h.legend ?? '').trim() })
	}
	return [...byUn.values()].sort((a, b) => Number(a.un) - Number(b.un))
}

/** Variable ids for one playback */
export const playbackVar = {
	legend: (key: string): string => `playback_${key}_legend`,
	active: (key: string): string => `playback_${key}_active`,
	picture: (key: string): string => `playback_${key}_picture`,
}
