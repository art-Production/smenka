import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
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
  const indexPath = join(output, 'index.html')
  let html = await readFile(indexPath, 'utf8')
  for (const asset of ['app.js', 'app.css', 'style.css']) {
    const contents = await readFile(join(output, asset))
    const version = createHash('sha256').update(contents).digest('hex').slice(0, 12)
    html = html.replace(`"${asset}"`, `"${asset}?v=${version}"`)
  }
  await writeFile(indexPath, html)
}
