import type { ModuleInstance, TitanTypes } from './instance.js'
import {
	combineRgb,
	type CompanionButtonStyleProps,
	type CompanionPresetDefinitions,
	type CompanionPresetSection,
	type CompanionPresetGroup,
	type JsonValue,
	type SomeButtonGraphicsElement,
	type SomePresetLayeredFeedbackEntry,
} from '@companion-module/base'
import { buildActions } from './actions.js'
import { optionDefaults } from './options.js'
import { playbackVar, type Playback } from './playbacks.js'

const white = combineRgb(255, 255, 255)
const black = combineRgb(0, 0, 0)
const red = combineRgb(180, 0, 0)
const purple = combineRgb(102, 51, 153)

// The connection label in a preset's variables is replaced by Companion with this connection's own label
const v = (id: string): string => `$(titan:${id})`
const expr = (value: string): { value: string; isExpression: true } => ({ value, isExpression: true })

/**
 * A button face showing the playback's picture if the console has one, otherwise its name, with a small label
 * along the bottom. The background turns purple while the playback is active.
 */
function face(
	p: Playback,
	label: string,
): { elements: SomeButtonGraphicsElement[]; feedbacks: SomePresetLayeredFeedbackEntry<TitanTypes>[] } {
	const picture = v(playbackVar.picture(p.key))
	const top = label ? 75 : 100
	const elements: SomeButtonGraphicsElement[] = [
		{
			type: 'box',
			id: 'bg',
			name: 'Background (purple while active)',
			x: 0,
			y: 0,
			width: 100,
			height: 100,
			color: black,
		},
		{
			type: 'image',
			id: 'picture',
			name: 'Picture from Titan',
			x: 0,
			y: 0,
			width: 100,
			height: top,
			fillMode: 'fit',
			base64Image: expr(picture),
			enabled: expr(`${picture} != ''`),
		},
		{
			type: 'text',
			id: 'name',
			name: 'Name from Titan (when there is no picture)',
			x: 0,
			y: 0,
			width: 100,
			height: top,
			text: v(playbackVar.legend(p.key)),
			fontsizeAllowShrink: true,
			color: white,
			halign: 'center',
			valign: 'center',
			enabled: expr(`${picture} == ''`),
		},
	]
	if (label) {
		elements.push({
			type: 'text',
			id: 'label',
			name: 'Label',
			x: 0,
			y: 75,
			width: 100,
			height: 25,
			text: label,
			fontsizeAllowShrink: true,
			color: white,
			halign: 'center',
			valign: 'center',
		})
	}
	return {
		elements,
		feedbacks: [
			{
				feedbackId: 'playbackActive',
				options: { un: Number(p.un) },
				styleOverrides: [{ elementId: 'bg', elementProperty: 'color', override: purple }],
			},
		],
	}
}

type PresetFeedback = {
	feedbackId: string
	options: Record<string, JsonValue>
	style: Partial<CompanionButtonStyleProps>
}

interface Button {
	id: string
	text: string
	actionId: string
	options?: Record<string, JsonValue>
	feedback?: string
	bgcolor?: number
}

/**
 * Every preset fills every option of its actions and feedbacks with a real value: Companion 5 skips an action or
 * feedback whose options include a blank (Rebels rule, 16 Nov).
 */
export function UpdatePresets(self: ModuleInstance): void {
	const definitions = buildActions(self)
	const filled = (actionId: string, options: Record<string, JsonValue> = {}): Record<string, JsonValue> => ({
		...optionDefaults(definitions[actionId] ? (definitions[actionId] || { options: [] }).options : []),
		...options,
	})
	const presets: CompanionPresetDefinitions<TitanTypes> = {}
	const sections: CompanionPresetSection<TitanTypes>[] = []

	const add = (sectionId: string, sectionName: string, buttons: Button[]): void => {
		const ids: string[] = []
		for (const b of buttons) {
			const feedbacks: PresetFeedback[] = b.feedback
				? [{ feedbackId: b.feedback, options: { active: true }, style: { bgcolor: red, color: white } }]
				: []
			presets[b.id] = {
				type: 'simple',
				name: b.text,
				style: { text: b.text, size: 'auto', color: white, bgcolor: b.bgcolor ?? black },
				steps: [{ down: [{ actionId: b.actionId, options: filled(b.actionId, b.options) }], up: [] }],
				feedbacks,
			}
			ids.push(b.id)
		}
		if (ids.length > 0) sections.push({ id: sectionId, name: sectionName, definitions: ids })
	}

	// Upstream's presets (same ids, so nothing already placed changes)
	add('common', 'Common console controls', [
		{ id: 'common-clear', text: 'CLEAR', actionId: 'programmerClear' },
		{ id: 'common-locate', text: 'LOCATE', actionId: 'fixtureLocate' },
		{ id: 'common-full', text: 'INTENSITY FULL', actionId: 'fixtureDimmer', options: { level: 100 } },
		{ id: 'common-zero', text: 'INTENSITY ZERO', actionId: 'fixtureDimmer', options: { level: 0 } },
		{ id: 'common-next', text: 'NEXT FIXTURE', actionId: 'fixturePattern', options: { operation: 'PatternNext' } },
		{
			id: 'common-previous',
			text: 'PREV FIXTURE',
			actionId: 'fixturePattern',
			options: { operation: 'PatternPrevious' },
		},
		{ id: 'common-highlight', text: 'HIGHLIGHT', actionId: 'fixtureHighlight', feedback: 'highlight' },
		{ id: 'common-blind', text: 'BLIND', actionId: 'programmerBlind', options: { enabled: true }, feedback: 'blind' },
		{ id: 'common-live', text: 'LIVE', actionId: 'programmerBlind', options: { enabled: false } },
		{ id: 'common-save', text: 'AUTOSAVE', actionId: 'showAutosave' },
	])

	// Rebel additions: desk-wide buttons that need no handle
	add('desk', 'Desk (Rebel)', [
		{
			id: 'desk-blackout-on',
			text: 'BLACKOUT ON',
			actionId: 'blackoutDesk',
			options: { bo: 'true' },
			feedback: 'blackout',
		},
		{ id: 'desk-blackout-off', text: 'BLACKOUT OFF', actionId: 'blackoutDesk', options: { bo: 'false' } },
		{ id: 'desk-gm-full', text: 'GM 100%', actionId: 'setGrandMasterFaderLevel', options: { percentage: 100 } },
		{ id: 'desk-gm-zero', text: 'GM 0%', actionId: 'setGrandMasterFaderLevel', options: { percentage: 0 } },
		{ id: 'desk-release-all', text: 'RELEASE ALL', actionId: 'releaseAllPlaybacks' },
		{ id: 'desk-timelines-release', text: 'RELEASE ALL TIMELINES', actionId: 'timelineReleaseAll' },
		{ id: 'desk-dmx-freeze', text: 'DMX FREEZE', actionId: 'freezeDmx', options: { onoffdmx: 'on' } },
		{ id: 'desk-dmx-run', text: 'DMX RUN', actionId: 'freezeDmx', options: { onoffdmx: 'off' } },
	])

	const cueLists = self.handles.filter((h) => h.type === 'cueListHandle')
	const go: Button[] = []
	const back: Button[] = []
	for (const handle of cueLists) {
		const hash = String(handle.userNumber.hashCode)
		const un: JsonValue = Number.isFinite(Number(hash)) && hash.trim() !== '' ? Number(hash) : hash
		go.push({
			id: `cueListGo-${handle.titanId}`,
			text: `${handle.legend} GO`,
			actionId: 'cuelistGo',
			options: { un, cuelistaction: 'Play' },
			bgcolor: combineRgb(255, 0, 0),
		})
		back.push({
			id: `cueListBack-${handle.titanId}`,
			text: `${handle.legend} BACK`,
			actionId: 'cuelistGo',
			options: { un, cuelistaction: 'GoBack' },
			bgcolor: combineRgb(255, 0, 0),
		})
	}
	add('cuelist-go', 'CueList GO', go)
	add('cuelist-back', 'CueList BACK', back)

	// Rebel (rebel.2): per playback, from the console's handles. Picture if the console has one, else the name.
	const stepOptions = (un: JsonValue, direction: 'up' | 'down'): Record<string, JsonValue> =>
		filled('playbackLevelStep', { un, direction })
	const legends: string[] = []
	const levelGroups: CompanionPresetGroup<TitanTypes>[] = []
	for (const p of self.playbacks) {
		const un = Number(p.un)
		const title = `${p.un}: ${p.legend || 'Playback'}`
		const legendId = `pb-legend-${p.key}`
		presets[legendId] = {
			type: 'layered',
			name: `${title} (picture or name)`,
			...face(p, ''),
			steps: [{ down: [], up: [] }],
		}
		legends.push(legendId)
		const ids = {
			rotary: `pb-level-rotary-${p.key}`,
			up: `pb-level-up-${p.key}`,
			down: `pb-level-down-${p.key}`,
		}
		presets[ids.rotary] = {
			type: 'layered',
			name: `${title} level, rotary -5% / +5%`,
			...face(p, '-5% | +5%'),
			steps: [
				{
					down: [],
					up: [],
					rotate_left: [{ actionId: 'playbackLevelStep', options: stepOptions(un, 'down') }],
					rotate_right: [{ actionId: 'playbackLevelStep', options: stepOptions(un, 'up') }],
				},
			],
		}
		presets[ids.up] = {
			type: 'layered',
			name: `${title} +5%`,
			...face(p, '+5%'),
			steps: [{ down: [{ actionId: 'playbackLevelStep', options: stepOptions(un, 'up') }], up: [] }],
		}
		presets[ids.down] = {
			type: 'layered',
			name: `${title} -5%`,
			...face(p, '-5%'),
			steps: [{ down: [{ actionId: 'playbackLevelStep', options: stepOptions(un, 'down') }], up: [] }],
		}
		levelGroups.push({ id: `pb-${p.key}`, type: 'simple', name: title, presets: [ids.rotary, ids.up, ids.down] })
	}
	if (legends.length > 0) {
		sections.push({ id: 'playback-legends', name: 'Playback legends (Rebel)', definitions: legends })
		sections.push({ id: 'playback-levels', name: 'Playback levels (Rebel)', definitions: levelGroups })
	}

	// Rebel (rebel.2): the same for any playback, with User number 1 to change
	const anyIds = { rotary: 'pb-any-rotary', up: 'pb-any-up', down: 'pb-any-down' }
	const simpleStyle = (text: string): CompanionButtonStyleProps => ({
		text,
		size: 'auto',
		color: white,
		bgcolor: black,
	})
	presets[anyIds.rotary] = {
		type: 'simple',
		name: 'Playback level, rotary -5% / +5%',
		style: simpleStyle('PB 1\n-5% | +5%'),
		steps: [
			{
				down: [],
				up: [],
				rotate_left: [{ actionId: 'playbackLevelStep', options: stepOptions(1, 'down') }],
				rotate_right: [{ actionId: 'playbackLevelStep', options: stepOptions(1, 'up') }],
			},
		],
		feedbacks: [{ feedbackId: 'playbackActive', options: { un: 1 }, style: { bgcolor: purple, color: white } }],
	}
	presets[anyIds.up] = {
		type: 'simple',
		name: 'Playback level +5%',
		style: simpleStyle('PB 1\n+5%'),
		steps: [{ down: [{ actionId: 'playbackLevelStep', options: stepOptions(1, 'up') }], up: [] }],
		feedbacks: [{ feedbackId: 'playbackActive', options: { un: 1 }, style: { bgcolor: purple, color: white } }],
	}
	presets[anyIds.down] = {
		type: 'simple',
		name: 'Playback level -5%',
		style: simpleStyle('PB 1\n-5%'),
		steps: [{ down: [{ actionId: 'playbackLevelStep', options: stepOptions(1, 'down') }], up: [] }],
		feedbacks: [{ feedbackId: 'playbackActive', options: { un: 1 }, style: { bgcolor: purple, color: white } }],
	}
	sections.push({
		id: 'playback-levels-any',
		name: 'Playback levels, any playback (Rebel)',
		description: 'Change User number 1 in each action and feedback to your playback.',
		definitions: [anyIds.rotary, anyIds.up, anyIds.down],
	})

	self.setPresetDefinitions(sections, presets)
}
