// Swaps @companion-module/base for a test stand-in (see test/stubs)
const stubs = {
	'@companion-module/base': new URL('./stubs/companion-module-base.mjs', import.meta.url).href,
}
export async function resolve(specifier, context, next) {
	if (stubs[specifier]) return { url: stubs[specifier], shortCircuit: true }
	return next(specifier, context)
}
