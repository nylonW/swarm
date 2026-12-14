import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { snapshot, action } from './store.js'

const port = Number(process.env.PORT || 5173)
const dev = process.argv.includes('--dev')
const http = createServer()
const vite = dev
  ? await (
      await import('vite')
    ).createServer({
      server: {
        middlewareMode: true,
        hmr: { server: http },
        fs: { deny: ['**/.swarm/**', '**/.env*', '**/.git/**'] },
      },
      appType: 'spa',
    })
  : null
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}
let writing = Promise.resolve()
http
  .on('request', async (req, res) => {
    const host = req.headers.host
    if (
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host) ||
      req.headers['sec-fetch-site'] === 'cross-site'
    ) {
      res.writeHead(403).end()
      return
    }
    const path = req.url.split('?')[0]
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    if (path.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      try {
        if (path === '/api/state' && req.method === 'GET') return res.end(JSON.stringify(snapshot()))
        if (
          path !== '/api/action' ||
          req.method !== 'POST' ||
          req.headers['content-type'] !== 'application/json'
        )
          throw Error('Invalid request.')
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body += chunk
          if (body.length > 1000000) throw Error('Request too large.')
        }
        const run = writing.then(() => action(JSON.parse(body)))
        writing = run.catch(() => {})
        res.end(JSON.stringify(await run))
      } catch (e) {
        res.statusCode = 400
        res.end(JSON.stringify({ error: e.message }))
      }
      return
    }
    if (vite) return vite.middlewares(req, res)
    const file = resolve('dist', path === '/' ? 'index.html' : path.slice(1))
    try {
      if (!file.startsWith(resolve('dist') + '/')) throw Error()
      const contents = await readFile(file)
      res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream')
      res.end(contents)
    } catch {
      res.writeHead(404).end()
    }
  })
  .listen(port, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + http.address().port
    console.log('Swarm running at ' + url)
    if (process.argv.includes('--open')) {
      const open =
        process.platform === 'darwin'
          ? '/usr/bin/open'
          : process.platform === 'win32'
            ? 'explorer.exe'
            : 'xdg-open'
      execFile(open, [url], (error) => {
        if (error) console.error('Open this address in your browser: ' + url)
      })
    }
  })
