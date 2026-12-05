import { useEffect, useState } from 'react'
import { items } from './content.js'

const storageKey = 'smenka-faculty-demo-v1'
const editable = ['biu', 'beg', 'ugntu', 'businessAnalyst', 'systemsAnalyst', 'gpnDigital', 'engineer', 'refining']
const stats = { started: 24, completed: 18 }

export function useEdits() {
  const [edits, setEdits] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey)) || {} } catch { return {} }
  })

  function save(id, patch) {
    const next = { ...edits, [id]: patch }
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { return false }
    setEdits(next)
    return true
  }

  return [edits, save]
}

export function Faculty({ edits, save }) {
  const [page, setPage] = useState('statistics')
  const [id, setId] = useState(editable[0])
  const [notice, setNotice] = useState('')
  const item = { ...items[id], ...edits[id] }
  const [draft, setDraft] = useState(null)
  const values = draft || item
  const fields = ['title', 'short', 'overview']
  const dirty = Boolean(draft && fields.some(key => draft[key] !== item[key]))
  const completion = new Intl.NumberFormat('ru', { style: 'percent' }).format(stats.completed / stats.started)

  useEffect(() => {
    if (!dirty) return
    const warn = event => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function navigate(action) {
    if (dirty && !window.confirm('В карточке есть несохранённые изменения. Выйти без сохранения?')) return
    setDraft(null)
    setNotice('')
    action()
  }

  function changeField(event) {
    setDraft({ ...values, [event.target.name]: event.target.value })
    setNotice('')
  }
  return <div className="faculty">
    <header className="faculty-header"><img src="logo.svg" alt="Сменка" /><a href="./">К прототипу школьника</a></header>
    <main>
      <h1>Кабинет УВШЭУ</h1>
      <div className="switch" aria-label="Разделы кабинета">
        <button aria-pressed={page === 'statistics'} onClick={() => page !== 'statistics' && navigate(() => setPage('statistics'))}>Статистика</button>
        <button aria-pressed={page === 'content'} onClick={() => page !== 'content' && setPage('content')}>Материалы</button>
      </div>
      {page === 'statistics' ? <section className="section card">
        <h2>Прохождение смен</h2><p className="muted small">Демонстрационные данные</p>
        <div className="faculty-mobile-stats">
          <h3>Инженер-технолог НПЗ</h3>
          <dl><div><dt>Начали</dt><dd>{stats.started}</dd></div><div><dt>Завершили</dt><dd>{stats.completed}</dd></div>
            <div><dt>Доля завершивших</dt><dd>{completion}</dd></div></dl>
        </div>
        <table className="faculty-table">
          <thead><tr><th scope="col">Смена</th><th scope="col">Начали</th><th scope="col">Завершили</th><th scope="col">Доля завершивших</th></tr></thead>
          <tbody><tr><th scope="row">Инженер-технолог НПЗ</th><td>{stats.started}</td><td>{stats.completed}</td>
            <td>{completion}</td></tr></tbody>
        </table>
      </section> : <section className="section card">
        <h2>Редактирование карточки</h2>
        <label className="faculty-picker">Материал<select value={id} onChange={event => navigate(() => setId(event.target.value))}>
          {editable.map(value => <option key={value} value={value}>{edits[value]?.title || items[value].title}</option>)}
        </select></label>
        <div className="faculty-editor"><form className="form stack" key={id} onSubmit={event => {
          event.preventDefault()
          const fields = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]))
          if (Object.values(fields).some(value => !value)) {
            setNotice('Заполни все поля.')
            return
          }
          if (save(id, fields)) {
            setNotice('Карточка сохранена в этом браузере.')
            setDraft(null)
          } else setNotice('Браузер заблокировал сохранение.')
        }}>
          <label>Название<input name="title" value={values.title} onChange={changeField} maxLength={120} required /></label>
          <label>Краткое описание<textarea name="short" value={values.short} onChange={changeField} rows={2} maxLength={300} required /></label>
          <label>Обзор<textarea name="overview" value={values.overview} onChange={changeField} rows={5} maxLength={3000} required /></label>
          <div><button className="btn">Сохранить</button></div>
          <p role="status">{notice}</p>
        </form><aside className="faculty-preview"><h3>Предпросмотр карточки</h3>
          <h2>{values.title}</h2><p>{values.short}</p><p>{values.overview}</p>
          <a href={'?card=' + id} target="_blank" rel="noopener">Открыть сохранённую карточку</a>
        </aside></div>
      </section>}
    </main>
  </div>
}
