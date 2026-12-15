import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const base = await generateEslintConfig({
	enableTypescript: true,
})

export default [
	...base,
	{
		// Tests run the built module against stand-ins; they aren't part of the package
		files: ['test/**/*.mjs', 'tools/**/*.mjs'],
		rules: {
			'n/no-unpublished-import': 'off',
			'n/no-unsupported-features/node-builtins': 'off',
		},
	},
]
