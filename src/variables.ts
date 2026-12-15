import type { CompanionVariableDefinitions } from '@companion-module/base'
import type { ModuleInstance } from './instance.js'
import { booleanProperties } from './state.js'
import { playbackVar } from './playbacks.js'

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	const definitions: CompanionVariableDefinitions = {
		connected: { name: 'Connected (1/0)' },
		software_version: { name: 'Titan software version' },
		host: { name: 'Console IP in use (Rebel)' },
	}
	for (const [variableId, property] of Object.entries(booleanProperties)) {
		definitions[variableId] = { name: `${property.name} (1/0/unknown)` }
	}
	// Rebel: one set per playback on the console (rebuilt when the console's playbacks change)
	for (const p of self.playbacks) {
		definitions[playbackVar.legend(p.key)] = { name: `Playback ${p.un}: name (legend)` }
		definitions[playbackVar.active(p.key)] = { name: `Playback ${p.un}: active (1/0)` }
		definitions[playbackVar.picture(p.key)] = { name: `Playback ${p.un}: picture (base64 PNG, blank if none)` }
	}
	self.setVariableDefinitions(definitions)
}
