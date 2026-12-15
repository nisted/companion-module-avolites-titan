// Checks for option values. In base 2.x every option can be switched to an expression, so a value can arrive as
// anything; these turn it into what Titan needs, or throw a plain reason that the action logs (and nothing is sent).
import type { CompanionOptionValues, JsonValue, SomeCompanionActionInputField } from '@companion-module/base'

export type Options = CompanionOptionValues

/** Any option or config value as trimmed text (objects and arrays as JSON) */
export function str(value: unknown): string {
	if (typeof value === 'string') return value.trim()
	if (typeof value === 'number' || typeof value === 'boolean') return String(value)
	if (value === undefined || value === null) return ''
	return JSON.stringify(value) ?? ''
}

/** A number in range. Accepts numbers and number-looking text (expressions often give text). */
export function num(o: Options, id: string, label: string, min: number, max: number, whole = false): number {
	const t = str(o[id])
	if (t === '') throw new Error(`${label} is blank (needs a number from ${min} to ${max})`)
	const n = Number(t)
	if (!Number.isFinite(n)) throw new Error(`${label} "${t}" isn't a number (needs ${min} to ${max})`)
	if (n < min || n > max) throw new Error(`${label} ${t} is out of range (needs ${min} to ${max})`)
	if (whole && !Number.isInteger(n)) throw new Error(`${label} ${t} needs to be a whole number`)
	return n
}

/** On/off. Accepts true/false, 1/0, on/off, yes/no (any case). */
export function bool(o: Options, id: string, label: string): boolean {
	const v = o[id]
	if (typeof v === 'boolean') return v
	const t = str(v).toLowerCase()
	if (['true', '1', 'on', 'yes'].includes(t)) return true
	if (['false', '0', 'off', 'no'].includes(t)) return false
	throw new Error(`${label} "${t}" needs to be on or off (true/false, 1/0)`)
}

/** One of a dropdown's choices. Accepts the choice id, or its label (any case). */
export function choice(o: Options, field: SomeCompanionActionInputField): string {
	if (field.type !== 'dropdown') throw new Error(`${field.label} isn't a dropdown`)
	const t = str(o[field.id])
	const byId = field.choices.find((c) => String(c.id) === t)
	if (byId) return String(byId.id)
	const byLabel = field.choices.find((c) => c.label.toLowerCase() === t.toLowerCase())
	if (byLabel) return String(byLabel.id)
	throw new Error(
		`${field.label} "${t}" isn't one of the choices (${field.choices.map((c) => `${c.id} = ${c.label}`).join(', ')})`,
	)
}

/** A Titan user number: a positive number, decimals allowed (e.g. 1 or 2.5) */
export function userNumber(o: Options, id = 'un', label = 'User number'): string {
	const t = str(o[id])
	if (!/^\d+(?:\.\d+)?$/.test(t) || Number(t) <= 0) throw new Error(`${label} "${t}" needs to be a positive number`)
	return t
}

/** Plain text, not blank */
export function words(o: Options, id: string, label: string): string {
	const t = str(o[id])
	if (t === '') throw new Error(`${label} is blank`)
	return t
}

/** Every option's default, so presets and upgrades can fill every option (Companion 5 skips blanks) */
export function optionDefaults(fields: SomeCompanionActionInputField[]): Record<string, JsonValue> {
	const out: Record<string, JsonValue> = {}
	for (const f of fields) {
		if (f.type === 'static-text') continue
		if ('default' in f && f.default !== undefined) out[f.id] = f.default
	}
	return out
}

/**
 * Let a value made by an expression reach the module even if Companion thinks it's invalid, so the module can
 * log why it was skipped (otherwise Companion skips the whole action without saying why).
 */
export function checked<T extends SomeCompanionActionInputField>(field: T): T {
	if (field.type === 'static-text') return field
	return { ...field, allowInvalidValues: true }
}
