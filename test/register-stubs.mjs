// Tests run against stand-ins for @companion-module/base (see test/stubs), so they need no
// Companion: the real InstanceBase only works inside Companion.
import { register } from 'node:module'
register('./stub-loader.mjs', import.meta.url)
