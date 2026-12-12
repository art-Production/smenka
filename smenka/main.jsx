import '@fontsource-variable/unbounded'
import '@fontsource-variable/golos-text'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { categories, catalogOrder, examOptions, feedback, items, profiles, shiftDebrief, shifts } from './content.js'
import { analystShifts } from './analyst-shifts.js'
import { businessFrame } from './business-analyst.js'
import { businessAnalysisInterest, interestQuestions as questions, matchInterests, quizQuestion, scoreInterests } from './career.js'
import { ProjectDocs } from './project-docs.jsx'
import { novelBackgrounds, sceneContext, sceneEvidence, stories } from './novel.js'
import { disciplines } from './disciplines.js'
import { businessLearning } from './shift-learning.js'
import { Faculty, useEdits } from './faculty.jsx'
import { PartnerCabinet } from './partner-cabinet.jsx'
import { Icon } from './icons.jsx'

const Demo = createContext(null)
const useDemo = () => useContext(Demo)
const key = 'smenka-demo-v1'
const tabs = { home: 'Главная', feed: 'Лента', profile: 'Профиль' }
const covers = { biu: 'software', beg: 'plant', businessAnalyst: 'software', systemsAnalyst: 'software', projectManager: 'construction', gpnDigital: 'plant' }
const marks = { gpnDigital: 'gpn-digital.svg', ugntu: 'usptu.jpg', sibur: 'sibur.webp', bashneft: 'bashneft.webp', gazprom: 'gazprom.webp' }
const shiftCatalog = { ...analystShifts, engineer: { title: 'Смена инженера-технолога НПЗ', scenes: shifts } }
const programsFor = careers => catalogOrder.filter(id => items[id].kind === 'specialty' &&
  careers.some(career => items[id].careerReasons?.[career] || items[id].careers?.includes(career)))
const date = () => new Date().toISOString()
const interestLabels = ['Совсем неинтересно', 'Неинтересно', 'Скорее неинтересно', 'Нейтрально', 'Скорее интересно', 'Интересно', 'Очень интересно']
const characters = {
  businessAnalyst: 'novel-business.png', systemsAnalyst: 'novel-systems.png',
  projectManager: 'novel-projects.png', engineer: 'engineer.webp',
}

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
  const [history, setHistory] = useState(() => {
    const id = new URLSearchParams(location.search).get('card')
    return Object.hasOwn(items, id) ? [{ page: 'feed' }, { page: 'detail', id }] : [{ page: 'login' }]
  })
  const [saved, setSaved] = useState(load)
  const [saveError, setSaveError] = useState(false)
  const [answers, setAnswers] = useState([])
  const [historyKind, setHistoryKind] = useState('tests')
  const [edits, setEdits] = useEdits()
  const route = history.at(-1)
  const { page } = route
  const gated = ['login', 'confirm'].includes(page)
  const immersive = page === 'shift'
  const activePage = page === 'category' ? 'feed' : history.findLast(entry => Object.hasOwn(tabs, entry.page))?.page || 'feed'
  const activeTab = Object.keys(tabs).indexOf(activePage)
  const [tileView, setTileView] = useState(true)
  const main = useRef(null)
  const touch = useRef(null)
  const refreshTimer = useRef(null)
  const [refresh, setRefresh] = useState(false)

  function go(page, data = {}, mode) {
    const next = { page, ...data }
    const scroll = window.scrollY
    setHistory(current => {
      if (page in tabs) return [next]
      const previous = current.at(-1)
      const trail = mode === 'replace' ? current.slice(0, -1) : [...current.slice(0, -1), { ...previous, scroll }]
      return [...trail, next]
    })
  }

  function setRoute(patch) {
    setHistory(current => [...current.slice(0, -1), { ...current.at(-1), ...patch }])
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
    window.scrollTo(0, route.scroll || 0)
    main.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [page, route.id, route.index, route.kind, route.scroll])
  useEffect(() => () => clearTimeout(refreshTimer.current), [])

  function start(flow, profession) {
    setAnswers([])
    go(flow, { index: 0, profession })
  }

  function answer(value) {
    const next = answers.slice()
    next[route.index] = value
    if (page === 'quiz' && quizQuestion(route.index + 1, answers)?.title !== quizQuestion(route.index + 1, next)?.title) {
      delete next[route.index + 1]
    }
    setAnswers(next)
  }

  function advance(selected = answers[route.index]) {
    const isQuiz = page === 'quiz'
    const scenes = isQuiz ? questions : shiftCatalog[route.profession].scenes
    const result = [...answers]
    if (selected === undefined) return
    result[route.index] = selected
    setAnswers(result)
    const hasNext = page === 'shift' && route.profession === 'businessAnalyst'
      ? businessFrame(route.index, result).hasNext
      : route.index < scenes.length - 1
    if (hasNext) {
      go(page, { index: route.index + 1, profession: route.profession })
      return
    }

    const record = { date: date() }
    if (isQuiz) {
      record.interests = scoreInterests(result)
      record.interestMaximum = 30
      record.businessAnalysis = businessAnalysisInterest(result)
    } else {
      record.profession = route.profession
      record.score = scenes.filter((scene, index) => scene.best === result[index]).length
      record.answers = result
    }
    const kind = isQuiz ? 'tests' : 'shifts'
    update({ [kind]: [record, ...saved[kind]] })
    setHistory(current => [...current.filter(entry => entry.page !== page), {
      page: isQuiz ? 'test-result' : 'shift-result', index: 0,
    }])
  }

  const value = { route, setRoute, go, back, saved, update, start, answers, answer, advance, historyKind, setHistoryKind, edits, tileView, setTileView }
  const search = new URLSearchParams(location.search)
  if (search.has('employer')) return <PartnerCabinet role="employer" />
  if (search.has('university')) return <PartnerCabinet role="university" />
  if (search.has('faculty')) return <Faculty edits={edits} save={setEdits} />
  if (new URLSearchParams(location.search).has('docs')) return <ProjectDocs />

  const View = views[page]
  return <Demo.Provider value={value}>
    <div className={'phone' + (gated ? ' auth-mode' : '') + (immersive ? ' immersive' : '')}
      onTouchStart={event => {
        touch.current = !gated && !immersive && !window.scrollY && event.touches.length === 1 && !event.target.closest('input')
          ? { y: event.touches[0].clientY, x: event.touches[0].clientX } : null
      }}
      onTouchMove={event => {
        const start = touch.current
        if (!start || event.touches.length !== 1) return
        const point = event.touches[0]
        setRefresh(!window.scrollY && point.clientY - start.y > 44 && Math.abs(point.clientX - start.x) < 45)
      }}
      onTouchCancel={() => {
        touch.current = null
        setRefresh(false)
      }}
      onTouchEnd={event => {
        const start = touch.current
        touch.current = null
        if (!start || !event.changedTouches.length || window.scrollY) {
          setRefresh(false)
          return
        }
        const end = event.changedTouches[0]
        if (end.clientY - start.y > 44 && Math.abs(end.clientX - start.x) < 45) {
          setRefresh(true)
          clearTimeout(refreshTimer.current)
          refreshTimer.current = setTimeout(() => setRefresh(false), 700)
        } else setRefresh(false)
      }}>
      {refresh && <div className="pull-mark" role="status" aria-label="Обновление"><img src="mark.svg" alt="" /></div>}
      <main id="screen" ref={main}>
        <View key={page + '-' + (route.id ?? route.kind ?? route.index ?? '')} />
        {saveError && <p className="small muted" role="status">Браузер заблокировал сохранение. Данные доступны до перезагрузки.</p>}
      </main>
      {!gated && !immersive && <nav aria-label="Разделы" className={activeTab >= 0 ? 'has-selection' : ''}
        style={{ '--tab-x': 11 + (activeTab + 0.5) * 83 / 3 + '%' }}>
        <div className="tab-background" aria-hidden="true"><i className="nav-fill left" /><svg className="notch" viewBox="0 0 90 60" preserveAspectRatio="none"><path d="M0 0C22 0 20 40 45 40S68 0 90 0V60H0Z" /></svg><i className="nav-fill right" /></div>
        {Object.entries(tabs).map(([id, label]) => <button key={id} onClick={() => go(id)} aria-label={label} aria-current={activePage === id ? 'page' : undefined}><span><Icon name={id} /></span></button>)}
      </nav>}
    </div>
  </Demo.Provider>
}

function Title({ children, back = false }) {
  return <div className="titlebar">{back && <Back />}<h1 tabIndex={-1}>{children}</h1></div>
}

function Back() {
  const { back } = useDemo()
  return <button className="round back" onClick={back} aria-label="Назад"><Icon name="back" /></button>
}

function Section({ title, children }) {
  return <section className="section"><h2>{title}</h2>{children}</section>
}

function Auth() {
  const { route, go } = useDemo()
  const confirm = route.page === 'confirm'
  const [error, setError] = useState('')
  const [field, setField] = useState(null)
  const keys = ['123', '456', '789', '0⌫']
  const showKeys = field && matchMedia('(hover: hover) and (pointer: fine)').matches
  if (!confirm) return <div className="auth-shell"><div className="auth-form intro">
      <img className="auth-logo" src="logo.svg" alt="Сменка" />
    <h1 className="visually-hidden" tabIndex={-1}>Сменка</h1>
    <p>Попробуй себя в деле и узнай, где этому учат.</p>
    <button className="btn auth-submit" onClick={() => go('home')}>Войти в демо <Icon name="arrow" /></button>
    <a className="pill entry-link" href="?docs">Документация проекта</a>
    <button className="link-button" onClick={() => go('confirm', {}, 'replace')}>Попробовать вход по коду</button>
    <a className="faculty-link" href="?university">Кабинет вуза</a>
    <a className="faculty-link" href="?employer">Кабинет работодателя</a>
  </div></div>
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (form.get('code') === '123456') {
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
      <div className="auth-copy"><h1 tabIndex={-1}>Вход по коду</h1><p>Введи демонстрационный код <strong>123456</strong>.</p></div>
      <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" placeholder="Введите код" aria-label="Код подтверждения" required />
      {error && <p className="small muted" role="status">{error}</p>}

      <button className="btn auth-submit">Продолжить <Icon name="arrow" /></button>
      <button type="button" className="link-button" onClick={() => go('login', {}, 'replace')}>К способам входа</button>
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
    if (route.page === 'home') go('feed', { query })
    else go(route.kind ? 'category' : 'feed', { kind: route.kind, area: route.area, query }, 'replace')
  }}>
    <input type="search" name="query" defaultValue={initial} aria-label="Поиск по каталогу" placeholder="Найти в каталоге" />
    <button className="round" aria-label="Найти"><Icon name="search" /></button>
  </form>
}

function QuizCallout() {
  const { start } = useDemo()
  return <section className="quiz-callout"><div><h2>Какие задачи тебе ближе?</h2><p>Узнай, в каких профессиях пригодится то, что тебе нравится делать.</p></div>
    <button className="pill" onClick={() => start('quiz')}>Пройти тест <Icon name="arrow" /></button></section>
}

function Home() {
  const { go, edits } = useDemo()
  const carousel = useRef(null)
  const [active, setActive] = useState(1)
  const featured = ['businessAnalyst', 'systemsAnalyst', 'projectManager', 'engineer', 'software']
  function center(index, instant = false) {
    const track = carousel.current
    const card = track.children[index]
    track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2,
      behavior: instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  useLayoutEffect(() => { center(1, true) }, [])
  function onScroll() {
    const track = carousel.current
    const middle = track.scrollLeft + track.clientWidth / 2
    const distances = [...track.children].map(card => Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle))
    setActive(distances.indexOf(Math.min(...distances)))
  }
  return <div className="home-screen"><h1 className="home-title" tabIndex={-1}>Кем ты станешь после вуза?</h1>
    <p className="home-lead">Попробуй задачи из рабочего дня и узнай, где этому учат.</p>
    <Search />
    <QuizCallout />
    <section className="section home-professions">
      <h2>Пять профессий для старта</h2>
      <div className="career-carousel" ref={carousel} onScroll={onScroll}>
        {featured.map((id, index) => {
          const item = { ...items[id], ...edits[id] }
          return <article className={'career-slide' + (active === index ? ' current' : '')} key={id}
            style={{ '--image': "url('" + (item.image || covers[id]) + ".webp')" }}>
            <h3>{item.title}</h3><p>{item.short}</p>
            <button className="round" onClick={() => go('detail', { id })} aria-label={'Открыть: ' + item.title}><Icon name="arrow" /></button>
          </article>
        })}
      </div>
      <div className="carousel-dots" aria-label="Профессии в карусели">{featured.map((id, index) =>
        <button key={id} onClick={() => center(index)} aria-label={items[id].title} aria-current={index === active || undefined} />
      )}</div>
    </section>
  </div>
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

function Cards({ ids, tiles = false, descriptions = {}, showKind = false }) {
  const { go, edits } = useDemo()
  return <div className={tiles ? 'grid' : 'rows'}>{ids.map(id => {
    const item = { ...items[id], ...edits[id] }
    const meta = showKind ? categories[item.kind].singular : ''
    const cover = item.image || covers[id]
    const title = <h3><button className="card-link" aria-label={'Открыть: ' + item.title} onClick={() => go('detail', { id })}>{item.title}</button></h3>
    return tiles ?
      <article key={id} className="tile" style={{ '--image': "url('" + cover + ".webp')" }}>
        <div className="tile-top">{meta && <span className="tile-tag">{meta}</span>}<Favorite id={id} /></div>
        <div className="tile-bottom">{title}<p>{descriptions[id] || item.short}</p></div>
      </article> :
      <article key={id} className="row">
        <img className={marks[id] ? 'brand-mark' : ''} src={marks[id] || cover + '.webp'} alt="" />
        <div className="row-title">{title}
          {meta && <p>{meta}</p>}
        </div><Favorite id={id} />
        {descriptions[id] && <p className="relation-reason">{descriptions[id]}</p>}
      </article>
  })}</div>
}

function Links({ title, ids, tiles, descriptions }) {
  return ids?.length ? <Section title={title}><Cards ids={ids} tiles={tiles} descriptions={descriptions} /></Section> : null
}

function Catalog() {
  const { route, setRoute, go, edits, tileView, setTileView } = useDemo()
  const [filters, setFilters] = useState(false)
  const area = route.area || ''
  const query = route.query?.trim().toLocaleLowerCase('ru')
  const ids = catalogOrder.filter(id => {
    const item = { ...items[id], ...edits[id] }
    return (!route.kind || item.kind === route.kind) && (!area || item.area === area) &&
      (!query || [item.title, item.short, item.code, item.direction, item.area, categories[item.kind].singular].some(value => value?.toLocaleLowerCase('ru').includes(query)))
  })
  return <>
    <div className="catalog-toolbar">
      <Search key={route.query ?? ''} initial={route.query} />
      <button className="round filter" onClick={() => setFilters(!filters)} aria-expanded={filters} aria-label="Фильтры"><Icon name="filter" /></button>
      <button className="round" onClick={() => setTileView(!tileView)} aria-label={tileView ? 'Показать списком' : 'Показать плиткой'}><Icon name={tileView ? 'list' : 'grid'} /></button>
    </div>
    <div className="chips" aria-label="Категории">
      <button className={'chip' + (!route.kind ? ' selected' : '')} onClick={() => go('feed', { query: route.query, area })}>Все</button>
      {Object.entries(categories).map(([id, category]) => <button key={id} className={'chip' + (route.kind === id ? ' selected' : '')} aria-pressed={route.kind === id}
        onClick={() => id !== route.kind && go('category', { kind: id, query: route.query, area }, route.kind ? 'replace' : undefined)}>{category.singular}</button>)}
    </div>
    {filters && <section className="filter-panel"><h2>Фильтры</h2><label>Направление<select value={area} onChange={event => setRoute({ area: event.target.value })}><option value="">Все направления</option>
      {['Нефтегаз', 'ИТ', 'Инженерия', 'Менеджмент', 'Образование'].map(value => <option key={value}>{value}</option>)}</select></label>
      {route.kind && <div className="filter-favorite"><Favorite id={route.kind} category />Избранное</div>}
      <button className="btn" onClick={() => setFilters(false)}>Готово</button></section>}
    {(query || area) && <button className="link-button" onClick={() => setRoute({ query: '', area: '' })}>Сбросить фильтры{area ? ' · ' + area : ''}</button>}
    {ids.length ? <Cards ids={ids} tiles={tileView} showKind={!route.kind} /> : <p className="empty">По этим условиям ничего не найдено.</p>}
  </>
}

function Disclosure({ label, persistentLabel = false, children }) {
  return <details className="disclosure"><summary>
    {persistentLabel ? <span>{label}</span> : <><span className="closed-label">{label}</span><span className="open-label">Скрыть</span></>}
    <Icon name="down" />
  </summary><div className="disclosure-body">{children}</div></details>
}

function SalaryCard({ value, note, role }) {
  return <article className={'salary' + (role ? '' : ' salary-compact')}>
    <Icon name="money" />
    <div>{role && <h3>{role}</h3>}<strong>{value}</strong>{note && <small>{note}</small>}</div>
  </article>
}

function UniversityPrograms({ faculties, overview }) {
  const [selected, setSelected] = useState('')
  const faculty = faculties.find(entry => entry.short === selected)
  return <section className="section university-programs">
    <h2>Факультеты и программы</h2>
    <div className="chips" aria-label="Факультеты">
      <button className={'chip' + (!selected ? ' selected' : '')} aria-pressed={!selected} onClick={() => setSelected('')}>Все</button>
      {faculties.map(faculty => <button key={faculty.short} className={'chip' + (selected === faculty.short ? ' selected' : '')}
        aria-pressed={selected === faculty.short} onClick={() => setSelected(faculty.short)}>{faculty.short}</button>)}
    </div>
    <Disclosure key={selected} label={faculty ? 'О факультете' : 'Об университете'}>
      <p>{faculty?.overview || overview}</p>
      {!faculty && <p><a href="https://rusoil.net/">Официальный сайт УГНТУ</a></p>}
    </Disclosure>
    <div className="faculty-groups">{faculty ? <Cards ids={faculty.programs} /> : faculties.map(entry =>
      <details className="faculty-program" key={entry.short}><summary>{entry.title}<Icon name="down" /></summary>
        <Cards ids={entry.programs} /></details>
    )}</div>
  </section>
}

function Detail() {
  const { route, start, edits } = useDemo()
  const item = { ...items[route.id], ...edits[route.id] }
  const programReasons = item.kind === 'profession' ? Object.fromEntries(
    Object.entries(items).filter(([, program]) => program.careerReasons?.[route.id])
      .map(([id, program]) => [id, program.careerReasons[route.id]])
  ) : {}
  const specialties = [...Object.keys(programReasons), ...(item.specialties || [])]
  const careers = item.careerReasons ? Object.keys(item.careerReasons) : item.careers || []
  const employers = item.kind === 'specialty' ? [...new Set([...(item.employers || []), ...careers.flatMap(id => items[id].employers || [])])] : item.employers
  const salaries = item.kind === 'company'
    ? Object.entries(item.salaries || {})
    : item.kind === 'specialty'
      ? careers.filter(id => items[id].salary).map(id => [id, [items[id].salary]])
      : []
  const shift = shiftCatalog[route.id]
  const website = item.sources?.[0]?.[1]
  return <div className="detail-screen">
    <div className="detail-heading">
      <div className="detail-heading-label"><Back /><span>{categories[item.kind].singular}</span></div>
      <Title>{item.title}</Title>
    </div>
    <p className="muted detail-description">{item.short}</p>
    {shift && <section className="shift-invite">
      <p>{shift.caseName || 'Шесть рабочих ситуаций за одну смену.'}</p>
      <button className="btn" onClick={() => start('shift', route.id)}>Пройти смену <Icon name="arrow" /></button>
    </section>}
    {item.kind === 'specialty' && <p className="program-meta">
      {item.degree ? [item.degree, item.code, item.direction].join(' · ') : 'СПО · ' + item.code + ' · ЕГЭ не требуется'}
    </p>}
    {item.faculty && <a className="faculty-badge" href={website}><Icon name="cap" /><div><span>Факультет УГНТУ</span><strong>{item.faculty}</strong></div><Icon name="arrow" /></a>}
    {item.admissions && <Section title="Вступительные испытания"><p>{item.admissions}</p>
      <div className="admission-score"><strong>{item.passing}</strong><span>Проходной балл на очный бюджет<br />Общий конкурс, 2026</span></div>
      <p className="small muted">Сверь перечень на странице программы для своего года поступления.</p></Section>}
    {item.faculties && <UniversityPrograms faculties={item.faculties} overview={item.overview} />}
    {item.kind === 'company' && <Links title="Профессии в компании" ids={item.careers} tiles />}
    {item.kind === 'company' ? <Section title="О компании"><p>{item.overview}</p>{item.highlights?.map(text => <p key={text}>{text}</p>)}</Section> :
      !item.faculties && <Disclosure label="Читать обзор"><p>{item.overview}</p></Disclosure>}
    {item.subjects && <div className="section subjects"><Disclosure label="Дисциплины" persistentLabel><ol>{(disciplines[route.id] || item.subjects.map(subject => [subject])).map(([subject, purpose]) => <li key={subject}><strong>{subject}</strong>{purpose && <p>{purpose}</p>}</li>)}</ol></Disclosure></div>}
    {item.kind !== 'company' && <Links title="Связанные профессии"
      ids={careers} descriptions={item.careerReasons} />}
    {item.kind !== 'university' && <Links title="Где учиться по этому направлению" ids={specialties} descriptions={programReasons} />}
    {item.salary && item.kind === 'profession' && <Section title="Зарплата по рынку">
      <SalaryCard value={item.salary} />
    </Section>}
    {salaries.length > 0 && <Section title={item.kind === 'company' ? 'Зарплаты в компании' : 'Зарплаты по связанным профессиям'}><div className="salary-list">
      {salaries.map(([id, [value]]) => <SalaryCard key={id} role={items[id].title} value={value} />)}
    </div></Section>}
    <Links title="Где работать?" ids={employers} /><Links title={item.kind === 'company' ? 'Вуз-партнёр' : 'Где учиться?'} ids={item.universities} />
    {item.partners && <Section title="Сотрудничество">
      <div className="partnership-text">{item.highlights?.map(text => <p key={text}>{text}</p>)}</div><Cards ids={item.partners} />
    </Section>}
    {website && item.kind === 'company' && <Section title="Полезные ссылки"><a className="pill entry-link" href={website}>{item.sources[0][0]} <Icon name="arrow" /></a></Section>}
  </div>
}

function Profile() {
  const { saved, go, start, historyKind, setHistoryKind } = useDemo()
  const { name, grade, city, exam, subjects } = saved.profile
  const tests = historyKind === 'tests'
  const records = saved[historyKind]
  return <><Title>Профиль</Title><div className="profile-heading"><h2>{name || 'Заполни свой профиль'}</h2>
    {(grade || city) && <p className="muted">{[grade && grade + ' класс', city].filter(Boolean).join(' · ')}</p>}
    {exam && <p className="small muted">{[exam, ...(subjects || [])].join(' · ')}</p>}</div>
    <div className="profile-actions">
      <button className="pill" onClick={() => go('edit-profile')}>Редактировать данные</button>
      <button className="pill" onClick={() => go('favorites')}>♡ Избранное</button>
    </div>
    <Section title="История прохождения">
      <div className="switch" aria-label="Тип истории">
        <button aria-pressed={tests} onClick={() => setHistoryKind('tests')}>Тесты</button>
        <button aria-pressed={!tests} onClick={() => setHistoryKind('shifts')}>Смены</button>
      </div>
      <div className="history">{records.length ? records.map((record, index) =>
        <button key={record.id ?? index} className="history-row" onClick={() => go(tests ? 'test-result' : 'shift-result', { index })}>
          <Icon name={tests ? 'feed' : 'case'} /><span><strong>{tests ? 'Тест на профориентацию' : shiftCatalog[record.profession || 'engineer'].title}</strong>
            <small>{record.date ? new Date(record.date).toLocaleDateString('ru-RU', { dateStyle: 'long' }) : 'Результат из предыдущей версии'}</small></span><Icon name="arrow" />
        </button>) : <p className="empty">{tests ? 'Здесь появятся пройденные тесты.' : 'Здесь появятся пройденные смены.'}</p>}</div>
      {tests && <button className="pill full" onClick={() => start('quiz')}>{records.length ? 'Пройти тест ещё раз' : 'Пройти тест'}</button>}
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
    {!saved.favorites.length && !saved.favoriteCategories.length && <div className="empty">
      <p>Нажми на сердечко в каталоге, чтобы сохранить карточку.</p>
      <button className="btn" onClick={() => go('feed')}>Открыть каталог</button>
    </div>}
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
      <p className="muted small">Имя и фамилия отображаются в профиле. Класс, город и экзамены можно добавить по желанию.</p>
      {Object.entries({ last: 'Фамилия (обязательно)', first: 'Имя (обязательно)', middle: 'Отчество' }).map(([field, label]) =>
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
  const question = quizQuestion(index, answers)
  const value = answers[index]
  return <><Title back>Профориентация</Title>
    <p className="progress-label">Вопрос {index + 1} из {questions.length}</p>
    <section className="card"><h2 id="question">{question.title}</h2>
      <p className="muted small">Насколько тебе было бы интересно этим заниматься?</p>
      <fieldset className="interest-picker">
        <legend className="visually-hidden">Степень интереса</legend>
        <div className="interest-points">
          {[...interestLabels].reverse().map((label, index) => {
            const score = interestLabels.length - index
            return <label key={label} style={{ '--point': Math.abs(index - 3) }}>
              <input type="radio" name="interest" aria-label={label} checked={value === score} onChange={() => answer(score)} />
              <span aria-hidden="true" />
            </label>
          })}
        </div>
        <div className="interest-ends" aria-hidden="true"><span>Очень интересно</span><span>Совсем неинтересно</span></div>
        <p className="interest-value" aria-live="polite">{value === undefined ? 'Выбери один вариант' : interestLabels[value - 1]}</p>
      </fieldset>
      <button className="btn full purple" disabled={value === undefined} onClick={() => advance()}>
        {index === questions.length - 1 ? 'Посмотреть результат' : 'Далее'} →
      </button>
    </section>
  </>
}

function TestResult() {
  const { saved, route, go } = useDemo()
  const record = saved.tests[route.index]
  const result = profiles[record?.profile] || profiles[0]
  const interests = record?.interests ? matchInterests(record.interests, record.businessAnalysis) : null
  const careers = interests?.careers || result.careers
  const programs = [...new Set([...programsFor(careers), ...(interests ? [] : result.specialties)])]
  return <><Title back>Результат теста</Title><section className="card">
    {interests ? <><h2>{interests.tied ? 'Тебе интересны разные задачи' : interests.ranked[0].headline}</h2>
      <p>{interests.tied ? 'Ты оценил разные виды задач примерно одинаково. Начни с профессии, рабочий день которой тебе любопытнее всего.' : interests.ranked[0].interpretation}</p></> : <><h2>{result.title}</h2><p>{result.detail}</p></>}
    {record?.reason && <p>Один из ответов, повлиявших на подбор: «{record.reason}».</p>}
    </section>
    {interests && <Disclosure label="Развернуть итоги теста">
      <dl className="interest-scores">{interests.ranked.map(({ title, score }) => <div key={title}><dt>{title}</dt><dd>{score} из {record.interestMaximum || 20}</dd></div>)}</dl>
    </Disclosure>}
    <Section title="Подходящие профессии"><div className="rows recommended-shifts">
      {careers.map((id, index) => <article className="row" key={id}>
        <img src={(items[id].image || covers[id]) + '.webp'} alt="" />
        <div className="row-title"><h3>{items[id].title}</h3>
          {index === 0 && !interests?.tied && <span className="matching-tag">Лучшее совпадение</span>}</div>
        <button className="round" onClick={() => go('detail', { id })} aria-label={'Открыть: ' + items[id].title}><Icon name="arrow" /></button>
      </article>)}
    </div></Section>
    <Links title={programs.length ? 'Подходящие специальности' : 'Другие программы для знакомства'} ids={programs.length ? programs : ['biu', 'beg']} /></>
}

function Shift() {
  const { route: { index, profession }, answers, answer, advance } = useDemo()
  const shift = shiftCatalog[profession]
  const shifts = shift.scenes
  const dialogue = useRef(null)
  const scene = shifts[index]
  const ink = profession === 'businessAnalyst' ? businessFrame(index, answers) : null
  const [speaker, place, opening, outcomes] = ink ? [scene.speaker, scene.place, ink.opening] : stories[profession][index]
  const choices = ink ? ink.choices : scene.choices
  const previousOutcome = ink ? ink.previousOutcome : stories[profession][index - 1]?.[3][answers[index - 1]]
  const outcome = ink ? ink.outcome : outcomes[answers[index]]
  const last = ink ? ink.hasNext === false : index === shifts.length - 1
  const [stage, setStage] = useState('arrival')
  useEffect(() => { dialogue.current?.focus({ preventScroll: stage === 'arrival' }) }, [stage])
  const [contextTitle, contextText] = sceneContext[profession][index]
  const cast = Object.values(characters).filter(image => image !== 'engineer.webp' && image !== characters[profession])
  const character = index === 0 ? characters[profession] : cast[(index - 1) % cast.length]
  return <section aria-label={shift.title} className="scene novel-scene" style={{ '--novel-image': 'url(' + novelBackgrounds[profession][index] + '.webp)' }}>
    <div className="scene-frame">
      <div className="novel-location"><span>{scene.time} · {place}</span><span>{index + 1}/{shifts.length}</span></div>
      <img className={'novel-character' + (character === 'engineer.webp' ? ' original-character' : '')} src={character} alt="" />
      <details className="novel-context">
        <summary><Icon name="search" />{contextTitle}</summary>
        <p>{contextText}</p>
        <ul>{sceneEvidence[profession][index].map(line => <li key={line}>{line}</li>)}</ul>
        {index > 0 && <p className="previous-outcome">{previousOutcome}</p>}
      </details>
      <div className="novel-panel">
        <div className="novel-dialogue" tabIndex={-1} ref={dialogue}>
          <strong>{stage === 'dialogue' ? speaker : stage === 'response' ? 'Что произошло' : scene.title}</strong>
          <p>{stage === 'arrival' ? opening : stage === 'dialogue' ? ink?.dialogue ?? scene.story : outcome}</p>
        </div>
        {stage === 'arrival' && <button className="btn full" onClick={() => setStage('dialogue')}>Продолжить <Icon name="arrow" /></button>}
        {stage === 'dialogue' && <div className="shift-options">{choices.map((choice, value) =>
          <button key={choice} onClick={() => { answer(value); setStage('response') }}><span aria-hidden="true">{value + 1}</span>{choice}</button>
        )}</div>}
        {stage === 'response' && <button className="btn full" onClick={() => advance()}>{last ? 'Завершить смену' : 'Следующая сцена'} <Icon name="arrow" /></button>}
      </div>
    </div>
  </section>
}

function ShiftResult() {
  const { saved, route, update } = useDemo()
  const [status, setStatus] = useState('')
  const [copy, setCopy] = useState('')
  const [learningLinks, setLearningLinks] = useState([])
  const record = saved.shifts[route.index]
  const profession = record.profession || 'engineer'
  const shift = shiftCatalog[profession]
  const shifts = shift.scenes
  const score = Number.isInteger(record.score) ? record.score : null
  const programs = programsFor([profession])
  const learning = profession === 'businessAnalyst' && record.answers ? businessLearning(record.answers, learningLinks) : {}
  const sceneChoices = shifts.map((scene, index) => profession === 'businessAnalyst' && record.answers
    ? businessFrame(index, record.answers).choices
    : scene.choices)
  const responses = record.feedback?.map((values, index) => values.map(value => feedback[index].items[value]).filter(Boolean).join(', '))
  const labels = ['Понравилось', 'Не понравилось']

  useEffect(() => {
    if (profession !== 'businessAnalyst') return
    const controller = new AbortController()
    fetch(new URL('api/learning/business-analyst', location.href), { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (Array.isArray(data?.links)) setLearningLinks(data.links) })
      .catch(() => {})
    return () => controller.abort()
  }, [profession])

  async function share() {
    const text = ['Мой результат в «Сменке». ' + shift.title + '.',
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

  return <><Title back>Смена пройдена</Title>
    <p className="result-role">{items[profession].title}</p>
    {score !== null && <details className="score-review">
      <summary className="score"><strong>{score} из {shifts.length}</strong><span>Разбор ответов</span><Icon name="down" /></summary>
      {shifts.map((scene, index) => record.answers && <article className={'decision ' + (record.answers[index] === scene.best ? 'correct' : 'incorrect')} key={scene.title}><h3>{scene.title}</h3>
        <p className="decision-status"><strong>{record.answers[index] === scene.best ? 'Верное решение' : 'Стоило поступить иначе'}</strong></p>
        <p>Твой ответ: {sceneChoices[index][record.answers[index]]}.</p>
        {record.answers[index] !== scene.best && <p>Рекомендуемое действие: {sceneChoices[index][scene.best]}.</p>}
        <p>{scene.explanation || shiftDebrief[index]}</p>
      </article>)}
    </details>}
    <Links title="Где учиться дальше" ids={programs} descriptions={Object.fromEntries(
      programs.map(id => [id, learning[id] || items[id].careerReasons?.[profession] || items[id].short])
    )} />
    {responses ? <Section title="Твоя обратная связь"><div className="card summary">
      {responses.some(Boolean) ? responses.map((value, index) => value && <div key={labels[index]}><h3>{labels[index]}</h3><p>{value}</p></div>) : <p>Ответы не выбраны.</p>}
    </div></Section> : <details className="disclosure"><summary>Оставить отзыв о смене</summary><form className="card" onSubmit={event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      const values = feedback.map((_, index) => form.getAll('feedback-' + index).map(Number))
      update({ shifts: saved.shifts.map((shift, index) => index === route.index ? { ...shift, feedback: values } : shift) })
    }}>
      {feedback.map((group, index) => <fieldset key={group.title}><legend>{group.title}</legend><div className="options">{group.items.map((item, value) =>
        <label key={item} className="choice"><input type="checkbox" name={'feedback-' + index} value={value} /><span>{item}</span></label>)}</div></fieldset>)}
      <button className="btn">Сохранить</button>
    </form></details>}
    <button className="btn full purple" onClick={share}>Поделиться результатом →</button>
    <p className="share-status small muted" role="status">{status}</p>
    {copy && <textarea readOnly value={copy} rows={5} aria-label="Текст результата для отправки" onFocus={event => event.target.select()} />}
  </>
}

const views = {
  login: Auth, confirm: Auth, home: Home, feed: Catalog, category: Catalog, detail: Detail,
  profile: Profile, favorites: Favorites, 'edit-profile': EditProfile, quiz: Quiz,
  'test-result': TestResult, shift: Shift, 'shift-result': ShiftResult,
}

createRoot(document.getElementById('root')).render(<App />)
