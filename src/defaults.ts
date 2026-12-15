import type { JsonValue } from '@companion-module/base'
import { buildActions } from './actions.js'
import type { ModuleInstance } from './instance.js'
import { optionDefaults } from './options.js'
import { booleanProperties } from './state.js'
import { USERNUMBER } from './fields.js'

/** Every option's default for every action and feedback (for upgrades, presets and tests) */
export function allOptionDefaults(): {
	actions: Record<string, Record<string, JsonValue>>
	feedbacks: Record<string, Record<string, JsonValue>>
} {
	// The definitions only need the instance inside their callbacks, which aren't run here
	const quiet = new Proxy({}, { get: () => () => undefined }) as unknown as ModuleInstance
	const actions: Record<string, Record<string, JsonValue>> = {}
	for (const [id, def] of Object.entries(buildActions(quiet))) actions[id] = optionDefaults(def ? def.options : [])
	const feedbacks: Record<string, Record<string, JsonValue>> = {
		image: optionDefaults([USERNUMBER]),
		playbackActive: optionDefaults([USERNUMBER]),
	}
	for (const id of Object.keys(booleanProperties)) feedbacks[id] = { active: true }
	return { actions, feedbacks }
}
