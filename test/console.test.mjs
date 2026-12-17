// Against a pretend Titan: connecting, polling, variables, feedbacks, what each action sends, the checks on
// expression values, Set connection settings with Change back, and the action recorder.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import ModuleInstance from '../dist/main.js'
import { startFakeTitan } from './fake-titan.mjs'
import { consoleHost, syncNetTicks } from '../dist/settings.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(check, ms = 4000) {
	const end = Date.now() + ms
	while (Date.now() < end) {
		if (check()) return
		await wait(20)
	}
	assert.fail('timed out waiting')
}

async function connected(titan, extra = {}) {
	const m = new ModuleInstance({})
	await m.init(
		{ host: '127.0.0.1', port: titan.port, net: 'full', poll_interval: 1, timeout: 2, ...extra },
		true,
		undefined,
	)
	await until(() => m.connected)
	return m
}

const run = (m, actionId, options) => m.actions[actionId].callback({ actionId, options }, {})

test('connects, reads the state and handles, sets variables and feedbacks, builds presets', async () => {
	const titan = await startFakeTitan()
	titan.state['Masters/IsDeskBlackedOut'] = true
	titan.handles = [
		{
			type: 'cueListHandle',
			legend: 'Walk in',
			titanId: 11,
			userNumber: { hashCode: '2', userNumbers: [2] },
			icon: titan.icon('a'),
		},
		{
			type: 'playbackHandle',
			legend: 'Wash',
			titanId: 12,
			userNumber: { hashCode: '5', userNumbers: [5] },
			icon: null,
		},
	]
	const m = await connected(titan)
	assert.equal(m.status.s, 'ok')
	assert.equal(m.vars.connected, 1)
	assert.equal(m.vars.software_version, '17.0')
	assert.equal(m.vars.host, '127.0.0.1')
	assert.equal(m.vars.blackout, 1)
	assert.equal(m.vars.blind, 0)
	assert.equal(m.feedbacks.blackout.callback({ options: { active: true } }), true)
	assert.equal(m.feedbacks.blackout.callback({ options: { active: 'false' } }), false, 'expression text false works')
	assert.ok(m.presets.presets['cueListGo-11'])
	assert.ok(!m.presets.presets['cueListGo-12'])
	await until(() => m.imageList['2'])
	assert.equal(
		Buffer.from(m.feedbacks.image.callback({ options: { un: 2 } }).png64, 'base64').toString(),
		'PNG:/icons/a.png',
	)

	// only changes are sent on the next polls (after the one-off re-send a second after set-up)
	await wait(1200)
	const calls = m.variableCalls.length
	await wait(1300)
	assert.equal(m.variableCalls.length, calls, 'nothing changed, nothing re-sent')
	titan.state['Programmer/BlindActive'] = true
	await until(() => m.vars.blind === 1)
	assert.deepEqual(m.variableCalls.at(-1), { blind: 1 })
	await m.destroy()
	await titan.close()
})

test('rebel.2: per-playback variables, active feedback, pictures win over palettes, level steps', async () => {
	const titan = await startFakeTitan()
	titan.handles = [
		{
			type: 'paletteHandle',
			legend: '',
			titanId: 50,
			userNumber: { hashCode: 17, userNumbers: [17] },
			icon: titan.icon('palette'),
		},
		{
			type: 'cueHandle',
			legend: 'Cue 17',
			titanId: 51,
			userNumber: { hashCode: 17, userNumbers: [17] },
			icon: titan.icon('cue17'),
			active: false,
		},
		{
			type: 'cueHandle',
			legend: 'OW SR',
			titanId: 52,
			userNumber: { hashCode: 1, userNumbers: [1] },
			icon: null,
			active: true,
		},
		{ type: 'fixtureHandle', legend: 'Spot 1', titanId: 53, userNumber: { hashCode: 1, userNumbers: [1] }, icon: null },
	]
	const m = await connected(titan)
	assert.equal(m.vars.playback_1_legend, 'OW SR')
	assert.equal(m.vars.playback_1_active, 1)
	assert.equal(m.vars.playback_17_active, 0)
	assert.ok(!('playback_53_legend' in m.varDefs), 'fixtures are not playbacks')
	await until(() => m.vars.playback_17_picture)
	assert.equal(
		Buffer.from(m.vars.playback_17_picture, 'base64').toString(),
		'PNG:/icons/cue17.png',
		"the playback's picture, not the palette's",
	)
	assert.equal(m.vars.playback_1_picture, '')
	assert.equal(m.feedbacks.playbackActive.callback({ options: { un: 1 } }), true)
	assert.equal(m.feedbacks.playbackActive.callback({ options: { un: '17' } }), false)

	// going active re-checks the feedback but doesn't rebuild the presets
	const presetsBefore = m.presets
	m.checked.length = 0
	titan.handles[1].active = true
	await until(() => m.vars.playback_17_active === 1)
	assert.ok(m.checked.includes('playbackActive'))
	assert.equal(m.presets, presetsBefore)

	// a new playback adds its variables and presets
	titan.handles.push({
		type: 'cueHandle',
		legend: 'VT',
		titanId: 54,
		userNumber: { hashCode: '12', userNumbers: [12] },
		icon: null,
		active: false,
	})
	await until(() => m.vars.playback_12_legend === 'VT')
	assert.ok(m.presets.presets['pb-level-rotary-12'])

	await run(m, 'playbackLevelStep', { un: 1, direction: 'up', step: 5, refire: false })
	await run(m, 'playbackLevelStep', { un: '17', direction: 'Down', step: '10', refire: false })
	await run(m, 'playbackLevelStep', { un: 1, direction: 'up', step: 0, refire: false })
	assert.deepEqual(titan.commands, [
		'script/2/Playbacks/FirePlaybackAtLevel?handle_userNumber=1&level_levelDelta=0.05&alwaysRefire=false',
		'script/2/Playbacks/FirePlaybackAtLevel?handle_userNumber=17&level_levelDelta=-0.1&alwaysRefire=false',
	])
	assert.match(m.logs.at(-1)[1], /Step \(%\) 0 is out of range/)
	await m.destroy()
	await titan.close()
})

test('actions send the same commands as upstream, with values from expressions', async () => {
	const titan = await startFakeTitan()
	const m = await connected(titan)
	await run(m, 'playbackAtPercentage', { un: '3', percentage: '50', refire: 'true' })
	await run(m, 'cuelistGo', { un: 2, cuelistaction: 'Go Back' })
	await run(m, 'cuelistSetNextCue', { un: 2, cn: '7', af: 1 })
	await run(m, 'releasePlayback', { un: 2.5, ft: 3, masterft: 'off' })
	await run(m, 'blackoutDesk', { bo: 'false' })
	await run(m, 'timecodeSource', { tc_select: 'TimecodeTwo', tc_source: 'SMPTE' })
	await run(m, 'fixtureDimmer', { level: '25' })
	await run(m, 'paletteRecall', { handleMode: 'User number', handle: '4', usePaletteTimes: 'yes' })
	assert.deepEqual(titan.commands, [
		'script/2/Playbacks/FirePlaybackAtLevel?handle_userNumber=3&level_level=0.5&alwaysRefire=true',
		'script/2/CueLists/GoBack?handle_userNumber=2',
		'script/2/CueLists/SetNextCue?handle_userNumber=2&stepNumber=7',
		'script/2/CueLists/Play?handle_userNumber=2',
		'script/2/Playbacks/ReleasePlayback?handle_userNumber=2.5&fadeTime=3&useMasterReleaseTime=false',
		'script/2/Masters/BlackOutDesk?deskBlackOutState=false',
		'script/2/Timecode/TimecodeTwo/SetSource?source=Smpte',
		'script/2/Programmer/Editor/Fixtures/SetDimmerLevel?level=25',
		'script/2/Palette/ApplyPalette?handle_userNumber=4&usePaletteTimes=true',
	])
	await m.destroy()
	await titan.close()
})

test('values that do not fit are skipped and logged, and nothing is sent', async () => {
	const titan = await startFakeTitan()
	const m = await connected(titan)
	m.logs.length = 0
	await run(m, 'playbackAtPercentage', { un: 1, percentage: 150, refire: true })
	await run(m, 'playbackAtPercentage', { un: 0, percentage: 50, refire: true })
	await run(m, 'cuelistGo', { un: 1, cuelistaction: 'Sideways' })
	await run(m, 'releasePlayback', { un: 1, ft: 1, masterft: 'maybe' })
	await run(m, 'cuelistSetNextCue', { un: 1, cn: 'abc', af: true })
	await run(m, 'fixtureDimmer', { level: '' })
	await run(m, 'paletteRecall', { handleMode: 'titanId', handle: 'x', usePaletteTimes: true })
	assert.deepEqual(titan.commands, [])
	const warns = m.logs.filter(([l]) => l === 'warn').map(([, t]) => t)
	assert.equal(warns.length, 7)
	assert.match(warns[0], /Percentage 150 is out of range \(needs 0 to 100\)\. Nothing was sent/)
	assert.match(warns[1], /User number "0" needs to be a positive number/)
	assert.match(warns[2], /Action "Sideways" isn't one of the choices/)
	assert.match(warns[3], /Use master fade time "maybe" needs to be on or off/)
	assert.match(warns[4], /Cue number "abc" isn't a number/)
	assert.match(warns[5], /Level \(%\) is blank/)
	assert.match(warns[6], /Titan ID/)
	await m.destroy()
	await titan.close()
})

test('Set connection settings: moves the connection, rejects impossible values, Change back restores', async () => {
	const a = await startFakeTitan()
	const b = await startFakeTitan()
	const m = await connected(a)
	m.logs.length = 0
	await run(m, 'connectionSetSettings', { host: '', port: '99999', poll_interval: '0', timeout: 'x' })
	assert.equal(m.saved.length > 0 ? m.saved.at(-1).port : a.port, a.port, 'nothing saved for bad values')
	assert.equal(m.logs.filter(([l]) => l === 'warn').length, 3)
	assert.match(m.logs[0][1], /Target Port" needs a whole number from 1 to 65535, and "99999" isn't/)

	await run(m, 'connectionSetSettings', { port: String(b.port) })
	assert.equal(m.config.port, b.port)
	assert.equal(m.config.port_set, true)
	assert.equal(m.saved.at(-1).port, b.port)
	await until(() => b.reads > 0, 3000)

	// the connection page is saved without touching the field: the action's value stays
	await m.configUpdated({ ...m.config, port: 1234 })
	assert.equal(m.config.port, b.port)
	// Change back: what was there before comes back
	await m.configUpdated({ ...m.config, port_back: true })
	assert.equal(m.config.port, a.port)
	assert.equal(m.config.port_set, false)
	assert.equal(m.config.port_back, false)
	assert.equal(m.config.action_saved, undefined)

	// an IP from the action wins over the network tickboxes until Change back
	await run(m, 'connectionSetSettings', { host: '127.0.0.9' })
	assert.equal(consoleHost(m.config), '127.0.0.9')
	await run(m, 'connectionSetSettings', { host: '300.1.1.1' })
	assert.match(m.logs.at(-1)[1], /needs an IPv4 address/)
	await m.configUpdated({ ...m.config, host_back: true })
	assert.equal(consoleHost(m.config), '127.0.0.1')
	await m.destroy()
	await a.close()
	await b.close()
})

test('network tickboxes act like radio buttons; network + last number makes the IP', () => {
	const nets = [{ prefix: '10.66.200.', address: '10.66.200.5', name: 'en0' }]
	const c = { net: 'full', net_full: true, net_10_66_200: true, octet: '31', host: '1.2.3.4' }
	syncNetTicks(c, nets)
	assert.equal(c.net, '10.66.200.', 'the newly ticked one wins')
	assert.equal(c.net_full, false)
	assert.equal(consoleHost(c), '10.66.200.31')
	c.octet = '300'
	assert.equal(consoleHost(c), '')
	const none = { net: '10.66.200.', net_10_66_200: false, net_full: false }
	syncNetTicks(none, nets)
	assert.equal(none.net, 'none')
	assert.equal(consoleHost(none), '')
})

test('next build: every value is re-sent after the playback variables are set up, and steps below 1% work', async () => {
	const titan = await startFakeTitan()
	titan.handles = [
		{
			type: 'cueHandle',
			legend: 'WALK IN',
			titanId: 61,
			userNumber: { hashCode: 10, userNumbers: [10] },
			icon: null,
			active: false,
		},
	]
	const m = await connected(titan)
	await until(() => m.vars.playback_10_legend === 'WALK IN')
	// pretend Companion lost the values, as on Nige's Companion
	const sent = () => m.variableCalls.filter((c) => c.playback_10_legend === 'WALK IN').length
	const before = sent()
	await wait(1300)
	assert.ok(sent() > before, 'the name is sent again a second after the definitions')
	// a new playback appearing re-sends the existing names too
	const again = sent()
	titan.handles.push({
		type: 'cueHandle',
		legend: 'SHOW',
		titanId: 62,
		userNumber: { hashCode: 11, userNumbers: [11] },
		icon: null,
		active: false,
	})
	await until(() => m.vars.playback_11_legend === 'SHOW')
	assert.ok(sent() > again)

	await run(m, 'playbackLevelStep', { un: 10, direction: 'up', step: 100 / 127, refire: false })
	await run(m, 'playbackLevelStep', { un: 10, direction: 'down', step: '0.01', refire: false })
	await run(m, 'playbackLevelStep', { un: 10, direction: 'up', step: 0.001, refire: false })
	assert.equal(titan.commands.length, 2)
	assert.match(titan.commands[0], /level_levelDelta=0\.00787/)
	assert.match(titan.commands[1], /level_levelDelta=-0\.0001&/)
	assert.match(m.logs.at(-1)[1], /Step \(%\) 0\.001 is out of range \(needs 0\.01 to 100\)/)
	await m.destroy()
	await titan.close()
})

test('rebel.3: a command Titan refuses is logged with its reason and the connection stays up', async () => {
	const titan = await startFakeTitan()
	const m = await connected(titan)
	titan.refuseCommands = true
	m.logs.length = 0
	await run(m, 'playbackLevelStep', { un: 1, direction: 'up', step: 5, refire: false })
	await run(m, 'blackoutDesk', { bo: 'true' })
	assert.equal(m.status.s, 'ok')
	assert.equal(m.connected, true)
	assert.equal(m.vars.connected, 1)
	const warns = m.logs.filter(([l]) => l === 'warn').map(([, t]) => t)
	assert.equal(warns.length, 2)
	assert.match(
		warns[0],
		/Titan refused a command \(script\/2\/Playbacks\/FirePlaybackAtLevel\?handle_userNumber=1&level_levelDelta=0.05&alwaysRefire=false\): Titan HTTP 500: Error: Object of type 'System.Boolean'/,
	)
	titan.refuseCommands = false
	await run(m, 'blackoutDesk', { bo: 'false' })
	assert.deepEqual(titan.commands, ['script/2/Masters/BlackOutDesk?deskBlackOutState=false'])
	await m.destroy()
	await titan.close()
})

test('a failed poll shows connection failure, then recovers', async () => {
	const titan = await startFakeTitan()
	const m = await connected(titan)
	titan.failNext = 1
	await until(() => m.status.s === 'connection_failure')
	assert.equal(m.vars.connected, 0)
	await until(() => m.status.s === 'ok')
	assert.equal(m.vars.connected, 1)
	await m.destroy()
	await titan.close()
})

test('action recorder: blackout and blind changes on the console are recorded', async () => {
	const titan = await startFakeTitan()
	const m = await connected(titan)
	m.handleStartStopRecordActions(true)
	titan.state['Masters/IsDeskBlackedOut'] = true
	titan.state['Programmer/BlindActive'] = true
	await until(() => m.recorded.length >= 2)
	assert.deepEqual(m.recorded[0].action, { actionId: 'blackoutDesk', options: { bo: 'true' } })
	assert.equal(m.recorded[1].action.actionId, 'programmerBlind')
	assert.equal(m.recorded[1].action.options.enabled, true)
	m.handleStartStopRecordActions(false)
	titan.state['Masters/IsDeskBlackedOut'] = false
	await until(() => m.vars.blackout === 0)
	assert.equal(m.recorded.length, 2, 'nothing recorded once stopped')
	await m.destroy()
	await titan.close()
})
