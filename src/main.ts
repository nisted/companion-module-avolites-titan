// Companion (module base 2.x) loads this: the connection class as the default export, and its upgrade scripts.
import { ModuleInstance } from './instance.js'
import { getUpgradeScripts } from './upgrades.js'

export const UpgradeScripts = getUpgradeScripts()
export default ModuleInstance
