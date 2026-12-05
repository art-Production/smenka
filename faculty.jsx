import { useState } from 'react'
import { items } from './content.js'

const storageKey = 'smenka-faculty-demo-v1'
const editable = ['engineer', 'refining']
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
  return <div className="faculty">
    <header className="faculty-header"><img src="logo.svg" alt="Сменка" /><a href="./">К прототипу школьника</a></header>
    <main>
      <h1>Кабинет УВШЭУ</h1>
      <div className="switch" aria-label="Разделы кабинета">
        <button aria-pressed={page === 'statistics'} onClick={() => setPage('statistics')}>Статистика</button>
        <button aria-pressed={page === 'content'} onClick={() => setPage('content')}>Материалы</button>
      </div>
      {page === 'statistics' ? <section className="section card">
        <h2>Прохождение смен</h2><p className="muted small">Демонстрационные данные</p>
        <table className="faculty-table">
          <thead><tr><th scope="col">Смена</th><th scope="col">Начали</th><th scope="col">Завершили</th><th scope="col">Доля завершивших</th></tr></thead>
          <tbody><tr><th scope="row">Инженер-технолог НПЗ</th><td>{stats.started}</td><td>{stats.completed}</td>
            <td>{new Intl.NumberFormat('ru', { style: 'percent' }).format(stats.completed / stats.started)}</td></tr></tbody>
        </table>
      </section> : <section className="section card">
        <h2>Редактирование карточки</h2>
        <label className="faculty-picker">Материал<select value={id} onChange={event => { setId(event.target.value); setNotice('') }}>
          {editable.map(value => <option key={value} value={value}>{edits[value]?.title || items[value].title}</option>)}
        </select></label>
        <form className="form stack" key={id} onSubmit={event => {
          event.preventDefault()
          const fields = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]))
          if (Object.values(fields).some(value => !value)) {
            setNotice('Заполни все поля.')
            return
          }
          setNotice(save(id, fields) ? 'Карточка сохранена в этом браузере.' : 'Браузер заблокировал сохранение.')
        }}>
          <label>Название<input name="title" defaultValue={item.title} maxLength={120} required /></label>
          <label>Краткое описание<textarea name="short" defaultValue={item.short} rows={2} maxLength={300} required /></label>
          <label>Обзор<textarea name="overview" defaultValue={item.overview} rows={5} maxLength={3000} required /></label>
          <div><button className="btn">Сохранить</button></div>
          <p role="status">{notice}</p>
        </form>
      </section>}
    </main>
  </div>
}
