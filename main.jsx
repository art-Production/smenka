import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { categories, catalogOrder, examOptions, feedback, items, profiles, questions, shifts } from './content.js'
import { Faculty, useEdits } from './faculty.jsx'
import { Icon } from './icons.jsx'

const Demo = createContext(null)
const useDemo = () => useContext(Demo)
const key = 'smenka-demo-v1'
const tabs = { home: 'Главная', feed: 'Лента', profile: 'Профиль' }
const date = () => new Date().toISOString()

function load() {
  let saved
  try { saved = JSON.parse(localStorage.getItem(key)) } catch {}
  saved ||= {}
  return {
    profile: saved.profile || {},
    favorites: (saved.favorites || []).filter(id => id in items),
    favoriteCategories: (saved.favoriteCategories || []).filter(id => id in categories),
    tests: saved.tests || (Number.isInteger(saved.quiz) ? [{ profile: saved.quiz }] : []),
    shifts: saved.shifts || (Array.isArray(saved.feedback) ? [{ feedback: saved.feedback }] : []),
  }
}

function App() {
  const [history, setHistory] = useState([{ page: 'splash' }])
  const [saved, setSaved] = useState(load)
  const [saveError, setSaveError] = useState(false)
  const [email, setEmail] = useState('')
  const [answers, setAnswers] = useState([])
  const [historyKind, setHistoryKind] = useState('tests')
  const [edits, setEdits] = useEdits()
  const route = history.at(-1)
  const { page } = route
  const gated = ['splash', 'login', 'confirm'].includes(page)
  const selectedTab = Object.keys(tabs).indexOf(page)
  const main = useRef(null)

  function go(page, data = {}, mode) {
    const next = { page, ...data }
    setHistory(current => page in tabs ? [next] : [...(mode === 'replace' ? current.slice(0, -1) : current), next])
  }

  function back() {
    setHistory(current => current.length > 1 ? current.slice(0, -1) : [{ page: 'home' }])
  }

  function update(patch) {
    setSaved({ ...saved, ...patch })
  }

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(saved))
      setSaveError(false)
    } catch { setSaveError(true) }
  }, [saved])

  useEffect(() => {
    const timer = setTimeout(() => setHistory([{ page: 'login' }]),
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 450 : 1600)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
    main.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [page, route.id, route.kind])

  function start(flow) {
    setAnswers([])
    go(flow, { index: 0 })
  }

  function answer(value) {
    const next = answers.slice()
    next[route.index] = value
    setAnswers(next)
  }

  function advance() {
    const isQuiz = page === 'quiz'
    const scenes = isQuiz ? questions : shifts
    const result = [...answers]
    if (isQuiz && !scenes[route.index].choices) result[route.index] ??= 3
    if (result[route.index] === undefined) return
    setAnswers(result)
    if (route.index < scenes.length - 1) {
      go(page, { index: route.index + 1 })
      return
    }

    const record = { date: date() }
    if (isQuiz) {
      const totals = [0, 0, 0]
      questions.forEach((question, index) => {
        const value = result[index]
        if (question.choices) totals[question.tags[value]] += 3
        else totals[question.tag] += value - 1
      })
      record.profile = totals.indexOf(Math.max(...totals))
    } else {
      record.score = shifts.filter((scene, index) => scene.best === result[index]).length
    }
    const kind = isQuiz ? 'tests' : 'shifts'
    update({ [kind]: [record, ...saved[kind]] })
    setHistory(current => [...current.filter(entry => entry.page !== page), {
      page: isQuiz ? 'test-result' : 'shift-result', index: 0,
    }])
  }

  const value = { route, go, back, saved, update, email, setEmail, start, answers, answer, advance, historyKind, setHistoryKind, edits }
  if (new URLSearchParams(location.search).has('faculty')) return <Faculty edits={edits} save={setEdits} />

  const View = views[page]
  return <Demo.Provider value={value}>
    <div className={'phone' + (gated ? ' auth-mode' : '') + (page === 'splash' ? ' splash-mode' : '')}>
      {!gated && <header><button className="logo" onClick={() => go('home')} aria-label="Сменка, на главную"><img src="logo.svg" alt="Сменка" /></button></header>}
      <main id="screen" ref={main}>
        <View key={page + '-' + (route.id ?? route.kind ?? route.index ?? '')} />
        {saveError && <p className="small muted" role="status">Браузер заблокировал сохранение. Данные доступны до перезагрузки.</p>}
      </main>
      {!gated && <nav aria-label="Разделы" className={selectedTab >= 0 ? 'has-selection' : ''}
        style={{ '--tab-x': 11 + (selectedTab + 0.5) * 83 / 3 + '%' }}>
        <div className="tab-background" aria-hidden="true"><i className="nav-fill left" /><svg className="notch" viewBox="0 0 90 60" preserveAspectRatio="none"><path d="M0 0C22 0 20 40 45 40S68 0 90 0V60H0Z" /></svg><i className="nav-fill right" /></div>
        {Object.entries(tabs).map(([id, label]) => <button key={id} onClick={() => go(id)} aria-label={label} aria-current={page === id ? 'page' : undefined}><span><Icon name={id} /></span></button>)}
      </nav>}
    </div>
  </Demo.Provider>
}

function Title({ children, back = false, extra }) {
  return <div className="titlebar">{back && <Back />}<h1 tabIndex={-1}>{children}</h1>{extra}</div>
}

function Back() {
  const { back } = useDemo()
  return <button className="round back" onClick={back} aria-label="Назад"><Icon name="back" /></button>
}

function Section({ title, children }) {
  return <section className="section"><h2>{title}</h2>{children}</section>
}

function Auth() {
  const { route, go, email, setEmail } = useDemo()
  const confirm = route.page === 'confirm'
  const [error, setError] = useState('')
  const [field, setField] = useState(null)
  const keys = confirm ? ['123', '456', '789', '0⌫'] : ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm⌫', '@.-_']
  const showKeys = field && matchMedia('(hover: hover) and (pointer: fine)').matches
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (!confirm) {
      setEmail(form.get('email').trim())
      go('confirm', {}, 'replace')
    } else if (form.get('code') === '123456') {
      go('home')
    } else {
      setError('Введи демо-код 123456.')
    }
  }
  return <div className={'auth-shell' + (field ? ' typing' : '')}>
    <form className="auth-form form" onSubmit={submit}
      onFocus={event => { if (event.target.matches('input')) setField(event.target) }}
      onBlur={event => { if (event.target.matches('input')) setField(null) }}
      onMouseDown={event => { if (field && event.target.closest('button')) event.preventDefault() }}
      onKeyDown={event => { if (event.key === 'Escape') field?.blur() }}>
    <img className="auth-logo" src="logo.svg" alt="Сменка" />
    {confirm ? <>
      <div className="auth-copy"><h1 tabIndex={-1}>Подтвердите почту</h1><p className="muted">Почта для входа: {email}</p></div>
      <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" placeholder="Введите код" aria-label="Код подтверждения" required />
      <button type="button" className="link-button" onClick={() => setError('Письма в демо не отправляются. Используй код 123456.')}>Отправить код ещё раз</button>
      <p className="small muted" role="status">{error || 'Демо-код: 123456'}</p>
    </> : <>
      <input name="email" type="email" placeholder="Введите email" aria-label="Email" defaultValue={email} required />
      <input type="password" autoComplete="off" placeholder="Введите пароль" aria-label="Пароль" required />
      <p className="small muted">Для демо подойдут test@example.com и любой вымышленный пароль.</p>
    </>}
    <button className="btn auth-submit">Продолжить <Icon name="arrow" /></button>
    {confirm ? <button type="button" className="link-button" onClick={() => go('login', {}, 'replace')}>Изменить email</button> :
      <a className="faculty-link" href="?faculty">Кабинет УВШЭУ</a>}
    </form>
    {showKeys && <div className="mock-keys" onMouseDown={event => event.preventDefault()}>
      {keys.map(row => <div key={row} className="key-row">{Array.from(row, value =>
        <button key={value} type="button" tabIndex={-1} aria-label={value === '⌫' ? 'Стереть' : undefined}
          onClick={() => {
            if (value === '⌫') field.value = field.value.slice(0, -1)
            else if (field.maxLength < 0 || field.value.length < field.maxLength) field.value += value
          }}>{value}</button>)}</div>)}
    </div>}
  </div>
}

function Search({ initial = '' }) {
  const { go, route } = useDemo()
  return <form className="search" role="search" onSubmit={event => {
    event.preventDefault()
    const query = new FormData(event.currentTarget).get('query').trim()
    go(route.kind ? 'category' : 'feed', { kind: route.kind, query }, 'replace')
  }}>
    <input type="search" name="query" defaultValue={initial} aria-label="Поиск по каталогу" placeholder="Профессия, специальность, компания или вуз" />
    <button className="round" aria-label="Найти"><Icon name="search" /></button>
  </form>
}

function QuizCallout() {
  const { start } = useDemo()
  return <section className="hero"><h2>Нет идей, кем хочешь быть?</h2><p>Узнай, какие профессии подходят именно тебе.</p>
    <button className="btn" onClick={() => start('quiz')}>Пройти тест <Icon name="arrow" /></button></section>
}

function Home() {
  const { go } = useDemo()
  const carousel = useRef(null)
  const drag = useRef(null)
  const [active, setActive] = useState(1)
  const entries = Object.entries(categories)
  function select(index, behavior = 'smooth') {
    const container = carousel.current
    const card = container.children[index]
    container.scrollTo({ left: card.offsetLeft - (container.clientWidth - card.clientWidth) / 2, behavior })
  }
  useEffect(() => { select(1, 'instant') }, [])
  function stopDrag(event) {
    drag.current = null
    event.currentTarget.classList.remove('is-dragging')
  }
  return <><h1 tabIndex={-1}>Кем ты станешь<br />после вуза?</h1>
    <p className="muted">Проживи один рабочий день в профессии, пройди профориентационный тест и собери свой образовательный маршрут.</p>
    <Search /><QuizCallout />
    <section aria-label="Категории каталога">
      <div className="carousel" ref={carousel}
        onPointerDown={event => {
          if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button')) return
          const container = event.currentTarget
          drag.current = { x: event.clientX, left: container.scrollLeft }
          container.setPointerCapture(event.pointerId)
          container.classList.add('is-dragging')
        }}
        onPointerMove={event => {
          if (drag.current) event.currentTarget.scrollLeft = drag.current.left + drag.current.x - event.clientX
        }}
        onLostPointerCapture={stopDrag}
        onScroll={event => {
        const container = event.currentTarget
        const center = container.getBoundingClientRect().left + container.clientWidth / 2
        const distances = Array.from(container.children, card => Math.abs(card.getBoundingClientRect().left + card.clientWidth / 2 - center))
        setActive(distances.indexOf(Math.min(...distances)))
      }}>
        {entries.map(([id, category], index) => <article key={id} className={'carousel-card' + (index === active ? ' is-current' : '')}>
          <Icon name={category.icon} /><h2>{category.title}</h2><p>{category.blurb}</p>
          <button className="round arrow" onClick={() => go('category', { kind: id })} aria-label={'Открыть ' + category.title}><Icon name="arrow" /></button>
        </article>)}
      </div>
      <div className="carousel-dots" aria-label="Прокрутить категории">{entries.map(([id, category], index) =>
        <button key={id} aria-label={category.title} aria-current={index === active || undefined} onClick={() => select(index)} />)}</div>
    </section>
  </>
}

function Favorite({ id, category = false }) {
  const { saved, update } = useDemo()
  const kind = category ? 'favoriteCategories' : 'favorites'
  const values = saved[kind]
  const selected = values.includes(id)
  return <button type="button" className={'heart' + (selected ? ' selected' : '')} aria-pressed={selected}
    aria-label={(selected ? 'Убрать из избранного: ' : 'Добавить в избранное: ') + (category ? categories[id].title : items[id].title)}
    onClick={() => update({ [kind]: selected ? values.filter(value => value !== id) : [...values, id] })}><Icon name="heart" /></button>
}

function Cards({ ids, tiles = false }) {
  const { go, edits } = useDemo()
  return <div className={tiles ? 'grid' : 'rows'}>{ids.map(id => {
    const item = { ...items[id], ...edits[id] }
    const card = tiles && item.kind !== 'specialty'
    const arrow = <button className="round arrow" aria-label={'Открыть: ' + item.title} onClick={() => go('detail', { id })}><Icon name="arrow" /></button>
    return card ?
      <article key={id} className="tile" data-kind={item.kind} style={{ '--image': "url('" + item.image + ".webp')" }}>
        <div className="tile-top"><span className="tile-tag">{categories[item.kind].singular}</span><Favorite id={id} /></div>
        <div className="tile-bottom"><h3>{item.title}</h3><p>{item.short}</p>{arrow}</div>
      </article> :
      <article key={id} className="row">
        {item.kind === 'company' && <img src={item.image + '.webp'} alt="" />}
        <div className="row-title"><h3>{item.title}</h3><p>{item.code || categories[item.kind].singular}</p></div><Favorite id={id} />{arrow}
      </article>
  })}</div>
}

function Links({ title, ids, tiles }) {
  return ids?.length ? <Section title={title}><Cards ids={ids} tiles={tiles} /></Section> : null
}

function Catalog() {
  const { route, go, edits } = useDemo()
  const [filters, setFilters] = useState(false)
  const [area, setArea] = useState(route.area || '')
  const query = route.query?.trim().toLocaleLowerCase('ru')
  const ids = catalogOrder.filter(id => {
    const item = { ...items[id], ...edits[id] }
    return (!route.kind || item.kind === route.kind) && (!area || item.area === area) &&
      (!query || [item.title, item.short, item.code, item.area, categories[item.kind].singular].some(value => value?.toLocaleLowerCase('ru').includes(query)))
  })
  return <>
    <Title back={Boolean(route.kind)} extra={<button className="round filter" onClick={() => setFilters(!filters)} aria-expanded={filters} aria-label="Фильтры"><Icon name="filter" /></button>}>{categories[route.kind]?.title || 'Лента'}</Title>
    <div className="chips" aria-label="Категории">
      <button className={'chip' + (!route.kind ? ' selected' : '')} onClick={() => go('feed', { query: route.query, area })}>Все</button>
      {Object.entries(categories).map(([id, category]) => <button key={id} className={'chip' + (route.kind === id ? ' selected' : '')} aria-pressed={route.kind === id}
        onClick={() => id !== route.kind && go('category', { kind: id, query: route.query, area }, route.kind ? 'replace' : undefined)}>{category.singular}</button>)}
    </div>
    {filters && <section className="filter-panel"><h2>Фильтры</h2><label>Направление<select value={area} onChange={event => setArea(event.target.value)}><option value="">Все направления</option>
      {['Нефтегаз', 'ИТ', 'Инженерия'].map(value => <option key={value}>{value}</option>)}</select></label>
      {route.kind && <div className="filter-favorite"><Favorite id={route.kind} category />Избранное</div>}
      <button className="btn" onClick={() => setFilters(false)}>Готово</button></section>}
    <Search key={route.query ?? ''} initial={route.query} />
    {ids.length ? <Cards ids={ids} tiles={route.kind !== 'specialty'} /> : <p className="empty">По этим условиям ничего не найдено.</p>}
  </>
}

function Disclosure({ label, children }) {
  return <details className="disclosure"><summary><span className="closed-label">{label}</span><span className="open-label">Скрыть</span><Icon name="down" /></summary><div className="disclosure-body">{children}</div></details>
}

function Detail() {
  const { route, start, edits } = useDemo()
  const item = { ...items[route.id], ...edits[route.id] }
  return <><Back /><div className="detail-title"><h1 tabIndex={-1}>{item.title}</h1></div><p className="muted">{item.short}</p>
    <Disclosure label="Читать обзор"><h2>{item.title}</h2><p>{item.overview}</p></Disclosure>
    {item.highlights && <Section title={item.kind === 'university' ? 'Сотрудничество' : 'О компании'}><div className="highlights">{item.highlights.map(text => <p key={text}>{text}</p>)}</div></Section>}
    {item.exams && <Section title="Какие ЕГЭ могут пригодиться"><div className="tags">{item.exams.map(exam => <span key={exam}>{exam}</span>)}</div>
      <p className="small muted">Пример для родственных программ бакалавриата. На перечисленные программы СПО ЕГЭ не требуется.</p></Section>}
    {item.subjects && <div className="section subjects"><Disclosure label="Смотреть предметы"><ol>{item.subjects.map(subject => <li key={subject}>{subject}</li>)}</ol></Disclosure></div>}
    <Links title={item.kind === 'company' ? 'Кем работать?' : 'Подходящие профессии'} ids={item.careers} tiles={item.kind === 'company'} />
    <Links title="Подходящие специальности" ids={item.specialties} />
    {item.salary && <Section title="Средняя зарплата по Республике Башкортостан">
      <div className="salary">
        <Icon name="money" />
        <div><strong>{item.salary}</strong><small>по данным открытых вакансий (2025)</small></div>
      </div>
    </Section>}
    <Links title="Где работать?" ids={item.employers} /><Links title="Где учиться?" ids={item.universities} />
    {route.id === 'engineer' && <button className="btn full" onClick={() => start('shift')}>Пройти смену →</button>}
  </>
}

function Profile() {
  const { saved, go, historyKind, setHistoryKind } = useDemo()
  const { name, grade, city, exam, subjects } = saved.profile
  const tests = historyKind === 'tests'
  const records = saved[historyKind]
  return <><Title>Профиль</Title><div className="profile-heading"><h2>{name || 'Заполни свой профиль'}</h2>
    {(grade || city) && <p className="muted">{[grade && grade + ' класс', city].filter(Boolean).join(' · ')}</p>}
    {exam && <p className="small muted">{[exam, ...(subjects || [])].join(' · ')}</p>}</div>
    <button className="pill" onClick={() => go('edit-profile')}>Редактировать данные</button>
    <button className="pill full between" onClick={() => go('favorites')}>♡ Избранное →</button>
    <QuizCallout />
    <Section title="История прохождения">
      <div className="switch" aria-label="Тип истории">
        <button aria-pressed={tests} onClick={() => setHistoryKind('tests')}>Тесты</button>
        <button aria-pressed={!tests} onClick={() => setHistoryKind('shifts')}>Смены</button>
      </div>
      <div className="history">{records.length ? records.map((record, index) =>
        <button key={record.id ?? index} className="history-row" onClick={() => go(tests ? 'test-result' : 'shift-result', { index })}>
          <Icon name={tests ? 'feed' : 'case'} /><span><strong>{tests ? 'Тест на профориентацию' : 'Смена инженера-технолога НПЗ'}</strong>
            <small>{record.date ? new Date(record.date).toLocaleDateString('ru-RU', { dateStyle: 'long' }) : 'Результат из предыдущей версии'}</small></span><Icon name="arrow" />
        </button>) : <p className="empty">{tests ? 'Здесь появятся пройденные тесты.' : 'Здесь появятся пройденные смены.'}</p>}</div>
    </Section>
  </>
}

function Favorites() {
  const { saved, go } = useDemo()
  return <><Title back>Избранное</Title>
    {saved.favoriteCategories.length > 0 && <Section title="Категории"><div className="rows">
      {saved.favoriteCategories.map(id => <div key={id} className="row">
        <button className="saved-category" onClick={() => go('category', { kind: id })}>{categories[id].title} →</button><Favorite id={id} category />
      </div>)}</div></Section>}
    {Object.entries(categories).map(([id, category]) => <Links key={id} title={category.title}
      ids={saved.favorites.filter(item => items[item].kind === id)} tiles={id !== 'specialty'} />)}
    {!saved.favorites.length && !saved.favoriteCategories.length && <p className="empty">Нажми на сердечко в каталоге, чтобы сохранить категорию или карточку.</p>}
    <QuizCallout />
  </>
}

function EditProfile() {
  const { saved, update, back } = useDemo()
  const profile = saved.profile
  const [exam, setExam] = useState(profile.exam || '')
  const [subjects, setSubjects] = useState(profile.subjects || [])
  return <><Title back>Редактировать данные</Title>
    <form className="form stack" onSubmit={event => {
      event.preventDefault()
      const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]))
      update({ profile: { ...values, subjects, name: [values.last, values.first, values.middle].filter(Boolean).join(' ') } })
      back()
    }}>
      {Object.entries({ last: 'Фамилия', first: 'Имя', middle: 'Отчество' }).map(([field, label]) =>
        <label key={field}>{label}<input name={field} defaultValue={profile[field]} maxLength={80} required={field !== 'middle'} /></label>)}
      <label>Класс<select name="grade" defaultValue={profile.grade || ''}><option value="">Выбери класс</option>
        {[7, 8, 9, 10, 11].map(grade => <option key={grade}>{grade}</option>)}</select></label>
      <label>Город<input name="city" defaultValue={profile.city} maxLength={80} /></label>
      <label>Экзамен<select name="exam" value={exam} onChange={event => { setExam(event.target.value); setSubjects([]) }}>
        <option value="">Выбери экзамен</option>{Object.keys(examOptions).map(value => <option key={value}>{value}</option>)}
      </select></label>
      {examOptions[exam] && <fieldset><legend>Предметы</legend><div className="checks">{examOptions[exam].map(subject =>
        <label key={subject} className="choice"><input type="checkbox" checked={subjects.includes(subject)} onChange={event =>
          setSubjects(event.target.checked ? [...subjects, subject] : subjects.filter(value => value !== subject))} />{subject}</label>)}</div></fieldset>}
      <button className="btn full">Сохранить</button>
    </form>
  </>
}

function Quiz() {
  const { route: { index }, answers, answer, advance } = useDemo()
  const question = questions[index]
  const value = answers[index]
  return <><Title back>Профориентация</Title>
    <section className="card"><h2 id="question">{question.title}</h2>
      {question.choices ? <div className="options">{question.choices.map((choice, index) => <label key={choice} className="choice">
        <input type="radio" name="answer" checked={value === index} onChange={() => answer(index)} /><span>{choice}</span></label>)}</div> :
        <><output id="score" htmlFor="interest">{value ?? 3} из 5</output><input className="scale" type="range" min="1" max="5" id="interest"
          value={value ?? 3} onChange={event => answer(Number(event.target.value))} aria-labelledby="question" />
          <div className="scale-labels"><span>1 — совсем не интересно</span><span>5 — очень интересно</span></div></>}
      <button className="btn full" onClick={advance} disabled={Boolean(question.choices) && value === undefined}>
        {index === questions.length - 1 ? 'Посмотреть результат' : 'Далее'} →
      </button>
    </section>
    <p className="progress-label">Вопрос {index + 1} из {questions.length}</p>
  </>
}

function TestResult() {
  const { saved, route } = useDemo()
  const result = profiles[saved.tests[route.index]?.profile] || profiles[0]
  return <><Title back>Результат теста</Title><section className="card"><h2>{result.title}</h2><p>{result.detail}</p></section>
    <Links title="Подходящие профессии" ids={result.careers} tiles /><Links title="Подходящие специальности" ids={result.specialties} /></>
}

function Shift() {
  const { route: { index }, answers, answer, advance } = useDemo()
  const frame = useRef(null)
  const timer = useRef(null)
  const scene = shifts[index]
  const last = index === shifts.length - 1
  const [busy, setBusy] = useState(false)
  const next = useRef(advance)
  useEffect(() => { next.current = advance }, [advance])
  useEffect(() => {
    frame.current?.focus({ preventScroll: true })
    return () => clearTimeout(timer.current)
  }, [])
  return <><Title back>Смена инженера-технолога НПЗ</Title>
    <section className="scene"><div className="scene-frame" aria-busy={busy}>
      <div className="scene-top" ref={frame} tabIndex={-1} aria-label={'Ситуация ' + (index + 1) + ' из ' + shifts.length}>
        <strong>{scene.time}</strong><span>{index + 1}/{shifts.length}</span></div>
      <div className="situation"><div className="bubble"><h2>{scene.title}</h2><p>{scene.story}</p></div><img src="engineer.webp" alt="" /></div>
      <div className="shift-options">{scene.choices.map((choice, value) =>
        <button key={choice} disabled={busy} aria-pressed={answers[index] === value} onClick={() => {
          answer(value)
          if (last) return
          setBusy(true)
          timer.current = setTimeout(() => next.current(), 350)
        }}>{choice}</button>)}</div>
      {last && <button className="btn full" disabled={answers[index] === undefined} onClick={advance}>Завершить смену →</button>}
    </div></section>
  </>
}

function ShiftResult() {
  const { saved, route, update } = useDemo()
  const [status, setStatus] = useState('')
  const [copy, setCopy] = useState('')
  const record = saved.shifts[route.index]
  const score = Number.isInteger(record.score) ? record.score : null
  const responses = record.feedback?.map((values, index) => values.map(value => feedback[index].items[value]).filter(Boolean).join(', '))
  const labels = ['Понравилось', 'Не понравилось']

  async function share() {
    const text = ['Я прошёл смену инженера-технолога НПЗ в «Сменке»!',
      score === null ? '' : 'Мои решения совпали в ' + score + ' из ' + shifts.length + ' ситуаций.',
      ...(responses || []).map((value, index) => value ? labels[index] + ': ' + value + '.' : '')].filter(Boolean).join('\n')
    try {
      if (navigator.share) await navigator.share({ title: 'Моя смена', text })
      else {
        await navigator.clipboard.writeText(text)
        setStatus('Результат скопирован.')
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        setCopy(text)
        setStatus('Скопируй этот текст для отправки.')
      }
    }
  }

  return <><Title back>Ты прошёл смену инженера-технолога НПЗ</Title>
    {score !== null && <div className="score"><strong>{score} из {shifts.length}</strong><p>Твои решения совпали с решениями инженера-технолога НПЗ в этом сценарии.</p></div>}
    {responses ? <Section title="Твоя обратная связь"><div className="card summary">
      {responses.some(Boolean) ? responses.map((value, index) => value && <div key={labels[index]}><h3>{labels[index]}</h3><p>{value}</p></div>) : <p>Ответы не выбраны.</p>}
    </div></Section> : <form className="card" onSubmit={event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      const values = feedback.map((_, index) => form.getAll('feedback-' + index).map(Number))
      update({ shifts: saved.shifts.map((shift, index) => index === route.index ? { ...shift, feedback: values } : shift) })
    }}>
      {feedback.map((group, index) => <fieldset key={group.title}><legend>{group.title}</legend><div className="options">{group.items.map((item, value) =>
        <label key={item} className="choice"><input type="checkbox" name={'feedback-' + index} value={value} /><span>{item}</span></label>)}</div></fieldset>)}
      <button className="btn">Сохранить</button>
    </form>}
    <Links title="Что дальше?" ids={items.engineer.specialties} />
    <button className="btn full purple" onClick={share}>Поделиться результатом →</button>
    <p className="share-status small muted" role="status">{status}</p>
    {copy && <textarea readOnly value={copy} rows={5} aria-label="Текст результата для отправки" onFocus={event => event.target.select()} />}
  </>
}

const views = {
  splash: () => <div className="splash"><img src="mark.svg" alt="Сменка" /><p>Один день<br />из профессии</p></div>,
  login: Auth, confirm: Auth, home: Home, feed: Catalog, category: Catalog, detail: Detail,
  profile: Profile, favorites: Favorites, 'edit-profile': EditProfile, quiz: Quiz,
  'test-result': TestResult, shift: Shift, 'shift-result': ShiftResult,
}

createRoot(document.getElementById('root')).render(<App />)
