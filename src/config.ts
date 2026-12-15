import { Regex, type SomeCompanionConfigField } from '@companion-module/base'
import { HelpText } from './help-text.js'
import {
	type Config,
	changeBackId,
	Defaults,
	localNetworks,
	netKey,
	netOptions,
	Ranges,
	setId,
	shownValue,
	type LocalNetwork,
} from './settings.js'

export type ModuleConfig = Config

export const CrewNotice =
	"Psst. This one's got mates. 🍹 Titan Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. " +
	"Want to know who else is in the crew, or grab the freshest version of each one? It's all here: " +
	'<a href="https://github.com/nisted/companion-modules" target="_blank">https://github.com/nisted/companion-modules</a>'

/**
 * A small "More info" line naming a help section. Companion has no address for a module's help or a spot on its
 * own page, so this names the section in the help at the bottom of the page instead of linking.
 */
export function moreInfo(id: string, heading: string): SomeCompanionConfigField {
	return {
		type: 'static-text',
		id: `${id}_info`,
		label: '',
		width: 12,
		value: `<i>More info: see <b>${heading}</b> in the help at the bottom of this page, or press <b>?</b> at the top of this panel.</i>`,
	}
}

/** A field the action can take over: hidden while set, with a line showing the value and a Change back tickbox */
function lockable(config: Config | undefined, field: SomeCompanionConfigField): SomeCompanionConfigField[] {
	const set = setId(field.id)
	const visible = field.isVisibleExpression
	const when = (expr: string): string => (visible === undefined ? expr : `(${visible}) && ${expr}`)
	return [
		{ ...field, isVisibleExpression: when(`!$(options:${set})`) },
		{
			type: 'static-text',
			id: `${field.id}_locked`,
			label: field.label,
			width: 9,
			value: `${shownValue(config, field.id)} <i>(set by an action)</i>`,
			isVisibleExpression: `$(options:${set})`,
		},
		{
			type: 'checkbox',
			id: changeBackId(field.id),
			label: 'Change back',
			width: 3,
			default: false,
			tooltip:
				"This setting was changed by a 'Set connection settings' action. Tick this and Save to go back to the value " +
				'that was here before the action changed it. Default: off.',
			isVisibleExpression: `$(options:${set})`,
		},
		{
			type: 'checkbox',
			id: set,
			label: 'Set by an action',
			width: 3,
			default: false,
			isVisibleExpression: 'false',
		},
	]
}

/**
 * A row of tickboxes, one per network choice, that work like radio buttons: ticking one hides the others
 * (Companion has no radio-button field). Unticking it brings them all back.
 */
function netTickboxes(config: Config | undefined, nets: LocalNetwork[], manual: string): SomeCompanionConfigField[] {
	const options = netOptions(config, nets)
	const ids = options.map((o) => netKey(o.id))
	const fields: SomeCompanionConfigField[] = [
		{
			type: 'static-text',
			id: 'net_head',
			width: 12,
			label: 'Network',
			value:
				"Tick the network the Titan console or PC is on (this computer's networks, first three numbers of the IP), then type its last number. Or tick Type the full IP.",
			isVisibleExpression: manual,
		},
	]
	options.forEach((o, i) => {
		const others = ids.filter((_, j) => j !== i).map((id) => `!$(options:${id})`)
		const alone = others.length ? others.join(' && ') : 'true'
		fields.push({
			type: 'checkbox',
			id: ids[i],
			label: o.label,
			width: 3,
			default: false,
			isVisibleExpression: `(${manual}) && ${alone}`,
			tooltip:
				o.id === 'full'
					? 'Tick to type the whole IP address of the Titan console or PC. Ticking it hides the other choices; untick to see them again. Default: off.'
					: o.here
						? `Tick if the Titan console or PC is on ${o.id}… (this computer is ${o.here.address} on ${o.here.name}), then type the last number. Ticking it hides the other choices; untick to see them again. Default: off.`
						: "A network saved earlier that this computer isn't on. Untick it to pick another. Default: off.",
		})
	})
	return fields
}

export function GetConfigFields(config?: Config): SomeCompanionConfigField[] {
	const nets = localNetworks()
	const here = nets.length
		? nets.map((n) => `<b>${n.address}</b> (${n.name})`).join(', ')
		: 'no network found on this computer'
	const byAction = '$(options:host_set)'
	const manual = `!${byAction}`
	const prefixes = netOptions(config, nets).filter((o) => o.id !== 'full')
	const prefixTicked = prefixes.length ? prefixes.map((o) => `$(options:${netKey(o.id)})`).join(' || ') : 'false'

	return [
		{
			type: 'static-text',
			id: 'info',
			width: 12,
			label: 'Information',
			value:
				'This module communicates with Titan using the HTTP WebAPI. This WebAPI is available on consoles and on Titan PC with a T2 or above.',
		},
		{
			type: 'static-text',
			id: 'crew',
			width: 12,
			label: '',
			value: CrewNotice,
		},
		{
			type: 'static-text',
			id: 'expressions_line',
			width: 12,
			label: 'Expressions everywhere',
			value:
				'In this Rebel every option of every action and feedback can be switched to an expression, so any field can come from a variable or a sum. ' +
				'Values that make no sense (a level of 150%, a user number of 0) are skipped and logged, rather than sent to the console.',
		},
		moreInfo('expressions', 'Expressions on every field'),
		{
			type: 'static-text',
			id: 'local_ips',
			width: 12,
			label: 'This Companion computer',
			value: `This computer is on: ${here}.`,
		},
		{
			type: 'static-text',
			id: 'set_by_action_line',
			width: 12,
			label: 'Changing these from a button, a trigger or a variable',
			value:
				'Use the <b>Set connection settings</b> action. Anything it changes shows up here as <i>set by an action</i>, with a ' +
				'<b>Change back</b> tickbox to put back what was here before.',
		},
		moreInfo('set_by_action', 'Changing the connection from a button, a trigger or a variable'),
		...netTickboxes(config, nets, manual),
		{
			type: 'textinput',
			id: 'octet',
			label: 'Last number',
			width: 3,
			default: '',
			regex: '/^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$/',
			isVisibleExpression: `(${manual}) && (${prefixTicked})`,
			tooltip:
				'The last number of the Titan console or PC IP address, 0 to 255, on the network ticked above. For 10.66.200.31 on 10.66.200…, type 31. Default: blank.',
		},
		...lockable(config, {
			type: 'textinput',
			id: 'host',
			label: 'Target IP',
			width: 8,
			regex: Regex.IP,
			default: Defaults.host,
			isVisibleExpression: '$(options:net_full)',
			tooltip:
				'The IP address of the Titan console, or the PC running Titan, e.g. 192.168.1.20. Default 127.0.0.1 (Titan on this same computer).',
		}),
		moreInfo('ip', 'The console address'),
		...lockable(config, {
			type: 'number',
			id: 'port',
			label: 'Target Port',
			width: 4,
			default: Defaults.port,
			min: Ranges.port.min,
			max: Ranges.port.max,
			step: 1,
			tooltip: `The Titan WebAPI port, ${Ranges.port.min} to ${Ranges.port.max}. Titan's default is ${Defaults.port}; only change it if the WebAPI port was changed in Titan.`,
		}),
		...lockable(config, {
			type: 'number',
			id: 'poll_interval',
			label: 'Check the console every (seconds)',
			width: 6,
			default: Defaults.poll_interval,
			min: Ranges.poll_interval.min,
			max: Ranges.poll_interval.max,
			step: 1,
			tooltip: `How often the module asks Titan for its state (blackout, blind, highlight, handles and their pictures), ${Ranges.poll_interval.min} to ${Ranges.poll_interval.max} whole seconds, default ${Defaults.poll_interval}. Lower = feedbacks update sooner, but more traffic to the console.`,
		}),
		...lockable(config, {
			type: 'number',
			id: 'timeout',
			label: 'Give up on a request after (seconds)',
			width: 6,
			default: Defaults.timeout,
			min: Ranges.timeout.min,
			max: Ranges.timeout.max,
			step: 1,
			tooltip: `How long to wait for Titan to answer a request before treating it as failed, ${Ranges.timeout.min} to ${Ranges.timeout.max} whole seconds, default ${Defaults.timeout}.`,
		}),
		moreInfo('polling', 'Polling and feedback timing'),
		{
			type: 'static-text',
			id: 'help_all',
			width: 12,
			label: 'Help',
			value: `<hr/>${HelpText}`,
		},
	]
}
