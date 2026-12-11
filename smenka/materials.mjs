import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mammoth from 'mammoth'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'

const markdown = new TurndownService({ headingStyle: 'atx' }).use(gfm)
const formats = ['md', 'docx', 'pdf', 'png', 'jpg', 'jpeg', 'xlsx', 'pptx', 'drawio', 'zip']
const imageFormats = ['png', 'jpg', 'jpeg']
const hidden = new Set(['правки', 'заметки', 'открытые вопросы', 'паспорт проекта'])

export async function buildMaterials(output, local) {
  const destination = join(output, 'materials')
  await mkdir(destination, { recursive: true })
  let library = []
  if (local) {
    const directory = new URL('../документация/', import.meta.url)
    const entries = await readdir(directory, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    const groups = new Map()
    for (const entry of entries.filter(entry => entry.isFile())) {
      const extension = extname(entry.name)
      const type = extension.slice(1).toLowerCase()
      if (!formats.includes(type)) continue
      const title = entry.name.slice(0, -extension.length).trim()
      let key = title.normalize('NFC').toLocaleLowerCase('ru')
      if (hidden.has(key) || /^создание[ _]интеллектуальн/.test(key) || key === 'ux_ui прототип') continue
      if (key === 'паспорт стартап') key = 'паспорт стартап-проекта'
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push({ type, title, name: entry.name })
    }
    const prototype = new URL('UX_UI%20прототип/', directory)
    const prototypeEntries = await readdir(prototype).catch(error => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    for (const [name, title] of [['maket.pdf', 'UX/UI-прототип — макеты экранов'], ['UI KIT.pdf', 'UI Kit — компоненты и стиль']]) {
      if (!prototypeEntries.includes(name)) continue
      groups.set(title, [{ type: 'pdf', title, name, directory: prototype }])
    }

    for (const [key, variants] of groups) {
      const preferred = variants.some(file => file.type === 'drawio') ? [...imageFormats, ...formats] : formats
      const file = variants.sort((a, b) => preferred.indexOf(a.type) - preferred.indexOf(b.type))[0]
      const id = createHash('sha256').update(key).digest('hex').slice(0, 16)
      const type = file.type === 'docx' ? 'md' : file.type
      const url = 'materials/' + id + '.' + type
      const source = new URL(encodeURIComponent(file.name), file.directory || directory)
      if (file.type === 'docx') {
        const { value } = await mammoth.convertToHtml({ path: fileURLToPath(source) })
        await writeFile(join(output, url), markdown.turndown(value))
      } else {
        await copyFile(source, join(output, url))
      }
      library.push({ id, type, url, title: file.title, names: variants.map(variant => variant.name) })
    }
  } else {
    const snapshot = new URL('./public-materials/', import.meta.url)
    library = JSON.parse(await readFile(new URL('index.json', snapshot), 'utf8'))
    await Promise.all(library.map(file =>
      copyFile(new URL(file.url.slice('materials/'.length), snapshot), join(output, file.url))
    ))
  }
  library.sort((a, b) => a.title.localeCompare(b.title, 'ru'))
  await writeFile(join(destination, 'index.json'), JSON.stringify(library))
}
