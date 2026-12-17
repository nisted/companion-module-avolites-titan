import type {
	CompanionInputFieldCheckbox,
	CompanionInputFieldDropdown,
	CompanionInputFieldNumber,
	CompanionInputFieldTextInput,
} from '@companion-module/base'
import { checked } from './options.js'

// Labels and choices are upstream's. Rebel changes: every field takes an expression (base 2.x does that by
// itself), values an expression makes are checked by the module and logged if they don't fit, and every field
// has a tooltip saying what it does, what it takes and its default.

const exprNote = ' Can be an expression.'

export const CLACTION: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Action',
	id: 'cuelistaction',
	default: 'Play',
	choices: [
		{ label: 'Go', id: 'Play' },
		{ label: 'Go Back', id: 'GoBack' },
	],
	tooltip:
		'Go fires the next cue; Go Back goes to the previous cue. Default: Go. As an expression: Play or GoBack.' +
		exprNote,
})

export const CUENUMBER: CompanionInputFieldTextInput = checked({
	type: 'textinput',
	label: 'Cue number',
	id: 'cn',
	default: '1',
	useVariables: true,
	tooltip:
		"Cue number from 1 to 9999. Supports Companion variables, resolved when the action runs. Default: 1. Anything that isn't a number from 1 to 9999 is skipped and logged.",
})

export const FADETIME: CompanionInputFieldNumber = checked({
	type: 'number',
	label: 'Fade time',
	id: 'ft',
	default: 0,
	min: 0,
	max: 9999,
	tooltip:
		"Fade time in seconds, 0 to 9999. Default: 0. Will be ignored if 'Use master fade time' is ticked." + exprNote,
})

export const USERMASTERFADETIME: CompanionInputFieldCheckbox = checked({
	type: 'checkbox',
	label: 'Use master fade time',
	id: 'masterft',
	default: true,
	tooltip:
		'When ticked, Titan uses its master release time and ignores Fade time. Default: ticked. As an expression: true/false (or 1/0, on/off).' +
		exprNote,
})

export const PERCENTAGE: CompanionInputFieldNumber = checked({
	type: 'number',
	label: 'Percentage (0->100)',
	id: 'percentage',
	default: 100,
	min: 0,
	max: 100,
	tooltip: 'Level in percent, 0 to 100. Default: 100.' + exprNote,
})

export const ONOFF: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'On/Off',
	id: 'onoff',
	default: 'on',
	choices: [
		{ label: 'On', id: 'on' },
		{ label: 'Off', id: 'off' },
	],
	tooltip: 'On or Off. Default: On. As an expression: on or off.' + exprNote,
})

export const ONOFFDMX: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'On/Off',
	id: 'onoffdmx',
	default: 'on',
	choices: [
		{ label: 'Disable DMX', id: 'on' },
		{ label: 'Enable DMX', id: 'off' },
	],
	tooltip:
		'Disable DMX freezes the DMX output; Enable DMX lets it run again. Default: Disable DMX. As an expression: on (= disable) or off (= enable).' +
		exprNote,
})

export const USERNUMBER: CompanionInputFieldNumber = checked({
	type: 'number',
	label: 'User number',
	id: 'un',
	default: 1,
	min: 1,
	max: 9999,
	tooltip: "The handle's user number in Titan, 1 to 9999 (decimals such as 2.5 are allowed). Default: 1." + exprNote,
})

/**
 * Rebel: the macro to recall, picked from the macros the console reports, or typed (a user number, or an
 * expression). Stored under the same id as upstream's user number field, so existing buttons keep working.
 */
export function macroField(macros: { un: string; legend: string }[]): CompanionInputFieldDropdown {
	const choices = macros.length
		? macros.map((m) => ({ id: m.un, label: m.legend ? `${m.un}: ${m.legend}` : m.un }))
		: [{ id: '1', label: '1 (no macros read from the console yet)' }]
	return checked({
		type: 'dropdown',
		label: 'Macro',
		id: 'un',
		default: choices[0].id,
		allowCustom: true,
		choices,
		tooltip:
			"The macro to recall: pick one of the console's macros (number and name, read from Titan and kept up to date), " +
			'or type its user number, e.g. 5 or 2.5. Default: the first macro on the console.' +
			exprNote,
	})
}

export const ALWAYSREFIRE: CompanionInputFieldCheckbox = checked({
	type: 'checkbox',
	label: 'Always Refire',
	id: 'refire',
	default: true,
	tooltip:
		'When ticked, the playback fires again even if it is already at this level. Default: ticked. As an expression: true/false.' +
		exprNote,
})

export const BOSTATE: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Blackout state',
	tooltip:
		'Enable turns the desk blackout on; Disable turns it off. Default: Enable. As an expression: true (enable) or false (disable).' +
		exprNote,
	id: 'bo',
	default: 'true',
	choices: [
		{ label: 'Enable', id: 'true' },
		{ label: 'Disable', id: 'false' },
	],
})

export const AUTOFIRE: CompanionInputFieldCheckbox = checked({
	type: 'checkbox',
	label: 'Fire next cue automatically',
	tooltip:
		'If checked the next cue will be selected then fired; unticked, it is only selected. Default: ticked. As an expression: true/false.' +
		exprNote,
	id: 'af',
	default: true,
})

export const ADV_DECR: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Action',
	id: 'adv_decr',
	default: 'AdvanceNextStep',
	choices: [
		{ label: 'Next', id: 'AdvanceNextStep' },
		{ label: 'Previous', id: 'DecrementNextStep' },
	],
	tooltip:
		'Next moves the next step forward one; Previous moves it back one. Nothing fires. Default: Next. As an expression: AdvanceNextStep or DecrementNextStep.' +
		exprNote,
})

export const RESETIFPLAYING: CompanionInputFieldCheckbox = checked({
	type: 'checkbox',
	label: 'Reset if playing',
	tooltip: 'If checked the timeline will be reset if it is already playing. Default: ticked.' + exprNote,
	id: 'resetifplaying',
	default: true,
})

export const PASSWORD: CompanionInputFieldTextInput = checked({
	type: 'textinput',
	label: 'Password',
	id: 'password',
	default: '1234',
	tooltip: 'Master password is 68340. Use it if you want the unlock to work all the time. Default: 1234.' + exprNote,
})

export const LOCK_ACTION: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Lock action',
	id: 'lock_action',
	default: 'LockConsole',
	choices: [
		{ label: 'Lock', id: 'LockConsole' },
		{ label: 'Unlock', id: 'UnlockConsole' },
	],
	tooltip: 'Lock or unlock the console. Default: Lock.' + exprNote,
})

export const TIMELINE_ACTION: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Action',
	id: 'timeline_action',
	default: 'PlayTimeline',
	choices: [
		{ label: 'Play', id: 'PlayTimeline' },
		{ label: 'Play (reset)', id: 'PlayResetTimeline' },
		{ label: 'Pause', id: 'PauseTimeline' },
		{ label: 'Reset', id: 'ResetTimeline' },
		{ label: 'Stop', id: 'StopTimeline' },
	],
	tooltip:
		'What to do to the timeline: Play, Play (reset) from the start, Pause, Reset or Stop. Default: Play. As an expression: the choice id, e.g. PauseTimeline.' +
		exprNote,
})

export const TIMECODE_SELECT: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Select',
	id: 'tc_select',
	default: 'TimecodeOne',
	choices: [
		{ label: 'Timecode One', id: 'TimecodeOne' },
		{ label: 'Timecode Two', id: 'TimecodeTwo' },
		{ label: 'Timecode Three', id: 'TimecodeThree' },
		{ label: 'Timecode Four', id: 'TimecodeFour' },
	],
	tooltip:
		"Which of Titan's four timecode players. Default: Timecode One. As an expression: TimecodeOne to TimecodeFour." +
		exprNote,
})

export const TIMECODE_ACTION: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Action',
	id: 'tc_action',
	default: 'Play',
	choices: [
		{ label: 'Play', id: 'Play' },
		{ label: 'Pause', id: 'Pause' },
		{ label: 'Reset', id: 'Reset' },
	],
	tooltip: 'Play, Pause or Reset the timecode player. Default: Play.' + exprNote,
})

export const TIMECODE_SOURCE: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Timecode Source',
	id: 'tc_source',
	default: 'Internal',
	choices: [
		{ label: 'Internal', id: 'Internal' },
		{ label: 'MIDI', id: 'UsbExpert' },
		{ label: 'Winamp', id: 'Winamp' },
		{ label: 'Clock', id: 'System' },
		{ label: 'SMPTE', id: 'Smpte' },
	],
	tooltip:
		'Where the timecode player takes its time from: Internal, MIDI, Winamp, Clock (system clock) or SMPTE. Default: Internal. As an expression: Internal, UsbExpert, Winamp, System or Smpte.' +
		exprNote,
})

// Rebel (rebel.2): relative level steps
export const STEP_DIRECTION: CompanionInputFieldDropdown = checked({
	type: 'dropdown',
	label: 'Direction',
	id: 'direction',
	default: 'up',
	choices: [
		{ label: 'Up', id: 'up' },
		{ label: 'Down', id: 'down' },
	],
	tooltip:
		'Up raises the playback level by the step; Down lowers it. Default: Up. As an expression: up or down.' + exprNote,
})

export const STEP_PERCENT: CompanionInputFieldNumber = checked({
	type: 'number',
	label: 'Step (%)',
	id: 'step',
	default: 5,
	min: 0.01,
	max: 100,
	step: 0.01,
	tooltip:
		'How far each press moves the level, in percent of full, 0.01 to 100 (decimals allowed; one Grid fader step is 100/127, about 0.79). Titan adds it to wherever the playback is now, so it follows the desk. Default: 5.' +
		exprNote,
})

export const STEP_REFIRE: CompanionInputFieldCheckbox = checked({
	type: 'checkbox',
	label: 'Always Refire',
	id: 'refire',
	default: false,
	tooltip:
		'When ticked, the playback is fired again on every step (restarting its LTP values). Default: unticked, so stepping only changes the level.' +
		exprNote,
})
