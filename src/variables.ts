import type { CompanionVariableDefinitions } from '@companion-module/base'
import type { ModuleInstance } from './instance.js'
import { booleanProperties } from './state.js'

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	const definitions: CompanionVariableDefinitions = {
		connected: { name: 'Connected (1/0)' },
		software_version: { name: 'Titan software version' },
		host: { name: 'Console IP in use (Rebel)' },
	}
	for (const [variableId, property] of Object.entries(booleanProperties)) {
		definitions[variableId] = { name: `${property.name} (1/0/unknown)` }
	}
	self.setVariableDefinitions(definitions)
}
