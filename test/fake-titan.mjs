// A pretend Titan WebAPI on 127.0.0.1, enough for the module: version, handles, three states, pictures, and
// script commands (recorded so tests can check exactly what was sent).
import http from 'node:http'

export async function startFakeTitan() {
	const titan = {
		version: '17.0',
		state: {
			'Masters/IsDeskBlackedOut': false,
			'Programmer/BlindActive': false,
			'Programmer/Editor/Fixtures/Highlight': false,
		},
		handles: [],
		commands: [],
		reads: 0,
		failNext: 0,
	}
	const server = http.createServer((req, res) => {
		const url = new URL(req.url, 'http://x')
		const send = (code, body, type = 'application/json') => {
			res.writeHead(code, { 'content-type': type })
			res.end(body)
		}
		if (titan.failNext > 0) {
			titan.failNext--
			return send(500, 'no')
		}
		if (url.pathname.startsWith('/icons/')) return send(200, Buffer.from('PNG:' + url.pathname), 'image/png')
		if (!url.pathname.startsWith('/titan/')) return send(404, 'not found')
		const path = url.pathname.slice('/titan/'.length)
		if (path === 'get/2/System/SoftwareVersion') {
			titan.reads++
			return send(200, JSON.stringify(titan.version))
		}
		if (path === 'handles') return send(200, JSON.stringify(titan.handles))
		if (path.startsWith('get/2/')) {
			const key = path.slice('get/2/'.length)
			if (key in titan.state) return send(200, JSON.stringify(titan.state[key]))
			return send(404, 'unknown')
		}
		if (path.startsWith('script/2/')) {
			if (url.searchParams.has('level_leveldelta') || titan.refuseCommands) {
				// as the real Titan 15.1 does for a misspelt level parameter
				return send(
					500,
					JSON.stringify(
						"Error: Object of type 'System.Boolean' cannot be converted to type 'Avolites.Menus.Maths.LevelAdjust'.",
					),
				)
			}
			titan.commands.push(decodeURIComponent(path + url.search))
			return send(200, 'true', 'text/plain')
		}
		return send(404, 'not found')
	})
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
	titan.port = server.address().port
	titan.close = () => new Promise((resolve) => server.close(resolve))
	titan.icon = (name) => `http://127.0.0.1:${titan.port}/icons/${name}.png`
	return titan
}
