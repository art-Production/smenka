import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { build, context } from 'esbuild'

await mkdir('dist', { recursive: true })
const files = await readdir('.')
await Promise.all(files.filter(file => /\.(html|css|svg|webp)$/.test(file))
  .map(file => copyFile(file, 'dist/' + file)))

const serve = process.argv.includes('--serve')
const options = {
  entryPoints: ['main.jsx'],
  outfile: 'dist/app.js',
  bundle: true,
  jsx: 'automatic',
  minify: !serve,
  logLevel: 'info',
}

if (serve) {
  const project = await context(options)
  await project.watch()
  await project.serve({ servedir: 'dist', host: '127.0.0.1', port: 5173 })
} else {
  await build(options)
}
