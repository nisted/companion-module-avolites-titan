import type { ModuleInstance } from './instance.js'
import { USERNUMBER } from './fields.js'
import { combineRgb, type CompanionFeedbackDefinitions } from '@companion-module/base'
import { booleanProperties } from './state.js'
import { checked, str } from './options.js'

/** A transparent 1x1 PNG, shown when a handle has no picture */
const blank = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

/** true/false from a value an expression may have made (anything else counts as the default, true) */
function wanted(value: unknown): boolean {
	if (typeof value === 'boolean') return value
	const t = str(value).toLowerCase()
	return !['false', '0', 'off', 'no'].includes(t)
}

export function UpdateFeedbacks(self: ModuleInstance): void {
	const states: CompanionFeedbackDefinitions = {}
	for (const [id, property] of Object.entries(booleanProperties)) {
		states[id] = {
			type: 'boolean',
			name: property.name,
			description:
				'Uses the state reported by Titan. Updates every time the module checks the console (every 5 seconds by default, set on the connection page).',
			defaultStyle: { color: combineRgb(255, 255, 255), bgcolor: combineRgb(180, 0, 0) },
			options: [
				checked({
					type: 'checkbox',
					id: 'active',
					label: 'Active (unchecked = inactive)',
					default: true,
					tooltip: `Ticked: the style shows while ${property.name} is on. Unticked: while it is off. Default: ticked. As an expression: true/false (or 1/0). Can be an expression.`,
				}),
			],
			callback: (feedback) =>
				self.connected &&
				self.state[id as keyof typeof self.state] !== undefined &&
				self.state[id as keyof typeof self.state] === wanted(feedback.options.active ?? true),
		}
	}
	states.playbackActive = {
		type: 'boolean',
		name: 'Playback active (Rebel)',
		description:
			'On while the playback with this user number is active on the console. Updates every time the module checks the console (every 5 seconds by default).',
		defaultStyle: { color: combineRgb(255, 255, 255), bgcolor: combineRgb(102, 51, 153) },
		options: [USERNUMBER],
		callback: (feedback) => {
			const un = str(feedback.options.un)
			return self.connected && self.playbacks.some((p) => p.un === un && p.active)
		},
	}
	self.setFeedbackDefinitions({
		...states,
		image: {
			type: 'advanced',
			name: 'Get image legend of playback',
			description: 'Updates the keys image to the image legend on your console',
			options: [USERNUMBER],
			affectedProperties: ['png64'],
			callback: (feedback) => {
				const key = str(feedback.options.un)
				return { png64: self.imageList[key] ?? blank }
			},
		},
	})
}
