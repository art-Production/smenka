const screen = document.querySelector('#screen')
const phone = document.querySelector('.phone')
const tabs = document.querySelector('#tabs')
const masthead = document.querySelector('#masthead')
const storageKey = 'smenka-demo-v1'
const rootTabs = ['home', 'feed', 'profile']
const authPages = ['splash', 'login', 'confirm']
const demoCode = '123456'
const iconPaths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7"/>',
  feed: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  heart: '<path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  filter: '<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  case: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v2h4v-2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  building: '<path d="M3 21h18M6 21V8h5V3h7v18M9 12v1m0 3v1m5-10v1m0 3v1m0 3v1"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5m4-2v7"/>',
  edit: '<path d="m4 20 4-.8L20 7l-4-4L4 15zm10-15 4 4"/>',
  money: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 10h6v5h-6a2.5 2.5 0 0 1 0-5z"/>'
}

const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || ''}</svg>`
tabs.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon) })

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

let saved = {}
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {} } catch {}
const state = {
  favorites: Array.isArray(saved.favorites) ? saved.favorites.filter(id => id in items) : [],
  tests: saved.tests || (Number.isInteger(saved.quiz) ? [{ profile: saved.quiz }] : []),
  shifts: saved.shifts || (Array.isArray(saved.feedback) ? [{ feedback: saved.feedback }] : []),
  profile: saved.profile || {},
  favoriteCategories: (saved.favoriteCategories || []).filter(kind => kind in categories)
}
let route = { page: 'splash' }
const trail = []
let activeTab = -1
let email = ''
let historyKind = 'tests'
let quizAnswers = []
let shiftAnswers = []
let feedbackDraft = [[], []]
let storageFailed = false

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    storageFailed = false
  } catch {
    storageFailed = true
  }
}

function open(page, data = {}, replace = false) {
  if (rootTabs.includes(page)) trail.length = 0
  else if (!replace) trail.push(route)
  route = { page, ...data }
  render()
}

function back() {
  route = trail.pop() || { page: 'home' }
  render()
}

function action(label, command, style = '', arrow = false) {
  return `<button class="btn ${style}" data-go="${command}">${label}${arrow ? icon('arrow') : ''}</button>`
}

const backButton = () => '<button class="round back" data-go="back" aria-label="Назад">' + icon('back') + '</button>'
const titleBar = (title, { back = false, filters = false } = {}) => `<div class="titlebar">${back ? backButton() : ''}<h1>${title}</h1>${filters ? `<button class="round filter" data-go="filters" aria-label="Фильтры" aria-expanded="${Boolean(route.filters)}">${icon('filter')}</button>` : ''}</div>`
const section = (title, body) => `<section class="section"><h2>${title}</h2>${body}</section>`

function favoriteCategoryButton(kind) {
  const selected = state.favoriteCategories.includes(kind)
  return `<button class="heart ${selected ? 'selected' : ''}" data-favorite-category="${kind}" aria-label="${selected ? 'Убрать категорию из избранного' : 'Добавить категорию в избранное'}: ${categories[kind].title}" aria-pressed="${selected}">${icon('heart')}</button>`
}

function favoriteButton(id) {
  const selected = state.favorites.includes(id)
  return `<button type="button" class="heart ${selected ? 'selected' : ''}" data-favorite="${id}" aria-label="${selected ? 'Убрать из избранного' : 'Добавить в избранное'}: ${items[id].title}" aria-pressed="${selected}">${icon('heart')}</button>`
}

function arrowButton(id) {
  return `<button class="round arrow" data-detail="${id}" aria-label="Открыть: ${items[id].title}">${icon('arrow')}</button>`
}

function tile(id) {
  const item = items[id]
  if (item.kind === 'specialty') return row(id)
  return `<article class="tile" data-kind="${item.kind}" style="--image: url('${item.image}.webp')">
    <div class="tile-top"><span class="tile-tag">${categories[item.kind].singular}</span>${favoriteButton(id)}</div>
    <div class="tile-bottom"><h3>${item.title}</h3><p>${item.short}</p>${arrowButton(id)}</div>
  </article>`
}

function row(id, favorite = true) {
  const item = items[id]
  const hasLogo = item.kind === 'company'
  return `<article class="row">${hasLogo ? `<img src="${item.image}.webp" alt="">` : ''}<div class="row-title"><h3>${item.title}</h3><p>${item.code || categories[item.kind].singular}</p></div>${favorite ? favoriteButton(id) : ''}${arrowButton(id)}</article>`
}

const rows = ids => `<div class="rows">${ids.map(id => row(id)).join('')}</div>`
const grid = ids => `<div class="grid">${ids.map(tile).join('')}</div>`
const links = (title, ids, cards = false) => ids?.length ? section(title, cards ? grid(ids) : rows(ids)) : ''

function quizCallout() {
  return `<section class="hero"><h2>Нет идей, кем хочешь быть?</h2><p>Узнай, какие профессии подходят именно тебе.</p>${action('Пройти тест', 'quiz-start', '', true)}</section>`
}

function searchForm(value = '') {
  return `<form class="search" data-form="search" role="search"><input type="search" name="query" aria-label="Поиск по каталогу" placeholder="Профессия, специальность, компания или вуз" value="${escapeHTML(value)}"><button class="round" aria-label="Найти">${icon('search')}</button></form>`
}

const initialCategory = 1

function home() {
  const entries = Object.entries(categories)
  const cards = Array.from({ length: 3 }, (_, copy) => entries.map(([id, category], i) => {
    const active = copy === 1 && i === initialCategory
    return `<article class="carousel-card${active ? ' is-current' : ''}" ${copy !== 1 ? 'aria-hidden="true"' : ''}>
      ${icon(category.icon)}<h2>${category.title}</h2><p>${category.blurb}</p>
      <button class="round arrow" data-category="${id}" aria-label="Открыть: ${category.title}" ${copy !== 1 ? 'tabindex="-1"' : ''}>${icon('arrow')}</button>
    </article>`
  }).join('')).join('')
  return `<h1>Кем ты станешь<br>после вуза?</h1>
    ${searchForm()}${quizCallout()}
    <section aria-label="Категории каталога">
      <div class="carousel" id="carousel">${cards}</div>
      <div class="carousel-dots" aria-label="Прокрутить категории">${entries.map(([, category], i) => `<button data-carousel="${i}" aria-label="${category.title}" ${i === initialCategory ? 'aria-current="true"' : ''}></button>`).join('')}</div>
    </section>`
}

function setupCarousel(carousel) {
  const cards = [...carousel.children]
  const dots = [...carousel.nextElementSibling.children]
  const count = dots.length
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let active = count + initialCategory
  let settleTimer
  let drag
  let suppressClick = false

  const location = index => cards[index].offsetLeft + cards[index].offsetWidth / 2 - carousel.clientWidth / 2
  const nearest = () => cards.reduce((best, _, i) =>
    Math.abs(location(i) - carousel.scrollLeft) < Math.abs(location(best) - carousel.scrollLeft) ? i : best, 0)
  const center = (index, animate = true) => carousel.scrollTo({
    left: location(index),
    behavior: animate && !motion.matches ? 'smooth' : 'instant'
  })

  function select(index) {
    cards[active].classList.remove('is-current')
    active = index
    cards[active].classList.add('is-current')
    dots.forEach((dot, i) => {
      if (i === active % count) dot.setAttribute('aria-current', 'true')
      else dot.removeAttribute('aria-current')
    })
  }

  function settle() {
    if (!carousel.isConnected || drag) return
    const index = nearest()
    const original = count + index % count
    if (original !== index) center(original, false)
    select(original)
  }

  center(active, false)
  carousel.addEventListener('scroll', () => {
    select(nearest())
    clearTimeout(settleTimer)
    if (!drag) settleTimer = setTimeout(settle, 140)
  }, { passive: true })

  dots.forEach((dot, i) => dot.addEventListener('click', () => {
    const origin = nearest()
    const candidates = [i, i + count, i + 2 * count]
    const destination = candidates.reduce((best, index) => Math.abs(index - origin) < Math.abs(best - origin) ? index : best)
    center(destination)
  }))

  carousel.parentElement.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const destination = count + (active + direction + count) % count
    dots[destination % count].focus({ preventScroll: true })
    dots[destination % count].click()
  })

  carousel.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    suppressClick = false
    drag = { x: event.clientX, left: carousel.scrollLeft, index: nearest() }
    if (!event.target.closest('button')) {
      event.preventDefault()
      carousel.setPointerCapture(event.pointerId)
    }
  })
  carousel.addEventListener('pointermove', event => {
    if (!drag) return
    const delta = event.clientX - drag.x
    if (Math.abs(delta) < 7 && !suppressClick) return
    if (!suppressClick) {
      carousel.setPointerCapture(event.pointerId)
      carousel.classList.add('is-dragging')
      suppressClick = true
    }
    carousel.scrollLeft = drag.left - delta
  })
  function finishDrag(event) {
    if (!drag) return
    if (suppressClick) {
      const delta = event.clientX - drag.x
      const step = Math.abs(delta) > 24 ? -Math.sign(delta) : 0
      const destination = Math.min(cards.length - 1, Math.max(0, drag.index + step))
      carousel.classList.remove('is-dragging')
      center(destination)
      settleTimer = setTimeout(settle, 160)
    }
    drag = undefined
  }
  carousel.addEventListener('pointerup', finishDrag)
  carousel.addEventListener('pointercancel', finishDrag)
  carousel.addEventListener('pointerleave', event => { if (!carousel.hasPointerCapture(event.pointerId)) drag = undefined })
  carousel.addEventListener('click', event => {
    if (suppressClick && event.detail) {
      event.preventDefault()
      event.stopPropagation()
      suppressClick = false
    }
  }, true)
  carousel.addEventListener('focusin', event => {
    const index = cards.indexOf(event.target.closest('.carousel-card'))
    if (index >= count && index < 2 * count && index !== active) center(index, false)
  })
}

function filterMenu() {
  if (!route.filters) return ''
  return `<section class="filter-panel"><h2>Фильтры</h2><label>Направление<select name="area"><option value="">Все направления</option>${['Нефтегаз', 'ИТ', 'Инженерия'].map(area => `<option ${route.area === area ? 'selected' : ''}>${area}</option>`).join('')}</select></label>${route.kind ? `<div class="filter-favorite">${favoriteCategoryButton(route.kind)}<span>Избранное</span></div>` : ''}${action('Готово', 'filters')}</section>`
}

function catalog() {
  const category = categories[route.kind]
  const query = route.query?.trim().toLocaleLowerCase('ru')
  const ids = catalogOrder.filter(id => {
    const item = items[id]
    return (!category || item.kind === route.kind) && (!route.area || item.area === route.area) &&
      (!query || [item.title, item.short, item.code, item.area, categories[item.kind].singular].some(value => value?.toLocaleLowerCase('ru').includes(query)))
  })
  const chips = `<div class="chips" aria-label="Категории"><button class="chip ${!category ? 'selected' : ''}" data-go="feed">Все</button>${Object.entries(categories).map(([id, c]) => `<button class="chip ${id === route.kind ? 'selected' : ''}" data-category="${id}" aria-pressed="${id === route.kind}">${c.singular}</button>`).join('')}</div>`
  return `${titleBar(category?.title || 'Лента', { back: Boolean(category), filters: true })}${chips}${filterMenu()}${route.query !== undefined ? searchForm(route.query) : ''}${ids.length ? (route.kind === 'specialty' ? rows(ids) : grid(ids)) : '<p class="empty">По этим условиям ничего не найдено.</p>'}`
}

function disclosure(label, content, summaryClass = '') {
  return `<details class="disclosure"><summary class="${summaryClass}"><span class="closed-label">${label}</span><span class="open-label">Скрыть</span>${icon('down')}</summary><div class="disclosure-body">${content}</div></details>`
}

function detail() {
  const { id } = route
  const item = items[id]
  const salary = item.salary ? section('Средняя зарплата по Республике Башкортостан', `<div class="salary">${icon('money')}<div><strong>${item.salary}</strong><small>по данным открытых вакансий (2025)</small></div></div>`) : ''
  const exams = item.exams ? section('Какие ЕГЭ могут пригодиться', `<div class="tags">${item.exams.map(exam => `<span>${exam}</span>`).join('')}</div><p class="small muted">Пример для родственных программ бакалавриата. На перечисленные программы СПО ЕГЭ не требуется.</p>`) : ''
  const subjects = item.subjects ? `<section class="section subjects">${disclosure('Смотреть', `<ol>${item.subjects.map(subject => `<li>${subject}</li>`).join('')}</ol>`, 'inline-toggle')}</section>` : ''
  return `${backButton()}<div class="detail-title"><h1>${item.title}</h1></div><p class="muted">${item.short}</p>${disclosure('Читать обзор', `<h2>${item.title}</h2><p>${item.overview}</p>`)}
    ${item.highlights ? section(item.kind === 'university' ? 'Сотрудничество' : 'О компании', `<div class="highlights">${item.highlights.map(text => `<p>${text}</p>`).join('')}</div>`) : ''}
    ${exams}${subjects}${links('Подходящие профессии', item.kind === 'specialty' ? item.careers : null)}
    ${links('Подходящие специальности', item.specialties)}${salary}
    ${links('Кем работать?', item.kind === 'company' ? item.careers : null, true)}
    ${links('Где работать?', item.employers)}${links('Где учиться?', item.universities)}
    ${id === 'engineer' ? action('Пройти смену', 'shift-start', 'full', true) : ''}`
}

function profile() {
  const { name, grade, city, exam, subjects } = state.profile
  const records = state[historyKind]
  const list = records.length ? records.map((record, i) => `<button class="history-row" data-history="${i}">${icon(historyKind === 'tests' ? 'feed' : 'case')}<span><strong>${historyKind === 'tests' ? 'Тест на профориентацию' : 'Смена инженера-технолога НПЗ'}</strong><small>${record.date ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' }).format(new Date(record.date)) : 'Результат из предыдущей версии'}</small></span>${icon('arrow')}</button>`).join('') : `<p class="empty">${historyKind === 'tests' ? 'Здесь появятся пройденные тесты.' : 'Здесь появятся пройденные смены.'}</p>`
  return `<h1>Профиль</h1><div class="profile-heading"><h2>${escapeHTML(name || 'Заполни свой профиль')}</h2>${grade || city ? `<p class="muted">${[grade && grade + ' класс', city].filter(Boolean).map(escapeHTML).join(' · ')}</p>` : ''}${exam ? `<p class="small muted">${escapeHTML([exam, ...(subjects || [])].join(' · '))}</p>` : ''}</div>
    <button class="pill" data-go="edit-profile">Редактировать данные ${icon('edit')}</button>
    <button class="pill full between" data-go="favorites">${icon('heart')} Избранное ${icon('arrow')}</button>
    ${quizCallout()}
    ${section('История прохождения', `<div class="switch" aria-label="Тип истории"><button data-history-kind="tests" aria-pressed="${historyKind === 'tests'}">Тесты</button><button data-history-kind="shifts" aria-pressed="${historyKind === 'shifts'}">Смены</button></div><div class="history">${list}</div>`)}`
}

function favorites() {
  const favorites = state.favorites
  const pinned = state.favoriteCategories
  const categoryRows = pinned.map(kind => `<div class="row"><button class="saved-category" data-category="${kind}">${icon(categories[kind].icon)} ${categories[kind].title} ${icon('arrow')}</button>${favoriteCategoryButton(kind)}</div>`).join('')
  return `${titleBar('Избранное', { back: true })}${pinned.length ? section('Категории', `<div class="rows">${categoryRows}</div>`) : ''}${favorites.length ? Object.entries(categories).filter(([kind]) => favorites.some(id => items[id].kind === kind)).map(([kind, category]) => {
    const ids = favorites.filter(id => items[id].kind === kind)
    return section(category.title, kind === 'specialty' ? rows(ids) : grid(ids))
  }).join('') : pinned.length ? '' : '<p class="empty">Нажми на сердечко в каталоге, чтобы сохранить категорию или карточку.</p>'}${quizCallout()}`
}

function subjectPicker(exam, selected = []) {
  if (!examOptions[exam]) return ''
  return `<fieldset><legend>Предметы</legend><div class="checks">${examOptions[exam].map(subject => `<label class="choice"><input type="checkbox" name="subjects" value="${subject}" ${selected.includes(subject) ? 'checked' : ''}>${subject}</label>`).join('')}</div></fieldset>`
}

function editProfile() {
  const fields = ['last', 'first', 'middle']
  const profile = state.profile
  const grades = ['7', '8', '9', '10', '11']
  return `${titleBar('Редактировать данные', { back: true })}<form class="form stack" data-form="profile">
    ${fields.map((field, i) => `<label>${['Фамилия', 'Имя', 'Отчество'][i]}<input name="${field}" value="${escapeHTML(profile[field])}" maxlength="80" ${i < 2 ? 'required' : ''}></label>`).join('')}
    <label>Класс<select name="grade"><option value="">Выбери класс</option>${grades.map(grade => `<option ${grade === profile.grade ? 'selected' : ''}>${grade}</option>`).join('')}</select></label>
    <label>Город<input name="city" value="${escapeHTML(profile.city)}" maxlength="80"></label>
    <label>Экзамен<select name="exam"><option value="">Выбери экзамен</option>${Object.keys(examOptions).map(exam => `<option ${exam === profile.exam ? 'selected' : ''}>${exam}</option>`).join('')}</select></label>
    <div id="subjects">${subjectPicker(profile.exam, profile.subjects)}</div><button class="btn full">Сохранить</button>
  </form>`
}

function options(items, selected, name = 'answer', multiple = false) {
  return `<div class="options">${items.map((item, i) => `<label class="choice"><input type="${multiple ? 'checkbox' : 'radio'}" name="${name}" value="${i}" ${selected.includes(i) ? 'checked' : ''}><span>${item}</span></label>`).join('')}</div>`
}

function quiz() {
  const i = route.index
  const q = questions[i]
  const value = quizAnswers[i] ?? 3
  return `${titleBar('Профориентация', { back: true })}<section class="card"><h2 id="question">${q.title}</h2>${q.choices ? options(q.choices, [quizAnswers[i]]) :
    `<output id="score" for="interest">${value} из 5</output><input class="scale" type="range" min="1" max="5" value="${value}" id="interest" aria-labelledby="question" aria-describedby="scale-labels"><div class="scale-labels" id="scale-labels"><span>1 — совсем не интересно</span><span>5 — очень интересно</span></div>`}
    <button class="btn full" data-go="quiz-next" ${q.choices && quizAnswers[i] === undefined ? 'disabled' : ''}>${i === questions.length - 1 ? 'Посмотреть результат' : 'Далее'}${icon('arrow')}</button></section>
    <p class="progress-label">Вопрос ${i + 1} из ${questions.length}</p>`
}

function testResult() {
  const result = profiles[route.record.profile] || profiles[0]
  return `${titleBar('Результат теста', { back: true })}<section class="card"><h2>${result.title}</h2><p>${result.detail}</p></section>${links('Подходящие профессии', result.careers, true)}${links('Подходящие специальности', result.specialties)}`
}

function shiftFrame(i) {
  const s = shifts[i]
  const last = i === shifts.length - 1
  return `<div class="scene-top" tabindex="-1" aria-label="${s.time}. Ситуация ${i + 1} из ${shifts.length}"><strong>${s.time}</strong><span>${i + 1}/${shifts.length}</span></div>
    <div class="situation"><div class="bubble"><h2>${s.title}</h2><p>${s.story}</p></div><img src="engineer.webp" alt=""></div>
    <div class="shift-options">${s.choices.map((choice, index) => `<button data-choice="${index}" aria-pressed="${shiftAnswers[i] === index}">${choice}</button>`).join('')}</div>
    ${last ? `<button class="btn full" data-go="shift-finish" ${shiftAnswers[i] === undefined ? 'disabled' : ''}>Завершить смену ${icon('arrow')}</button>` : ''}`
}

function shift() {
  return `${titleBar('Смена инженера-технолога НПЗ', { back: true })}<section class="scene"><div class="scene-frame">${shiftFrame(route.index)}</div></section>`
}

async function selectShiftAnswer(button) {
  const frame = button.closest('.scene-frame')
  if (!frame || frame.hasAttribute('aria-busy')) return

  const current = route
  const i = current.index
  shiftAnswers[i] = Number(button.dataset.choice)
  frame.querySelectorAll('[data-choice]').forEach(option => {
    option.setAttribute('aria-pressed', String(option === button))
  })

  if (i === shifts.length - 1) {
    frame.querySelector('[data-go="shift-finish"]').disabled = false
    return
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  frame.setAttribute('aria-busy', 'true')
  await new Promise(resolve => setTimeout(resolve, reducedMotion ? 180 : 350))
  if (!frame.isConnected || route !== current) return

  let fade
  if (!reducedMotion) {
    fade = frame.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 200, easing: 'ease-in-out', fill: 'forwards'
    })
    await fade.finished
  }

  if (!frame.isConnected || route !== current) return
  trail.push(current)
  route = { page: 'shift', index: i + 1 }
  frame.innerHTML = shiftFrame(route.index)
  fade?.cancel()
  if (!reducedMotion) {
    frame.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 340, easing: 'ease-out'
    })
  }
  frame.removeAttribute('aria-busy')
  frame.querySelector('.scene-top').focus({ preventScroll: true })
}

function feedbackSummary(groups) {
  const result = feedback.map((group, i) => {
    const names = (groups[i] || []).map(index => group.items[index]).filter(Boolean)
    return names.length ? `<h3>${['Понравилось', 'Не понравилось'][i]}</h3><p>${names.join(', ')}</p>` : ''
  }).join('')
  return section('Твоя обратная связь', `<div class="card summary">${result || '<p>Ответы не выбраны.</p>'}</div>`)
}

function shiftResult() {
  const result = route.record
  const score = result.score
  const summary = result.feedback ? feedbackSummary(result.feedback) : `<form data-form="feedback" class="card">
    ${feedback.map((group, i) => `<fieldset><legend>${group.title}</legend>${options(group.items, feedbackDraft[i], 'feedback-' + i, true)}</fieldset>`).join('')}
    <button class="btn">Сохранить</button></form>`
  return `${titleBar('Ты прошёл смену инженера-технолога НПЗ', { back: true })}${Number.isInteger(score) ? `<div class="score"><strong>${score} из ${shifts.length}</strong><p>Твои решения совпали с решениями инженера-технолога НПЗ в этом сценарии.</p></div>` : ''}
    ${summary}${links('Что дальше?', items.engineer.specialties)}
    ${action('Поделиться результатом', 'share', 'full purple', true)}<p class="share-status small muted" id="share-status" role="status"></p>`
}

function auth() {
  const confirm = route.page === 'confirm'
  return `<div class="auth-shell"><form class="auth-form form" data-form="${confirm ? 'confirm' : 'login'}">
    <img class="auth-logo" src="logo.svg" alt="Сменка">
    ${confirm ? `<div class="auth-copy"><h1>Подтвердите почту</h1><p class="muted">Почта для входа: ${escapeHTML(email)}</p></div>
      <input name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="Введите код из email" aria-label="Введите код из email" required>
      <button type="button" class="link-button" data-go="resend-code">Отправить код ещё раз</button>
      <p class="small muted" id="auth-note">Демо-код: ${demoCode}. Его можно ввести сразу.</p>` :
      `<input name="email" type="email" inputmode="email" autocomplete="off" placeholder="Введите email" aria-label="Введите email" value="${escapeHTML(email)}" required>
      <input name="password" type="password" autocomplete="off" placeholder="Введите пароль" aria-label="Введите пароль" required>
      <p class="small muted">Для демо подойдут test@example.com и любой вымышленный пароль.</p>`}
    <button class="btn auth-submit">Продолжить ${icon('arrow')}</button>
    ${confirm ? '<button type="button" class="link-button" data-go="change-email">Изменить email</button>' : ''}
  </form><div class="mock-keys" id="mock-keys" hidden></div></div>`
}

const views = {
  splash: () => '<div class="splash"><img src="mark.svg" alt="Сменка"><p>Один день<br>из профессии</p></div>',
  login: auth,
  confirm: auth,
  home,
  feed: catalog,
  category: catalog,
  detail,
  profile,
  favorites,
  'edit-profile': editProfile,
  quiz,
  'test-result': testResult,
  shift,
  'shift-result': shiftResult
}

function render(focus = true) {
  const gated = authPages.includes(route.page)
  phone.classList.toggle('auth-mode', gated)
  phone.classList.toggle('splash-mode', route.page === 'splash')
  phone.classList.remove('typing')
  masthead.hidden = gated
  tabs.hidden = gated
  const index = rootTabs.indexOf(route.page)
  if (index >= 0) activeTab = index
  tabs.style.setProperty('--tab-x', (11 + (activeTab + .5) * 83 / 3) + '%')
  tabs.classList.toggle('has-selection', index >= 0)
  tabs.querySelectorAll('button').forEach(button => {
    if (button.dataset.go === route.page) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  })
  screen.innerHTML = views[route.page]()
  const carousel = document.querySelector('#carousel')
  if (carousel) setupCarousel(carousel)
  if (focus) {
    window.scrollTo(0, 0)
    const heading = screen.querySelector('h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
  }
}

function finishQuiz() {
  const totals = [0, 0, 0]
  questions.forEach((question, i) => {
    if (question.choices) totals[question.tags[quizAnswers[i]]] += 3
    else totals[question.tag] += quizAnswers[i] - 1
  })
  const record = { profile: totals.indexOf(Math.max(...totals)), date: new Date().toISOString() }
  state.tests.unshift(record)
  persist()
  while (trail.at(-1)?.page === 'quiz') trail.pop()
  open('test-result', { record }, true)
}

function finishShift() {
  if (shiftAnswers.filter(Number.isInteger).length !== shifts.length) return
  const score = shifts.filter((s, i) => shiftAnswers[i] === s.best).length
  const record = { date: new Date().toISOString(), score }
  state.shifts.unshift(record)
  persist()
  while (trail.at(-1)?.page === 'shift') trail.pop()
  open('shift-result', { record }, true)
}

async function share() {
  const { record } = route
  const lines = ['Я прошёл смену инженера-технолога НПЗ в «Сменке»!']
  if (Number.isInteger(record.score)) lines.push(`Мои решения совпали в ${record.score} из ${shifts.length} ситуаций.`)
  if (record.feedback) feedback.forEach((group, i) => {
    const names = (record.feedback[i] || []).map(index => group.items[index]).filter(Boolean)
    if (names.length) lines.push(`${['Понравилось', 'Не понравилось'][i]}: ${names.join(', ')}.`)
  })
  const text = lines.join('\n')
  const status = document.querySelector('#share-status')
  try {
    if (navigator.share) await navigator.share({ title: 'Моя смена', text })
    else {
      await navigator.clipboard.writeText(text)
      status.textContent = 'Результат скопирован. Его можно вставить в сообщение.'
    }
  } catch (error) {
    if (error.name === 'AbortError') return
    const box = document.createElement('textarea')
    box.readOnly = true
    box.value = text
    box.rows = 5
    box.setAttribute('aria-label', 'Текст результата для отправки')
    status.replaceChildren('Скопируй этот текст для отправки.', box)
    box.select()
  }
}

function doAction(command) {
  if (!authPages.includes(route.page) && rootTabs.includes(command)) {
    if (command === route.page && !route.query) return
    open(command)
    return
  }
  switch (command) {
    case 'back': back(); break
    case 'filters': {
      route.filters = !route.filters
      render(false)
      screen.querySelector('[data-go="filters"]')?.focus({ preventScroll: true })
      break
    }
    case 'favorites':
    case 'edit-profile': open(command); break
    case 'quiz-start': quizAnswers = []; open('quiz', { index: 0 }); break
    case 'quiz-next': {
      const i = route.index
      if (!questions[i].choices) quizAnswers[i] = Number(screen.querySelector('#interest').value)
      if (quizAnswers[i] === undefined) break
      if (i === questions.length - 1) finishQuiz()
      else open('quiz', { index: i + 1 })
      break
    }
    case 'shift-start':
      shiftAnswers = []
      feedbackDraft = [[], []]
      open('shift', { index: 0 })
      break
    case 'shift-finish': finishShift(); break
    case 'share': void share(); break
    case 'change-email': open('login', {}, true); break
    case 'resend-code': screen.querySelector('#auth-note').textContent = 'Демо-код: ' + demoCode + '. Письма в демо не отправляются.'; break
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  const { go, detail, category, favorite, favoriteCategory, historyKind: kind, history, choice, key } = button.dataset
  if (go) doAction(go)
  if (detail) open('detail', { id: detail })
  if (category) {
    if (route.page === 'category' && route.kind === category) return
    open('category', { kind: category, area: route.area, query: route.query }, route.page === 'category')
  }
  if (favorite) {
    state.favorites = state.favorites.includes(favorite) ? state.favorites.filter(id => id !== favorite) : [...state.favorites, favorite]
    persist()
    if (route.page === 'favorites') render(false)
    else {
      button.outerHTML = favoriteButton(favorite)
      screen.querySelector(`[data-favorite="${favorite}"]`)?.focus({ preventScroll: true })
    }
  }
  if (favoriteCategory) {
    const categories = state.favoriteCategories
    state.favoriteCategories = categories.includes(favoriteCategory)
      ? categories.filter(id => id !== favoriteCategory) : [...categories, favoriteCategory]
    persist()
    if (route.page === 'favorites') render(false)
    else {
      button.outerHTML = favoriteCategoryButton(favoriteCategory)
      screen.querySelector('[data-favorite-category]')?.focus({ preventScroll: true })
    }
  }
  if (kind) {
    historyKind = kind
    render(false)
    screen.querySelector(`[data-history-kind="${kind}"]`)?.focus({ preventScroll: true })
  }
  if (history !== undefined) {
    feedbackDraft = [[], []]
    open(historyKind === 'tests' ? 'test-result' : 'shift-result', { record: state[historyKind][Number(history)] })
  }
  if (choice !== undefined) void selectShiftAnswer(button)
  if (key !== undefined) typeKey(key)
})

screen.addEventListener('input', ({ target }) => {
  if (target.name === 'answer') {
    quizAnswers[route.index] = Number(target.value)
    screen.querySelector('[data-go="quiz-next"]').disabled = false
  }
  if (target.id === 'interest') {
    quizAnswers[route.index] = Number(target.value)
    screen.querySelector('#score').value = target.value + ' из 5'
  }
  if (target.name.startsWith('feedback-')) {
    feedbackDraft[Number(target.name.at(-1))] = Array.from(screen.querySelectorAll(`input[name="${target.name}"]:checked`), el => Number(el.value))
  }
  if (target.name === 'code') {
    target.value = target.value.replace(/[^0-9]/g, '')
    target.setCustomValidity('')
  }
})

screen.addEventListener('change', ({ target }) => {
  if (target.name === 'exam') screen.querySelector('#subjects').innerHTML = subjectPicker(target.value)
  if (target.name === 'area') {
    route.area = target.value
    render(false)
    screen.querySelector('select[name="area"]')?.focus({ preventScroll: true })
  }
})

screen.addEventListener('submit', event => {
  event.preventDefault()
  const form = event.target
  const data = new FormData(form)
  switch (form.dataset.form) {
    case 'login':
      email = String(data.get('email')).trim()
      open('confirm', {}, true)
      break
    case 'confirm':
      if (data.get('code') !== demoCode) {
        const input = form.elements.code
        input.setCustomValidity('Введи демо-код ' + demoCode + '.')
        input.reportValidity()
        break
      }
      open('home')
      break
    case 'search': {
      const query = String(data.get('query')).trim()
      open('feed', { query })
      break
    }
    case 'profile': {
      const values = Object.fromEntries([...data].filter(([key]) => key !== 'subjects').map(([key, value]) => [key, String(value).trim()]))
      state.profile = { ...values, name: [values.last, values.first, values.middle].filter(Boolean).join(' '), subjects: data.getAll('subjects') }
      persist()
      back()
      break
    }
    case 'feedback':
      route.record.feedback = feedbackDraft.map(group => [...group])
      persist()
      render(false)
      if (storageFailed) screen.querySelector('#share-status').textContent = 'Браузер заблокировал сохранение. Ответы видны до перезагрузки.'
      screen.querySelector('.summary')?.scrollIntoView({ block: 'nearest' })
      break
  }
})

let field
const desktopKeys = matchMedia('(hover: hover) and (pointer: fine)')
function showKeys(input) {
  field = input
  phone.classList.add('typing')
  if (!desktopKeys.matches) return
  const keyboard = screen.querySelector('#mock-keys')
  const keys = input.name === 'code' ? ['123', '456', '789', '0⌫'] : ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm⌫', '@.-_']
  keyboard.innerHTML = keys.map(row => `<div class="key-row">${Array.from(row, value => `<button type="button" tabindex="-1" data-key="${value}" ${value === '⌫' ? 'aria-label="Стереть"' : ''}>${value}</button>`).join('')}</div>`).join('')
  keyboard.hidden = false
}

function hideKeys() {
  field = undefined
  phone.classList.remove('typing')
  const keyboard = screen.querySelector('#mock-keys')
  if (keyboard) keyboard.hidden = true
}

function typeKey(key) {
  if (!field?.isConnected) return
  if (key === '⌫') field.value = field.value.slice(0, -1)
  else if (field.maxLength < 0 || field.value.length < field.maxLength) field.value += key
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

screen.addEventListener('focusin', ({ target }) => {
  if (target.matches('.auth-form input')) showKeys(target)
  else if (!target.closest('.mock-keys')) hideKeys()
})
screen.addEventListener('focusout', ({ relatedTarget }) => {
  if (field && !relatedTarget?.closest('.auth-form input, .mock-keys')) hideKeys()
})
screen.addEventListener('pointerdown', event => {
  if (field && event.target.closest('.auth-shell button')) event.preventDefault()
})
screen.addEventListener('keydown', event => {
  if (event.key === 'Escape' && field) field.blur()
})
function fitKeyboard() {
  if (!window.visualViewport) return
  phone.style.setProperty('--visible-height', Math.round(window.visualViewport.height) + 'px')
}
window.visualViewport?.addEventListener('resize', fitKeyboard)
fitKeyboard()

render(false)
window.setTimeout(() => {
  open('login', {}, true)
}, matchMedia('(prefers-reduced-motion: reduce)').matches ? 450 : 1600)
