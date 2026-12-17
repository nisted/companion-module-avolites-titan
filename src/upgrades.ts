import type {
	CompanionMigrationOptionValues,
	CompanionStaticUpgradeResult,
	CompanionStaticUpgradeScript,
	ExpressionOrValue,
	JsonValue,
} from '@companion-module/base'
import type { ModuleConfig } from './config.js'
import { fillConfig } from './settings.js'
import { allOptionDefaults } from './defaults.js'

type Script = CompanionStaticUpgradeScript<ModuleConfig>
type Result = CompanionStaticUpgradeResult<ModuleConfig, undefined>

// Base 2.x hands upgrade scripts option values as { value, isExpression }; older saved buttons may still hold
// plain values. These read and write either.
const isWrapped = (o: unknown): o is ExpressionOrValue<JsonValue | undefined> =>
	o !== null && typeof o === 'object' && 'isExpression' in o
const val = (o: unknown): unknown => (isWrapped(o) ? o.value : o)
const wrap = (v: JsonValue): ExpressionOrValue<JsonValue> => ({ value: v, isExpression: false })

const upgradeV2_0_0: Script = (_context, props): Result => {
	const config = props.config
	if (config?.IP) {
		config.host = config.IP
		delete config.IP
		return { updatedConfig: config, updatedActions: [], updatedFeedbacks: [] }
	}
	return { updatedConfig: null, updatedActions: [], updatedFeedbacks: [] }
}

// Repair saved buttons created by the old GO/BACK presets without changing IDs.
const upgradeCueListPresets: Script = (_context, props): Result => {
	const updatedActions = props.actions.filter(
		(action) =>
			action.actionId === 'cuelistGo' &&
			!(isWrapped(action.options.cuelistaction) && action.options.cuelistaction.isExpression) &&
			['0', '1'].includes(String(val(action.options.cuelistaction))),
	)
	for (const action of updatedActions) {
		action.options.cuelistaction = wrap(String(val(action.options.cuelistaction)) === '0' ? 'Play' : 'GoBack')
	}
	return { updatedConfig: null, updatedActions, updatedFeedbacks: [] }
}

const upgradeConfigPort: Script = (_context, props): Result => {
	const config = props.config
	if (config && config.port === undefined) {
		config.port = 4430
		return { updatedConfig: config, updatedActions: [], updatedFeedbacks: [] }
	}
	return { updatedConfig: null, updatedActions: [], updatedFeedbacks: [] }
}

const upgradeCueNumberVariables: Script = (_context, props): Result => {
	const updatedActions = props.actions.filter(
		(action) => action.actionId === 'cuelistSetNextCue' && typeof val(action.options.cn) === 'number',
	)
	for (const action of updatedActions) action.options.cn = wrap(String(val(action.options.cn)))
	return { updatedConfig: null, updatedActions, updatedFeedbacks: [] }
}

/**
 * Rebel 1: fill every option that a saved action or feedback is missing with its default (Companion 5 skips an
 * action or feedback with a blank option), and fill the new connection page fields (port check timing, network
 * tickboxes, Set connection settings) on existing connections. An existing Target IP carries over as
 * "Type the full IP".
 */
const upgradeRebel1: Script = (_context, props): Result => {
	const defaults = allOptionDefaults()
	const fill = (options: CompanionMigrationOptionValues, wanted: Record<string, JsonValue> | undefined): boolean => {
		let changed = false
		for (const [id, value] of Object.entries(wanted ?? {})) {
			const current = options[id]
			if (current === undefined || (isWrapped(current) && !current.isExpression && current.value === undefined)) {
				options[id] = wrap(value)
				changed = true
			}
		}
		return changed
	}
	const updatedActions = props.actions.filter((a) => fill(a.options, defaults.actions[a.actionId]))
	const updatedFeedbacks = props.feedbacks.filter((f) => fill(f.options, defaults.feedbacks[f.feedbackId]))
	let updatedConfig: ModuleConfig | null = null
	if (props.config) {
		const config = props.config
		const before = JSON.stringify(config)
		if (config.net === undefined) config.net = 'full'
		fillConfig(config)
		if (JSON.stringify(config) !== before) updatedConfig = config
	}
	return { updatedConfig, updatedActions, updatedFeedbacks }
}

/** Rebel rebel.4: Recall macro became a dropdown of the console's macros; its stored number becomes text to match */
const upgradeMacroDropdown: Script = (_context, props): Result => {
	const updatedActions = []
	for (const action of props.actions) {
		if (action.actionId !== 'recallMacro') continue
		const o = action.options
		const v = o.un
		if (isWrapped(v) && v.isExpression) continue
		const plain = val(v)
		if (typeof plain === 'number') {
			o.un = wrap(String(plain))
			updatedActions.push(action)
		}
	}
	return { updatedConfig: null, updatedActions, updatedFeedbacks: [] }
}

export const getUpgradeScripts = (): Script[] => {
	return [
		upgradeV2_0_0,
		upgradeCueListPresets,
		upgradeConfigPort,
		upgradeCueNumberVariables,
		upgradeRebel1,
		upgradeMacroDropdown,
	]
}
