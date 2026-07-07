/**
 * Квиз «Подбор парового котла за 2 минуты».
 * 6 шагов на языке собственника → подбор модели (та же логика, что в калькуляторе)
 * → результат с ценой «от», сроком, 3D и предварительным КП.
 */
import { INDUSTRIES, KITS, ADDONS, LINKS, DELIVERY, fmtPrice } from '../shared/data.js'
import { selectSteamBoilers, estimatePrice } from '../shared/boiler-selection.js'
import { sendLead, reachGoal } from '../shared/lead.js'

const root = document.getElementById('quizRoot')
const stepsBar = document.getElementById('stepsBar')

const state = {
  step: 0,
  industry: null, // key из INDUSTRIES
  capacity: null, // кг/ч
  pressure: '8', // '8' | '12' | 'other'
  reserve: null, // true | false
  kit: null, // 'standard' | 'comfort' | 'comfort_plus' | null(посоветуйте)
  addons: new Set(),
}

const STEPS = 6

// ---------- восстановление из share-ссылки ----------
;(function restore() {
  const p = new URLSearchParams(location.search)
  if (!p.has('d')) return
  state.industry = p.get('i') || null
  state.capacity = parseInt(p.get('d'), 10) || null
  state.pressure = ['8', '12', 'other'].includes(p.get('p')) ? p.get('p') : '8'
  state.reserve = p.get('r') === '1'
  state.kit = KITS[p.get('k')] ? p.get('k') : 'comfort'
  ;(p.get('a') || '').split(',').forEach((a) => { if (ADDONS[a]) state.addons.add(a) })
  if (state.capacity) state.step = STEPS // сразу результат
})()

function shareUrl() {
  const p = new URLSearchParams()
  if (state.industry) p.set('i', state.industry)
  p.set('d', state.capacity)
  p.set('p', state.pressure)
  p.set('r', state.reserve ? '1' : '0')
  p.set('k', kitKey())
  if (state.addons.size) p.set('a', [...state.addons].join(','))
  return location.origin + location.pathname + '?' + p.toString()
}

function kitKey() {
  if (state.kit) return state.kit
  // «посоветуйте»: непрерывным производствам с резервом — максимум защиты, остальным — золотая середина
  return state.reserve ? 'comfort_plus' : 'comfort'
}

function industry() {
  return INDUSTRIES.find((i) => i.key === state.industry) || null
}

// ---------- рендер ----------
function render() {
  stepsBar.innerHTML = Array.from({ length: STEPS }, (_, i) =>
    `<span class="${i < state.step ? 'done' : ''}"></span>`).join('')
  root.innerHTML = ''
  const step = [stepIndustry, stepCapacity, stepPressure, stepReserve, stepKit, stepAddons, stepResult][state.step]
  step()
  window.scrollTo({ top: 0 })
}

function nav({ backOnly = false, nextDisabled = false, nextLabel = 'Далее →' } = {}) {
  const div = document.createElement('div')
  div.className = 'quiz-nav'
  div.innerHTML =
    (state.step > 0 ? '<button class="btn btn-ghost" id="qBack">← Назад</button>' : '<span></span>') +
    (!backOnly ? `<button class="btn btn-primary" id="qNext" ${nextDisabled ? 'disabled' : ''}>${nextLabel}</button>` : '')
  root.appendChild(div)
  div.querySelector('#qBack')?.addEventListener('click', () => { state.step--; render() })
  div.querySelector('#qNext')?.addEventListener('click', () => { state.step++; render() })
}

function options(items, isSelected, onPick) {
  const grid = document.createElement('div')
  grid.className = 'opt-grid'
  for (const it of items) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'opt' + (isSelected(it) ? ' selected' : '') + (it.recommended ? ' recommended' : '')
    b.innerHTML = `<span class="t">${it.title}</span>` +
      (it.desc ? `<span class="d">${it.desc}</span>` : '') +
      (it.price ? `<span class="p">${it.price}</span>` : '')
    b.addEventListener('click', () => onPick(it))
    grid.appendChild(b)
  }
  root.appendChild(grid)
  return grid
}

function heading(title, hint) {
  const el = document.createElement('div')
  el.className = 'quiz-step'
  el.innerHTML = `<h2>${title}</h2><p class="hint">${hint}</p>`
  root.appendChild(el)
}

// шаг 1: отрасль
function stepIndustry() {
  heading('Что у вас за производство?', 'Подскажем типовой расход пара для вашей отрасли.')
  options(
    INDUSTRIES.map((i) => ({ key: i.key, title: i.label, desc: i.hint })),
    (it) => it.key === state.industry,
    (it) => { state.industry = it.key; state.step = 1; render() }
  )
  nav({ backOnly: true })
}

// шаг 2: паропроизводительность
function stepCapacity() {
  const ind = industry()
  heading('Сколько пара нужно?',
    ind?.range
      ? `Для отрасли «${ind.label}» типично ${ind.range[0] / 1000}–${ind.range[1] / 1000} т/ч. Выберите или укажите своё значение.`
      : 'Укажите паропроизводительность, кг/ч. Если сомневаетесь — возьмите с запасом 15–20%.')

  const presets = document.createElement('div')
  presets.className = 'capacity-presets'
  const values = ind?.range
    ? [ind.range[0], Math.round((ind.range[0] + ind.range[1]) / 2 / 250) * 250, ind.range[1]]
    : [500, 1000, 2000, 3000, 5000]
  for (const v of [...new Set(values)]) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = (v / 1000).toLocaleString('ru-RU') + ' т/ч'
    if (state.capacity === v) b.classList.add('selected')
    b.addEventListener('click', () => { state.capacity = v; input.value = v; render() })
    presets.appendChild(b)
  }
  root.appendChild(presets)

  const field = document.createElement('label')
  field.className = 'field'
  field.innerHTML = '<span>Или точное значение, кг/ч</span>'
  const input = document.createElement('input')
  input.type = 'number'
  input.min = '100'
  input.max = '60000'
  input.step = '50'
  input.placeholder = 'например, 1800'
  if (state.capacity) input.value = state.capacity
  input.addEventListener('input', () => {
    state.capacity = parseInt(input.value, 10) || null
    document.getElementById('qNext').disabled = !state.capacity
  })
  field.appendChild(input)
  root.appendChild(field)

  const dontKnow = document.createElement('p')
  dontKnow.className = 'note'
  dontKnow.innerHTML = `Не знаете расход пара? Посчитайте по параметрам производства в
    <a href="${LINKS.calc}" target="_blank" rel="noopener">инженерном калькуляторе</a> —
    или продолжите со средним по отрасли, инженер уточнит при подготовке КП.`
  root.appendChild(dontKnow)

  nav({ nextDisabled: !state.capacity })
}

// шаг 3: давление
function stepPressure() {
  heading('Какое давление пара нужно?', 'Указано в технологической документации вашего оборудования. Чаще всего — 8 бар.')
  options(
    [
      { key: '8', title: '8 бар (0,8 МПа)', desc: 'Насыщенный пар 175 °C — большинство пищевых и лёгких производств' },
      { key: '12', title: '12 бар (1,2 МПа)', desc: 'Насыщенный пар 192 °C — стерилизация, автоклавы, пропарка' },
      { key: 'other', title: 'Другое / не знаю', desc: 'Нестандартное давление — инженер подберёт индивидуально' },
    ],
    (it) => it.key === state.pressure,
    (it) => { state.pressure = it.key; state.step = 3; render() }
  )
  nav({ backOnly: true })
}

// шаг 4: резерв
function stepReserve() {
  heading('Что будет, если котёл остановится на сутки?',
    'Если пар — критичное звено технологии, ставят резервный котёл: производство не встанет ни при аварии, ни при обслуживании.')
  options(
    [
      { key: true, title: 'Производство встанет — нужен резерв', desc: 'Второй котёл той же модели (100% резерв)', recommended: true },
      { key: false, title: 'Переживём — резерв не нужен', desc: 'Один котёл, обслуживание по графику остановок' },
    ],
    (it) => it.key === state.reserve,
    (it) => { state.reserve = it.key; state.step = 4; render() }
  )
  nav({ backOnly: true })
}

// шаг 5: комплектация
function stepKit() {
  heading('Какая комплектация?', 'Все три собираются и испытываются на заводе. Разница — в автоматике и защите.')
  const need = state.capacity || 2000
  const { boilers } = selectSteamBoilers(need, false)
  const base = boilers[0].model.price
  const items = Object.values(KITS).map((k) => ({
    key: k.key,
    title: k.label,
    desc: k.bullets[0] + '. ' + k.bullets[1],
    price: 'от ' + fmtPrice(base * k.multiplier),
    recommended: k.key === (state.reserve ? 'comfort_plus' : 'comfort'),
  }))
  items.push({ key: null, title: 'Посоветуйте', desc: 'Подберём по вашим ответам' })
  options(
    items,
    (it) => it.key === state.kit,
    (it) => { state.kit = it.key; state.step = 5; render() }
  )
  nav({ backOnly: true })
}

// шаг 6: опции
function stepAddons() {
  heading('Что добавить к котлу?', 'Можно выбрать несколько или ничего — изменится состав КП.')
  options(
    Object.values(ADDONS).map((a) => ({ key: a.key, title: a.label, desc: a.simple + ' ' + a.benefit })),
    (it) => state.addons.has(it.key),
    (it) => {
      state.addons.has(it.key) ? state.addons.delete(it.key) : state.addons.add(it.key)
      render()
    }
  )
  nav({ nextLabel: 'Показать результат →' })
}

// результат
function stepResult() {
  const kit = KITS[kitKey()]
  const { boilers, cascade } = selectSteamBoilers(state.capacity, state.reserve === true)
  const sel = boilers[0]
  const est = estimatePrice({ modelId: sel.model.id, count: sel.count, kitKey: kit.key, addons: [...state.addons] })
  const pressureLabel = state.pressure === 'other' ? 'уточнит инженер' : state.pressure + ' бар'
  const ind = industry()

  heading('Ваше решение готово', 'Ориентировочный расчёт. Точное КП с фиксацией цены — после короткого опросного листа.')

  const card = document.createElement('div')
  card.innerHTML = `
    <div class="result-row"><span class="lbl">Котёл</span>
      <span class="val">${est.model.name}${sel.count > 1 ? ' × ' + sel.count + (state.reserve ? ' (с резервом)' : ' (каскад)') : ''}
      · <a href="${boilerCatalogUrl(est.model.id)}" target="_blank" rel="noopener">карточка</a></span></div>
    <div class="result-row"><span class="lbl">Паропроизводительность</span><span class="val">${state.capacity.toLocaleString('ru-RU')} кг/ч · ${pressureLabel}</span></div>
    <div class="result-row"><span class="lbl">Комплектация</span><span class="val">«${kit.label}» — ${kit.tagline}${state.kit === null ? ' (наш совет)' : ''}</span></div>
    ${est.parts.slice(1).map((p) => `<div class="result-row"><span class="lbl">${p.label}</span><span class="val">${p.price ? fmtPrice(p.price) : 'по подбору'}</span></div>`).join('')}
    <div class="result-row"><span class="lbl">Срок</span><span class="val" style="color:var(--green)">Запуск за ${DELIVERY.daysToLaunch} дней</span></div>
    <div class="result-row"><span class="lbl">Ориентировочно</span><span class="val result-price">от ${fmtPrice(est.total)}</span></div>
  `
  root.appendChild(card)

  const note = document.createElement('p')
  note.className = 'note'
  note.textContent = 'Цена без доставки' + (est.onRequest?.length ? ` и опций «${est.onRequest.join('», «')}» (подбираются индивидуально)` : '') + '. ' + DELIVERY.note
  root.appendChild(note)

  const btns = document.createElement('div')
  btns.className = 'next-steps'
  btns.innerHTML = `
    <a class="btn btn-outline" target="_blank" rel="noopener"
       href="${LINKS.configurator3d}?config=${kit.key}${state.addons.size ? '&addons=' + [...state.addons].join(',') : ''}&model=${est.model.id}">Посмотреть в 3D</a>
    <button class="btn btn-primary" id="btnKp">Скачать предварительное КП</button>
    <button class="btn btn-outline" id="btnExact">Получить точное КП</button>
    <button class="btn btn-ghost" id="btnShare">Скопировать ссылку на расчёт</button>
  `
  root.appendChild(btns)

  const restart = document.createElement('div')
  restart.className = 'quiz-nav'
  restart.innerHTML = '<button class="btn btn-ghost" id="qBack">← Изменить ответы</button><span></span>'
  root.appendChild(restart)
  restart.querySelector('#qBack').addEventListener('click', () => { state.step = 5; render() })

  document.getElementById('btnShare').addEventListener('click', function () {
    const url = shareUrl()
    ;(navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(
      () => { this.textContent = 'Ссылка скопирована ✓' },
      () => window.prompt('Скопируйте ссылку:', url)
    )
    reachGoal('podbor-share')
  })

  const kpPayload = () => ({
    'Отрасль': ind?.label || '—',
    'Паропроизводительность (кг/ч)': state.capacity,
    'Давление': pressureLabel,
    'Резерв': state.reserve ? 'да (100%)' : 'нет',
    'Котёл': est.model.name + (sel.count > 1 ? ' × ' + sel.count : ''),
    'Комплектация': kit.label,
    'Опции': [...state.addons].map((a) => ADDONS[a].label).join(', ') || 'нет',
    'Ориентировочная цена': 'от ' + fmtPrice(est.total),
    'Ссылка на расчёт': shareUrl(),
  })

  document.getElementById('btnKp').addEventListener('click', () => {
    openLeadModal({
      title: 'Куда отправить предварительное КП?',
      emailRequired: true,
      submitLabel: 'Получить КП',
      context: 'podbor-kp',
      payload: kpPayload(),
      after: (lead) => {
        const p = new URLSearchParams({
          model: est.model.id, count: sel.count, kit: kit.key,
          a: [...state.addons].join(','), d: state.capacity, pr: state.pressure,
          i: ind?.label || '', name: lead.name,
        })
        window.open('../kp/kp.html?' + p.toString(), '_blank')
      },
    })
  })

  document.getElementById('btnExact').addEventListener('click', () => {
    openLeadModal({
      title: 'Точное КП: инженер свяжется и уточнит детали',
      emailRequired: false,
      submitLabel: 'Отправить заявку',
      context: 'podbor-exact',
      payload: kpPayload(),
      after: () => alert('Заявка отправлена! Инженер свяжется с вами в рабочее время.'),
    })
  })
}

function boilerCatalogUrl(id) {
  const size = id.replace('s', '')
  const pressure = state.pressure === '12' ? '12' : '8'
  return `${LINKS.site}/katalog/parovye-kotly/premium-s-${size}-${pressure}-bar`
}

// ---------- модалка лида ----------
const modal = document.getElementById('leadModal')
const leadForm = document.getElementById('leadForm')
let leadCfg = null

function openLeadModal(cfg) {
  leadCfg = cfg
  document.getElementById('leadTitle').textContent = cfg.title
  document.getElementById('leadSubmit').textContent = cfg.submitLabel
  const emailInput = leadForm.elements.email
  emailInput.required = !!cfg.emailRequired
  document.getElementById('emailField').style.display = cfg.emailRequired ? '' : 'none'
  modal.hidden = false
}

document.getElementById('leadCancel').addEventListener('click', () => { modal.hidden = true })
modal.addEventListener('click', (e) => { if (e.target === modal) modal.hidden = true })

leadForm.addEventListener('submit', async (e) => {
  e.preventDefault()
  const data = new FormData(leadForm)
  const lead = {
    name: data.get('name'),
    phone: data.get('phone'),
    email: data.get('email') || undefined,
    context: leadCfg.context,
    payload: leadCfg.payload,
  }
  const btn = document.getElementById('leadSubmit')
  btn.disabled = true
  btn.textContent = 'Отправляем…'
  await sendLead(lead) // даже при сбое почты не блокируем выдачу КП
  btn.disabled = false
  btn.textContent = leadCfg.submitLabel
  modal.hidden = true
  leadCfg.after?.(lead)
})

render()
