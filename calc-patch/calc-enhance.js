/**
 * calc-enhance.js — дополнение калькулятора kotelpremium.ru/calc (репо phpony/kotelpremiumcalc).
 * НЕ меняет calc.js: подключается после него и дополняет DOM.
 *
 * Даёт:
 *  1. Ориентировочную цену «от N млн ₽» в каждой карточке подобранного котла
 *     (цены берёт из уже загруженного econBoilerDB — boilersConfig.js).
 *  2. Блок «Выберите комплектацию» под результатом подбора: Стандарт/Комфорт/Комфорт+
 *     с ценами и кнопками «Посмотреть в 3D» (конфигуратор) и «Что входит» (лендинг).
 *  3. Share-URL: кнопка «Скопировать ссылку на расчёт» (?D=2000&P=8);
 *     при открытии такой ссылки калькулятор сам подставляет значения и считает.
 *
 * Подключение (в calc.tpl, после calc.js):
 *   <script src="/calc/calc-enhance.js" defer></script>
 *   <link rel="stylesheet" href="/calc/calc-enhance.css">
 */
;(function () {
  'use strict'

  var CONFIGURATOR_URL = 'https://kotelgavno.ru/komplektacii3/' // TODO при переезде
  var LANDING_URL = 'https://kotelgavno.ru/komplcldcld2/'       // TODO при переезде
  var KITS = [
    { key: 'standard', label: 'Стандарт', mult: 1.0, desc: 'Релейная автоматика, надёжная база' },
    { key: 'comfort', label: 'Комфорт', mult: 1.025, desc: 'Автопродувка + диспетчеризация (Modbus)' },
    { key: 'comfort_plus', label: 'Комфорт+', mult: 1.08, desc: 'ПЛК, датчики уровня 2+2, давление ±0,2' },
  ]
  var DAYS = 60

  function fmtMln(rub) {
    var mln = Math.round(rub / 1e4) / 100
    return String(mln).replace('.', ',') + ' млн ₽'
  }

  function priceOf(modelId) {
    try {
      var db = (window.econBoilerDB && window.econBoilerDB.steam) || []
      for (var i = 0; i < db.length; i++) if (db[i].id === modelId) return db[i].price
    } catch (e) {}
    return null
  }

  /** id модели из href карточки: …/premium-s-2000-8-bar → s2000 */
  function modelIdFromCard(card) {
    var a = card.querySelector('.boiler-model-link')
    var m = a && a.getAttribute('href') && a.getAttribute('href').match(/premium-s-(\d+)-/)
    return m ? 's' + m[1] : null
  }

  // 1. Цена в карточках подобранных котлов
  function decorateCards() {
    var list = document.getElementById('steamBoilersList')
    if (!list) return
    var cards = list.querySelectorAll('.boiler-result-card')
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].querySelector('.pgx-price')) continue
      var id = modelIdFromCard(cards[i])
      var price = id && priceOf(id)
      if (!price) continue
      var div = document.createElement('div')
      div.className = 'pgx-price'
      div.innerHTML = 'Ориентировочно <strong>от ' + fmtMln(price) + '</strong>'
        + ' <span class="pgx-price-note">комплектация «Стандарт», точное КП — по опросному листу</span>'
      var link = cards[i].querySelector('.boiler-model-link')
      if (link && link.parentElement === cards[i]) cards[i].insertBefore(div, link.nextSibling)
      else cards[i].appendChild(div)
    }
    renderKitBlock()
  }

  // 2. Блок комплектаций под результатом
  function renderKitBlock() {
    var host = document.getElementById('steamBoilersCard')
    if (!host) return
    var list = document.getElementById('steamBoilersList')
    var first = list && list.querySelector('.boiler-result-card')
    var old = document.getElementById('pgx-kits')
    if (!first) { if (old) old.remove(); return }

    var modelId = modelIdFromCard(first)
    var base = modelId && priceOf(modelId)
    var kitsHtml = KITS.map(function (kit) {
      var url = CONFIGURATOR_URL + '?config=' + kit.key + (modelId ? '&model=' + modelId : '')
      return '<div class="pgx-kit' + (kit.key === 'comfort_plus' ? ' pgx-kit--hl' : '') + '">'
        + '<div class="pgx-kit-name">' + kit.label + '</div>'
        + '<div class="pgx-kit-desc">' + kit.desc + '</div>'
        + (base ? '<div class="pgx-kit-price">от ' + fmtMln(base * kit.mult) + '</div>' : '')
        + '<a class="pgx-kit-btn" href="' + url + '" target="_blank" rel="noopener">Посмотреть в 3D</a>'
        + '</div>'
    }).join('')

    var html = '<div class="pgx-kits-head">Выберите комплектацию котла'
      + '<span class="pgx-kits-term">Запуск за ' + DAYS + ' дней</span></div>'
      + '<div class="pgx-kits-grid">' + kitsHtml + '</div>'
      + '<div class="pgx-kits-foot"><a href="' + LANDING_URL + '" target="_blank" rel="noopener">Чем отличаются комплектации →</a></div>'

    if (old) { old.innerHTML = html; return }
    var block = document.createElement('div')
    block.id = 'pgx-kits'
    block.innerHTML = html
    host.appendChild(block)
  }

  // 3. Share-URL расчёта
  function addShareButton() {
    var card = document.getElementById('steamBoilersCard')
    if (!card || document.getElementById('pgx-share')) return
    var btn = document.createElement('button')
    btn.id = 'pgx-share'
    btn.type = 'button'
    btn.textContent = 'Скопировать ссылку на расчёт'
    btn.addEventListener('click', function () {
      var d = document.getElementById('steamCapacityInput')
      var p = document.getElementById('steamPressureInput')
      var url = location.origin + location.pathname
        + '?D=' + encodeURIComponent((d && d.value || '').replace(/\s/g, ''))
        + '&P=' + encodeURIComponent(p && p.value || '')
      ;(navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(
        function () { btn.textContent = 'Ссылка скопирована ✓'; setTimeout(function () { btn.textContent = 'Скопировать ссылку на расчёт' }, 2000) },
        function () { window.prompt('Скопируйте ссылку:', url) }
      )
    })
    card.appendChild(btn)
  }

  function applyShareParams() {
    var params = new URLSearchParams(location.search)
    var d = params.get('D'), p = params.get('P')
    if (!d && !p) return
    function setVal(id, v) {
      var el = document.getElementById(id)
      if (!el || !v) return
      el.value = v
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }
    setVal('steamCapacityInput', d)
    setVal('steamPressureInput', p)
  }

  function start() {
    applyShareParams()
    addShareButton()
    decorateCards()
    var list = document.getElementById('steamBoilersList')
    if (list) {
      var pending = null
      new MutationObserver(function () {
        if (pending) return
        pending = setTimeout(function () { pending = null; decorateCards() }, 150)
      }).observe(list, { childList: true, subtree: false })
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 300) })
  else setTimeout(start, 300)
})()
