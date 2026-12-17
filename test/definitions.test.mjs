// Definitions: tooltips, expressions, presets filling every option, help on the connection page, upgrades.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ModuleInstance, { UpgradeScripts } from '../dist/main.js'
import { allOptionDefaults } from '../dist/defaults.js'
import { GetConfigFields } from '../dist/config.js'
import { render, helpFile, outFile } from '../tools/sync-help.mjs'

async function made(config = {}) {
	const m = new ModuleInstance({})
	await m.init({ host: '', port: 4430, ...config }, true, undefined)
	return m
}

test('every action and feedback option has a tooltip and lets expression values through to the module checks', async () => {
	const m = await made()
	const all = [
		...Object.entries(m.actions).map(([id, d]) => ['action', id, d]),
		...Object.entries(m.feedbacks).map(([id, d]) => ['feedback', id, d]),
	]
	assert.ok(all.length > 50, 'all upstream actions are there')
	for (const [kind, id, def] of all) {
		for (const f of def.options) {
			if (f.type === 'static-text') continue
			assert.ok(f.tooltip && f.tooltip.length > 20, `${kind} ${id} option ${f.id} has a tooltip`)
			assert.notEqual(f.disableAutoExpression, true, `${kind} ${id} option ${f.id} can be an expression`)
			if (id !== 'connectionSetSettings')
				assert.equal(f.allowInvalidValues, true, `${kind} ${id} ${f.id} is checked by the module`)
		}
	}
	await m.destroy()
})

test('upstream action ids and names are all kept', async () => {
	const m = await made()
	const upstream = {
		playbackAtPercentage: 'Playback @ Percentage',
		playbackFlash: 'Playback Flash',
		playbackSwop: 'Playback Swop',
		cuelistGo: 'Cuelist GO / BACK',
		cuelistSetNextCue: 'Cuelist set next cue',
		cuelistAdvDecrNextStep: 'Cuelist advance/decrement next step',
		releasePlayback: 'Release playback',
		releaseAllPlaybacks: 'Release all playbacks',
		recallMacro: 'Recall macro',
		blackoutDesk: 'Blackout desk',
		setGrandMasterFaderLevel: 'Set grand master fader level',
		tapTempo: 'Tap tempo',
		timelineControl: 'Timeline control',
		releaseTimeline: 'Release timeline',
		timelineReleaseAll: 'Timeline - Release all',
		freezeDmx: 'Enable / Disable DMX Out',
		timecodeSource: 'Timecode - Set source',
		timecodeAction: 'Timecode control',
		programmerClear: 'Programmer: Clear all fixtures and selection',
		showAutosave: 'Show: Save an autosave copy now',
	}
	for (const [id, name] of Object.entries(upstream)) assert.equal(m.actions[id]?.name, name, id)
	for (const id of ['blackout', 'blind', 'highlight', 'image']) assert.ok(m.feedbacks[id], id)
	assert.deepEqual(m.feedbacks.image.affectedProperties, ['png64'])
	await m.destroy()
})

test('every preset fills every option of its actions and feedbacks', async () => {
	const m = await made()
	m.handles = [{ type: 'cueListHandle', legend: 'Act 1', titanId: 7, userNumber: { hashCode: '3', userNumbers: [3] } }]
	const { playbacksFrom } = await import('../dist/playbacks.js')
	m.playbacks = playbacksFrom([
		...m.handles,
		{ type: 'cueHandle', legend: 'OW SR', titanId: 9, userNumber: { hashCode: 1, userNumbers: [1] }, active: true },
	])
	m.updatePresets()
	const { structure, presets } = m.presets
	const defaults = allOptionDefaults()
	const listed = structure.flatMap((s) => s.definitions.flatMap((d) => (typeof d === 'string' ? [d] : d.presets)))
	assert.ok(listed.includes('cueListGo-7') && listed.includes('cueListBack-7'))
	assert.ok(listed.includes('common-clear') && listed.includes('desk-blackout-on'))
	for (const id of listed) {
		const p = presets[id]
		assert.ok(p, `${id} exists`)
		for (const step of p.steps) {
			for (const a of [...step.down, ...(step.rotate_left ?? []), ...(step.rotate_right ?? [])]) {
				for (const key of Object.keys(defaults.actions[a.actionId])) {
					assert.notEqual(a.options[key], undefined, `${id}: ${a.actionId}.${key} filled`)
				}
			}
		}
		for (const f of p.feedbacks) {
			for (const key of Object.keys(defaults.feedbacks[f.feedbackId])) assert.notEqual(f.options[key], undefined)
		}
	}
	assert.equal(presets['cueListGo-7'].steps[0].down[0].options.un, 3)
	// rebel.2: per playback legend and level presets, plus the any-playback set
	for (const id of ['pb-legend-1', 'pb-level-rotary-1', 'pb-level-up-1', 'pb-level-down-1', 'pb-legend-3']) {
		assert.equal(presets[id].type, 'layered', id)
	}
	const rotary = presets['pb-level-rotary-1']
	assert.equal(rotary.steps[0].rotate_left[0].options.direction, 'down')
	assert.equal(rotary.steps[0].rotate_right[0].options.direction, 'up')
	assert.equal(rotary.steps[0].rotate_right[0].options.step, 5)
	assert.equal(rotary.steps[0].rotate_right[0].options.refire, false)
	const picture = rotary.elements.find((e) => e.id === 'picture')
	assert.deepEqual(picture.base64Image, { value: '$(titan:playback_1_picture)', isExpression: true })
	assert.deepEqual(picture.enabled, { value: "$(titan:playback_1_picture) != ''", isExpression: true })
	const name = rotary.elements.find((e) => e.id === 'name')
	assert.equal(name.text, '$(titan:playback_1_legend)')
	assert.deepEqual(rotary.feedbacks[0].styleOverrides[0].elementId, 'bg')
	assert.ok(listed.includes('pb-any-rotary') && listed.includes('pb-any-up') && listed.includes('pb-any-down'))
	const levels = structure.find((s) => s.id === 'playback-levels')
	assert.deepEqual(
		levels.definitions.map((g) => g.name),
		['1: OW SR', '3: Act 1'],
	)
	await m.destroy()
})

test('connection page: tooltips, crew notice, More info lines name real help sections, whole help at the bottom', () => {
	assert.equal(
		fs.readFileSync(outFile, 'utf8'),
		render(fs.readFileSync(helpFile, 'utf8')),
		'src/help-text.ts matches HELP.md (run node tools/sync-help.mjs)',
	)
	const help = fs.readFileSync(helpFile, 'utf8')
	assert.ok(help.includes("Psst. This one's got mates."))
	assert.ok(!help.includes('—'), 'no em dashes in the help')
	const headings = new Set(
		help
			.split('\n')
			.filter((l) => /^#+ /.test(l))
			.map((l) => l.replace(/^#+ /, '')),
	)
	const fields = GetConfigFields({ host: '10.0.0.5', port: 4430, net: 'full' })
	assert.ok(fields.some((f) => f.type === 'static-text' && f.value.includes("Psst. This one's got mates.")))
	let infos = 0
	for (const f of fields) {
		if (f.type === 'static-text') {
			const m = /see <b>(.+?)<\/b> in the help at the bottom of this page/.exec(f.value)
			if (m) {
				infos++
				assert.ok(headings.has(m[1]), `"${m[1]}" is a help heading`)
			}
			continue
		}
		if (f.isVisibleExpression === 'false') continue
		assert.ok(f.tooltip && f.tooltip.length > 20, `connection field ${f.id} has a tooltip`)
	}
	assert.ok(infos >= 4)
	assert.equal(fields[fields.length - 1].id, 'help_all')
	const port = fields.find((f) => f.id === 'port')
	assert.equal(port.default, 4430)
	assert.match(port.tooltip, /4430/)
})

test('upgrades: old buttons get wrapped values fixed and every option filled; IP carries over as Type the full IP', () => {
	let config = { IP: '192.168.1.50' }
	const actions = [
		{
			id: 'a1',
			controlId: 'c',
			actionId: 'cuelistGo',
			options: { un: { value: 4, isExpression: false }, cuelistaction: { value: '1', isExpression: false } },
		},
		{
			id: 'a2',
			controlId: 'c',
			actionId: 'cuelistSetNextCue',
			options: { un: { value: 1, isExpression: false }, cn: { value: 12, isExpression: false } },
		},
		{ id: 'a3', controlId: 'c', actionId: 'releasePlayback', options: { un: { value: 2, isExpression: false } } },
		{
			id: 'a4',
			controlId: 'c',
			actionId: 'cuelistGo',
			options: { un: { value: 4, isExpression: false }, cuelistaction: { value: '$(custom:x)', isExpression: true } },
		},
	]
	const feedbacks = [{ id: 'f1', controlId: 'c', feedbackId: 'blind', options: {} }]
	for (const script of UpgradeScripts) {
		const r = script({ currentConfig: config }, { config, secrets: null, actions, feedbacks })
		if (r.updatedConfig) config = r.updatedConfig
	}
	assert.equal(config.host, '192.168.1.50')
	assert.equal(config.IP, undefined)
	assert.equal(config.port, 4430)
	assert.equal(config.net, 'full')
	assert.equal(config.net_full, true)
	assert.equal(config.poll_interval, 5)
	assert.equal(config.host_set, false)
	assert.deepEqual(actions[0].options.cuelistaction, { value: 'GoBack', isExpression: false })
	assert.deepEqual(actions[1].options.cn, { value: '12', isExpression: false })
	assert.deepEqual(actions[1].options.af, { value: true, isExpression: false })
	assert.deepEqual(actions[2].options.ft, { value: 0, isExpression: false })
	assert.deepEqual(actions[2].options.masterft, { value: true, isExpression: false })
	assert.deepEqual(
		actions[3].options.cuelistaction,
		{ value: '$(custom:x)', isExpression: true },
		'expressions left alone',
	)
	assert.deepEqual(feedbacks[0].options.active, { value: true, isExpression: false })
})

test('Recall macro: a dropdown of the console macros, still typed or an expression; old number buttons upgraded', async () => {
	const m = await made()
	const field = () => m.actions.recallMacro.options.find((o) => o.id === 'un')
	assert.equal(field().type, 'dropdown')
	assert.equal(field().allowCustom, true)
	assert.ok(
		field().choices.some((c) => c.id === field().default),
		'default is a real choice',
	)
	const { macrosFrom } = await import('../dist/playbacks.js')
	// as read from Nige's Titan 15.1 on 17 Dec: five macroHandle entries with userNumber.hashCode
	m.macros = macrosFrom([
		{ type: 'macroHandle', legend: 'Desk Lamp Off', titanId: 9752, userNumber: { hashCode: 2, userNumbers: [2] } },
		{
			type: 'macroHandle',
			legend: 'Lamp Off Selected Fixtures',
			titanId: 9701,
			userNumber: { hashCode: 1, userNumbers: [1] },
		},
		{ type: 'cueHandle', legend: 'Not a macro', titanId: 5, userNumber: { hashCode: 1, userNumbers: [1] } },
	])
	m.updateActions()
	assert.deepEqual(
		field().choices.map((c) => [c.id, c.label]),
		[
			['1', '1: Lamp Off Selected Fixtures'],
			['2', '2: Desk Lamp Off'],
		],
	)
	assert.equal(field().default, '1')
	assert.ok(field().tooltip.length > 20)
	const sent = []
	m.sendCommand = async (p) => sent.push(p)
	await m.actions.recallMacro.callback({ options: { un: '2' } })
	await m.actions.recallMacro.callback({ options: { un: 7 } })
	assert.deepEqual(sent, [
		'script/2/UserMacros/RecallMacro?handle_userNumber=2',
		'script/2/UserMacros/RecallMacro?handle_userNumber=7',
	])
	const up = UpgradeScripts[UpgradeScripts.length - 1]
	const res = up(
		{},
		{
			config: null,
			actions: [
				{ actionId: 'recallMacro', options: { un: { value: 5, isExpression: false } } },
				{ actionId: 'recallMacro', options: { un: { value: '$(x:y)', isExpression: true } } },
			],
			feedbacks: [],
		},
	)
	assert.equal(res.updatedActions.length, 1)
	assert.deepEqual(res.updatedActions[0].options.un, { value: '5', isExpression: false })
	await m.destroy()
})
