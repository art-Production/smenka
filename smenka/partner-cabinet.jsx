import { useState } from 'react'
import { Icon } from './icons.jsx'
import './partner-cabinet.css'

const initialScenes = [
  ['08:00', 'Приём смены', 'Наставник передаёт журнал смены. Что проверишь в первую очередь?', ['Журнал событий', 'Сводку показателей', 'Список задач']],
  ['10:00', 'Давление выше нормы', 'На второй колонне давление ползёт вверх, уже выше нормы. Оператор ждёт твоего решения. Что делаешь первым?', ['Снизить подачу', 'Проверить датчики', 'Позвонить начальнику']],
  ['12:00', 'Анализ не по ГОСТу', 'Лаборатория сообщает об отклонении. Какие данные нужны для разбора?', ['Результаты анализа', 'История замеров', 'Отчёт за смену']],
  ['14:00', 'Совещание о выработке', 'Команда обсуждает выработку за смену. С чего начнёшь разговор?', ['План смены', 'Фактические показатели', 'Причины отклонений']],
  ['16:00', 'Обход установки', 'Пора провести обход. Что зафиксируешь в журнале?', ['Наблюдения', 'Показания приборов', 'Вопросы для наставника']],
  ['17:00', 'Итог', 'Смена заканчивается. Что передашь следующей команде?', ['Открытые вопросы', 'Итоги работы', 'Журнал смены']],
].map(([time, title, line, choices]) => ({
  time, title, line, choices, expert: 1, background: 'Операторная (фото УГНТУ)',
  character: 'Ринат, наставник', debrief: 'Сначала данные, потом решение',
}))

const originalFiles = [['Специальности.xlsx'], ['Учебный план.pdf', 'Трудовые функции.pdf'], []]
const fileGroups = [
  ['Специальность', 'Код, название и профиль образовательной программы.'],
  ['Дисциплины и трудовые функции', 'Учебный план, аннотации дисциплин и профстандарт.'],
  ['Экзамены и баллы', 'Предметы ЕГЭ, минимальные и проходные баллы за прошлый год.'],
]

function useLocalDraft(key, fallback) {
  const [draft, setDraft] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
  })
  return [draft, next => {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setDraft(next)
      return true
    } catch { return false }
  }]
}

export function PartnerCabinet({ role }) {
  const employer = role === 'employer'
  const items = employer
    ? [['case', 'Профессии'], ['clock', 'Смены и обзоры'], ['profile', 'Заявки школьников'], ['chart', 'Аналитика']]
    : [['cap', 'Специальности'], ['profile', 'Заявки'], ['chart', 'Аналитика'], ['case', 'Профиль вуза']]
  const active = employer ? 1 : 0
  const [section, setSection] = useState(active)

  return <div className="partner">
    <aside className="partner-sidebar">
      <a href="./" aria-label="На главную Сменки"><img src="logo.svg" alt="Сменка" /></a>
      <strong className="partner-role">Для {employer ? 'работодателей' : 'вузов'}</strong>
      <nav aria-label="Разделы кабинета">
        {items.map(([icon, label], index) => <button key={label} type="button" aria-current={section === index ? 'page' : undefined} onClick={() => setSection(index)}>
          <CabinetIcon name={icon} />{label}
        </button>)}
      </nav>
      <div className="partner-account"><strong>{employer ? 'Мой профиль' : 'УГНТУ'}</strong><small>{employer ? 'Работодатель' : 'Приёмная комиссия'}</small></div>
    </aside>
    <main className="partner-main" style={{ backgroundImage: "linear-gradient(#f4f0f9f5, #f4f0f9f5), url('pattern.webp')" }}>
      <div hidden={section !== active}>{employer ? <Employer /> : <University />}</div>
      {section !== active && <section className="partner-panel"><h1>{items[section][1]}</h1><p>Этот раздел пока недоступен в демоверсии.</p></section>}
    </main>
  </div>
}

function CabinetIcon({ name }) {
  const paths = {
    clock: <><circle cx="12" cy="12" r="10"/><path d="M12 5v7l4 2"/></>,
    chart: <path d="M2 22V10m7 12V4m7 18V13m6 9V2"/>,
    book: <path d="M12 5C9 2 5 2 1 4v17c4-2 8-2 11 0 3-2 7-2 11 0V4c-4-2-8-2-11 1Zm0 0v16"/>,
  }
  if (!paths[name]) return <Icon name={name} />
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function CabinetHeader({ trail, title, subtitle, status, children }) {
  return <header className="partner-header">
    <p className="partner-trail">{trail}</p>
    <h1>{title}</h1>
    <p className="partner-subtitle">{subtitle}</p>
    <div className="partner-header-row"><span className="partner-badge">{status}</span><div className="partner-actions">{children}</div></div>
  </header>
}

function SelectField({ label, value, options, onChange }) {
  return <label className="partner-field">{label}<select value={value} onChange={event => onChange(event.target.value)}>
    {options.map(option => <option key={option}>{option}</option>)}
  </select></label>
}

function Employer() {
  const [saved, save] = useLocalDraft('smenka-employer-cabinet-v1', { scenes: initialScenes })
  const [scenes, setScenes] = useState(saved.scenes)
  const [selected, setSelected] = useState(1)
  const [preview, setPreview] = useState(false)
  const [answer, setAnswer] = useState(null)
  const [message, setMessage] = useState('')
  const scene = scenes[selected]
  const published = saved.published && saved.scenes === scenes
  const canPublish = scenes.every(entry => entry.line.trim() && entry.choices.every(choice => choice.trim()))

  function select(index) {
    setSelected(index)
    setAnswer(null)
  }

  function update(patch) {
    setScenes(current => current.map((entry, index) => index === selected ? { ...entry, ...patch } : entry))
  }

  function addScene() {
    setScenes([...scenes, { ...initialScenes[0], time: '—', title: 'Новая сцена', line: '', choices: ['', '', ''] }])
    select(scenes.length)
    setPreview(false)
    setMessage('Добавлен шаблон сцены. Генерация по трудовой функции пока недоступна.')
  }

  return <>
    <CabinetHeader trail="Смены и обзоры / Инженер-технолог НПЗ" title="Смена технолога" subtitle="18.03.01 Химическая технология · Инженер-технолог НПЗ"
      status={published ? 'Опубликовано в этом браузере' : 'Черновик от ИИ · нужна проверка'}>
      <button className="partner-button" onClick={() => { setPreview(!preview); setAnswer(null) }}>{preview ? 'К редактору' : 'Предпросмотр'}</button>
      <button className="partner-button partner-primary" disabled={!canPublish || published} onClick={() => setMessage(save({ scenes, published: true }) ? 'Демо-версия смены сохранена в этом браузере.' : 'Браузер не смог сохранить смену.')}>Опубликовать <Icon name="arrow" /></button>
    </CabinetHeader>
    <div className="partner-columns partner-employer">
      <section className="partner-panel">
        <h2>Сцены смены</h2>
        <p className="partner-note">Сцен: {scenes.length} · {scene.time} выбрана</p>
        <div className="partner-scenes">{scenes.map(({ time, title }, index) => <button key={index} aria-pressed={selected === index} onClick={() => select(index)}><strong>{time}</strong>{title}</button>)}</div>
        <button className="partner-generate" onClick={addScene}><span aria-hidden="true">+</span>Сгенерировать сцену по трудовой функции</button>
      </section>
      <section className="partner-panel partner-editor">
        <header className="partner-panel-header"><h2>{preview ? 'Предпросмотр сцены' : 'Редактор сцены'}</h2><span>{String(selected + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}</span></header>
        {preview ? <p className="partner-line">{scene.line || 'Добавьте реплику в редакторе.'}</p> : <>
          <div className="partner-pair">
            <SelectField label="Фон" value={scene.background} options={['Операторная (фото УГНТУ)', 'Цех', 'Переговорная']} onChange={background => update({ background })} />
            <SelectField label="Персонаж" value={scene.character} options={['Ринат, наставник', 'Оператор', 'Лаборант']} onChange={character => update({ character })} />
          </div>
          <label className="partner-field">Реплика<textarea value={scene.line} onChange={event => update({ line: event.target.value })} /></label>
        </>}
        <div><strong>Варианты выбора</strong><div className="partner-choices">
          {scene.choices.map((choice, index) => preview
            ? <button className={answer === index ? 'partner-expert' : ''} key={index} onClick={() => setAnswer(index)}>{choice}</button>
            : <div className={scene.expert === index ? 'partner-expert' : ''} key={index}>
              <textarea rows={2} aria-label={`Текст варианта ${index + 1}`} value={choice} onChange={event => update({ choices: scene.choices.map((entry, position) => position === index ? event.target.value : entry) })} />
              <button aria-pressed={scene.expert === index} aria-label={`Отметить вариант ${index + 1} как экспертный`} onClick={() => update({ expert: index })}>{scene.expert === index ? '✓ Как у эксперта' : 'Допустимо'}</button>
            </div>)}
        </div></div>
        {preview ? answer !== null && <p className="partner-callout">{scene.debrief}</p> : <>
          <div className="partner-pair">
            <SelectField label="Разбор после выбора" value={scene.debrief} options={['Сначала данные, потом решение', 'Обсуди решение с наставником']} onChange={debrief => update({ debrief })} />
            <div className="partner-field">Источник<div className="partner-source"><CabinetIcon name="book" />Профстандарт, трудовая функция [код] · учебный план 2026</div></div>
          </div>
          <div className="partner-tip">Проверьте варианты ответов и источник перед публикацией.</div>
        </>}
      </section>
    </div>
    {message && <p className="partner-note" role="status">{message}</p>}
  </>
}

function University() {
  const [saved, save] = useLocalDraft('smenka-university-cabinet-v1', { files: originalFiles, year: '2026 / 2027', step: 0 })
  const [draft, setDraft] = useState(saved)
  const [message, setMessage] = useState('')
  const { files, year, step } = draft
  const complete = files.every(group => group.length > 0)

  function addFile(group, file, index = files[group].length) {
    if (!file) return
    if (!/\.(pdf|xlsx|csv)$/i.test(file.name) || file.size > 20 * 1024 * 1024) {
      setMessage('Выберите PDF, XLSX или CSV размером до 20 МБ.')
      return
    }
    const updated = files.map((names, position) => {
      if (position !== group) return names
      const next = [...names]
      next[index] = file.name
      return next
    })
    setDraft({ ...draft, files: updated, step: 0 })
    setMessage(`Файл «${file.name}» выбран. В демо сохраняется имя файла.`)
  }

  function saveDraft(next) {
    setDraft(next)
    setMessage(save(next) ? 'Карточка сохранена в этом браузере.' : 'Браузер не смог сохранить карточку.')
  }

  function picker(group, index, label, className = '') {
    return <label className={`partner-picker ${className}`}><input aria-label={label} type="file" accept=".pdf,.xlsx,.csv"
      onChange={event => { addFile(group, event.target.files[0], index); event.target.value = '' }} /><span>{label}</span></label>
  }

  return <>
    <CabinetHeader trail="Специальности / Новая карточка" title="Добавление специальности" subtitle="Загрузите документы, чтобы сформировать карточку для школьников."
      status={step === 2 ? 'Опубликовано в этом браузере' : 'Черновик · не опубликовано'}>
      <button className="partner-button" onClick={() => saveDraft(draft)}>Сохранить черновик</button>
      <button className="partner-button partner-primary" disabled={!complete || step === 2}
        onClick={() => step === 0 ? setDraft({ ...draft, step: 1 }) : saveDraft({ ...draft, step: 2 })}>{step === 1 ? 'Опубликовать' : 'Проверить данные'}</button>
    </CabinetHeader>
    <ol className="partner-steps">
      {[['Загрузка', 'Исходные документы'], ['Проверка', 'Данные и профессии'], ['Публикация', 'Карточка для школьников']].map(([title, detail], index) =>
        <li key={title} aria-current={step === index ? 'step' : undefined}><span>{index + 1}</span><div><strong>{title}</strong><small>{detail}</small></div></li>)}
    </ol>
    <div className="partner-columns partner-university">
      <section className="partner-panel">
        <h2>{['Исходные документы', 'Проверка данных', 'Карточка опубликована'][step]}</h2>
        {step > 0 && <p className="partner-callout">{step === 1 ? 'Сверьте демонстрационную карточку со своими документами. Автоматическое извлечение данных пока недоступно.' : 'Карточка доступна в этом браузере. В каталог для школьников демо её не добавляет.'}</p>}
        {step === 0 ? fileGroups.map(([title, description], group) => <section key={title} className="partner-file-group">
          <header><h3>0{group + 1} &nbsp;{title}</h3>
            {group === 1 ? picker(group, undefined, '+ Добавить файл') : <small>{files[group].length ? 'Загружено' : 'Ожидает файл'}</small>}
          </header>
          <p className="partner-note">{description}</p>
          {files[group].map((name, index) => <div key={index} className="partner-file"><CabinetIcon name="book" /><strong>{name}</strong><small>{name.split('.').at(-1).toUpperCase()}</small>{picker(group, index, 'Заменить')}</div>)}
          {!files[group].length && <div className="partner-drop" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); addFile(group, event.dataTransfer.files[0]) }}>
            <span className="partner-file-icon"><CabinetIcon name="book" /></span><div><strong>Перетащите файл сюда</strong><small>PDF, XLSX, CSV · до 20 МБ</small></div>{picker(group, undefined, 'Выбрать файл', 'partner-button')}
          </div>}
        </section>) : <button className="partner-button" onClick={() => setDraft({ ...draft, step: 0 })}>Вернуться к документам</button>}
      </section>
      <aside className="partner-panel partner-specialty">
        <h2>Карточка специальности</h2>
        <p className="partner-subtitle">ИИ извлечёт данные из документов. Перед публикацией их проверяет сотрудник вуза.</p>
        <div className="partner-specialty-card"><small>18.03.01 · Бакалавриат</small><strong>Химическая технология</strong></div>
        <SelectField label="Год приёма" value={year} options={['2026 / 2027', '2027 / 2028', '2028 / 2029']} onChange={next => setDraft({ ...draft, year: next, step: Math.min(step, 1) })} />
        <strong>Что будет в карточке</strong>
        <ul>{['Описание специальности', 'Дисциплины по курсам', 'Связанные профессии', 'Предметы ЕГЭ и баллы'].map((label, index) =>
          <li key={label} className={index === 3 && !files[2].length ? 'partner-missing' : ''}><span aria-hidden="true">{index === 3 && !files[2].length ? '−' : '✓'}</span>{label}</li>)}</ul>
        <div className="partner-callout"><strong>Следующий шаг</strong><small>{complete ? ['Перейдите к проверке данных.', 'Проверьте карточку перед публикацией.', 'Карточка сохранена в браузере.'][step] : 'Добавьте файл с баллами, чтобы перейти к проверке.'}</small></div>
      </aside>
    </div>
    {message && <p className="partner-note" role="status">{message}</p>}
  </>
}
