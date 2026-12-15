// Copies companion/HELP.md into src/help-text.ts, so the connection page can show the whole help.
// Run: node tools/sync-help.mjs   (a test checks the two match)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HelpUrl = 'https://github.com/nisted/companion-module-avolites-titan/blob/rebel/companion/HELP.md'

export function render(markdown) {
	// links within the help point at GitHub, since the connection page has no anchors
	const forPage = markdown.replace(/\]\(#([^)]+)\)/g, `](${HelpUrl}#$1)`)
	return (
		'// Made by tools/sync-help.mjs from companion/HELP.md. Edit HELP.md, then run: node tools/sync-help.mjs\n' +
		`export const HelpText =\n\t${JSON.stringify(forPage)}\n`
	)
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
export const helpFile = path.join(root, 'companion', 'HELP.md')
export const outFile = path.join(root, 'src', 'help-text.ts')

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	fs.writeFileSync(outFile, render(fs.readFileSync(helpFile, 'utf8')))
	console.log('src/help-text.ts updated')
}
