// Test stand-in for @companion-module/base 2.x: only what the module uses, recording what it is given.
export const InstanceStatus = {
	Ok: 'ok',
	Connecting: 'connecting',
	Disconnected: 'disconnected',
	ConnectionFailure: 'connection_failure',
	BadConfig: 'bad_config',
	UnknownError: 'unknown_error',
	UnknownWarning: 'unknown_warning',
}
export const Regex = { IP: '/^ip$/', PORT: '/^port$/' }
export function combineRgb(r, g, b) {
	return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff)
}
export class InstanceBase {
	constructor(internal) {
		this._t = internal ?? {}
		this.vars = {}
		this.varDefs = {}
		this.actions = {}
		this.feedbacks = {}
		this.presets = null
		this.status = null
		this.logs = []
		this.checked = []
		this.saved = []
		this.recorded = []
		this.variableCalls = []
	}
	get label() {
		return this._t.label ?? 'titan'
	}
	saveConfig(c) {
		if (arguments.length > 1) throw new Error('saveConfig takes only the config when there are no secrets')
		this.saved.push(JSON.parse(JSON.stringify(c)))
	}
	setActionDefinitions(a) {
		this.actions = a
	}
	setFeedbackDefinitions(f) {
		this.feedbacks = f
	}
	setPresetDefinitions(structure, presets) {
		if (presets === undefined) throw new Error('setPresetDefinitions needs (structure, presets) in base 2.x')
		this.presets = { structure, presets }
	}
	setVariableDefinitions(d) {
		if (Array.isArray(d)) throw new Error('Variable definitions should be an object in base 2.x')
		this.varDefs = d
	}
	setVariableValues(v) {
		this.variableCalls.push(v)
		for (const [k, x] of Object.entries(v)) {
			if (!(k in this.varDefs)) throw new Error(`Variable ${k} has no definition`)
			this.vars[k] = x
		}
	}
	getVariableValue(id) {
		return this.vars[id]
	}
	checkAllFeedbacks() {
		this.checked.push('*')
	}
	checkFeedbacks(...ids) {
		this.checked.push(...ids)
	}
	recordAction(action, id) {
		this.recorded.push({ action, id })
	}
	updateStatus(s, m) {
		this.status = { s, m: m ?? null }
	}
	log(level, message) {
		this.logs.push([level, message])
		if (process.env.SHOWLOG) console.log(level, message)
	}
}
