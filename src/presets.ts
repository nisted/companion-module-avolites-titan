import type { ModuleInstance, TitanTypes } from './instance.js'
import {
	combineRgb,
	type CompanionButtonStyleProps,
	type CompanionPresetDefinitions,
	type CompanionPresetSection,
	type JsonValue,
} from '@companion-module/base'
import { buildActions } from './actions.js'
import { optionDefaults } from './options.js'

const white = combineRgb(255, 255, 255)
const black = combineRgb(0, 0, 0)
const red = combineRgb(180, 0, 0)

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

	self.setPresetDefinitions(sections, presets)
}
