import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { buildMaterials } from './materials.mjs'
import { build, context } from 'esbuild'

const serve = process.argv.includes('--serve')
const output = serve ? '.local-preview' : 'dist'
await mkdir(output, { recursive: true })
const files = await readdir('.')
await Promise.all(files.filter(file => /\.(html|css|svg|webp|jpg|png)$/.test(file))
  .map(file => copyFile(file, join(output, file))))

await buildMaterials(output, serve)

const options = {
  entryPoints: ['main.jsx'],
  outfile: join(output, 'app.js'),
  bundle: true,
  jsx: 'automatic',
  loader: { '.woff2': 'file' },
  minify: !serve,
  logLevel: 'info',
}

if (serve) {
  const project = await context(options)
  await project.watch()
  await project.serve({ servedir: output, host: '127.0.0.1', port: 5173 })
} else {
  await build(options)
}
