import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { connect, initialize, learningLinks } from './learning.mjs'

const db = connect()
await initialize(db)
const root = fileURLToPath(new URL('../dist', import.meta.url))
await readFile(resolve(root, 'index.html'))
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.pdf': 'application/pdf',
  '.md': 'text/markdown; charset=utf-8',
}

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (path === '/api/learning/business-analyst') {
      const links = (await learningLinks(db, 'approved')).map(({ taskId, program, discipline }) => ({ taskId, program, discipline }))
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ links }))
      return
    }
    const file = resolve(root, path === '/' ? 'index.html' : '.' + path)
    if (file.startsWith(root + sep)) {
      const body = await readFile(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(body)
      return
    }
    res.writeHead(404).end()
  } catch (error) {
    const status = error instanceof URIError ? 400 : ['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code) ? 404 : 503
    res.writeHead(status).end()
  }
})

const port = Number(process.env.PORT || 5174)
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Smenka API listening on port ${port}`))
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.end()))
}
