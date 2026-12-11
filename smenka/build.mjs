import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { buildMaterials } from './materials.mjs'
import { build, context } from 'esbuild'
import { Compiler } from 'inkjs/full'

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
  plugins: [{
    name: 'compile-ink',
    setup(plugin) {
      plugin.onLoad({ filter: /\.ink$/ }, async ({ path }) => {
        const source = await readFile(path, 'utf8')
        return { contents: new Compiler(source).Compile().ToJson(), loader: 'json', watchFiles: [path] }
      })
    },
  }],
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
