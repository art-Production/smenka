import { useEffect, useState } from 'react'
import MarkdownIt from 'markdown-it'

const markdown = new MarkdownIt({ html: false, linkify: true })
markdown.inline.ruler.before('html_inline', 'document_break', (state, silent) => {
  const tag = state.src.slice(state.pos).match(/^<br\s*\/?>/i)
  if (!tag) return false
  if (!silent) state.push('hardbreak', 'br', 0)
  state.pos += tag[0].length
  return true
})
const defaultLink = markdown.renderer.rules.link_open
const defaultImage = markdown.renderer.rules.image

function libraryFile(value, files) {
  if (!value || /^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(value)) return null
  const path = value.split('#')[0].replace(/^\.\//, '')
  try { return files.find(file => file.names.includes(decodeURIComponent(path))) } catch { return null }
}

markdown.renderer.rules.link_open = (tokens, index, options, environment, renderer) => {
  const file = libraryFile(tokens[index].attrGet('href'), environment.files)
  if (file) tokens[index].attrSet('href', '?docs&file=' + file.id)
  return defaultLink ? defaultLink(tokens, index, options, environment, renderer) : renderer.renderToken(tokens, index, options)
}

markdown.renderer.rules.image = (tokens, index, options, environment, renderer) => {
  const file = libraryFile(tokens[index].attrGet('src'), environment.files)
  if (file && ['png', 'jpg', 'jpeg'].includes(file.type)) tokens[index].attrSet('src', file.url)
  return defaultImage(tokens, index, options, environment, renderer)
}

export function ProjectDocs() {
  const [files, setFiles] = useState(null)
  const [body, setBody] = useState(null)
  const id = new URLSearchParams(location.search).get('file')
  const file = files?.find(entry => entry.id === id)

  useEffect(() => {
    fetch('materials/index.json')
      .then(response => response.ok ? response.json() : [])
      .then(setFiles, () => setFiles([]))
  }, [])

  useEffect(() => {
    if (file?.type !== 'md') return
    fetch(file.url).then(response => {
      if (!response.ok) throw new Error('Document unavailable')
      return response.text()
    }).then(text => setBody(text), () => setBody('Документ недоступен.'))
  }, [file])

  return <div className="faculty docs">
    <header className="faculty-header"><a href="./"><img src="logo.svg" alt="На стартовую страницу" /></a>
      <a className="pill entry-link" href={id ? '?docs' : './'}>← Назад</a>
    </header>
    <main>
      <h1>{file?.title || 'Документация проекта'}</h1>
      {!files && <p role="status">Загружаем список…</p>}
      {files && !files.length && <p>Не удалось загрузить список материалов. Обнови страницу.</p>}
      {files?.length > 0 && !id && <ul className="docs-list">{files.map(entry =>
        <li key={entry.id}><a href={'?docs&file=' + entry.id}>{entry.title}<span>{entry.type.toUpperCase()}</span></a></li>)}</ul>}
      {files?.length > 0 && id && !file && <p>Материал не найден.</p>}
      {file?.type === 'md' && (body === null ? <p role="status">Открываем материал…</p> :
        <article className={'docs-text' + (file.title.startsWith('Паспорт') ? ' passport-text' : '')}
          dangerouslySetInnerHTML={{ __html: markdown.render(body, { files }) }} />)}
      {file?.type === 'pdf' && <iframe className="docs-pdf" title={file.title} src={file.url} />}
      {file && ['png', 'jpg', 'jpeg'].includes(file.type) && <img className="docs-image" src={file.url} alt={file.title} />}
      {file && !['md', 'pdf', 'png', 'jpg', 'jpeg'].includes(file.type) && <p>Открой скачанный файл в приложении для формата {file.type.toUpperCase()}.</p>}
      {file && <p className="section"><a href={file.url} download>Скачать файл</a></p>}
    </main>
  </div>
}
