/**
 * Виджет «Комплектации + 3D» для карточки парового котла kotelpremium.ru.
 *
 * САМОДОСТАТОЧНЫЙ: один файл, свои стили (неймспейс pg-kits-*), без зависимостей.
 * Вставка на страницу (подрядчику):
 *   <div id="pg-kits-widget" data-model="s2000" data-pressure="8"></div>
 *   <script src="/site/widgets/komplektacii-block/widget.js" defer></script>
 *
 * data-model: s500|s1000|s1500|s2000|s2500|s3000|s3500|s4000|s5000
 * data-pressure: 8|12 (только для подписи)
 *
 * ⚠ Цены — снимок из shared/data.js (боевой источник: boilersConfig.js калькулятора).
 *   При изменении цен обновить PRICES ниже. Наценка Комфорт+ — ориентир (см. INTEGRATION.md).
 */
;(function () {
  'use strict'

  var CONFIGURATOR_URL = 'https://kotelgavno.ru/komplektacii3/' // TODO при переезде
  var LANDING_URL = 'https://kotelgavno.ru/komplcldcld2/'       // TODO при переезде
  var DAYS_TO_LAUNCH = 60

  var PRICES = { s500: 1864570, s1000: 2833410, s1500: 3100600, s2000: 3455323, s2500: 3629127, s3000: 4217792, s3500: 5079409, s4000: 5760302, s5000: 6739180 }
  var NAMES = { s500: 'PREMIUM S-500', s1000: 'PREMIUM S-1000', s1500: 'PREMIUM S-1500', s2000: 'PREMIUM S-2000', s2500: 'PREMIUM S-2500', s3000: 'PREMIUM S-3000', s3500: 'PREMIUM S-3500', s4000: 'PREMIUM S-4000', s5000: 'PREMIUM S-5000' }

  var KITS = [
    {
      key: 'standard', label: 'Стандарт', tagline: 'Надёжная база', mult: 1.0,
      bullets: ['Релейная автоматика, контроль уровня и давления', 'Предохранительный клапан, продувка вручную', 'Собран и испытан на заводе'],
    },
    {
      key: 'comfort', label: 'Комфорт', tagline: 'Золотая середина · +2–3%', mult: 1.025,
      bullets: ['Автопродувка по солесодержанию', 'Данные в диспетчеризацию (Modbus)', 'Меньше ручной работы оператора'],
    },
    {
      key: 'comfort_plus', label: 'Комфорт+', tagline: 'Максимум готовности', mult: 1.08,
      bullets: ['Датчики уровня 2+2 с самодиагностикой', 'ПЛК, давление ровно ±0,2 кг/см²', 'ГПЗ с электроприводом'],
      highlight: true,
    },
  ]

  var CSS = ''
    + '.pg-kits{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#16213a;margin:24px 0}'
    + '.pg-kits *{box-sizing:border-box}'
    + '.pg-kits-head{margin-bottom:14px}'
    + '.pg-kits-title{font-size:22px;font-weight:800;margin:0 0 4px}'
    + '.pg-kits-sub{font-size:14.5px;color:#5b6474;margin:0}'
    + '.pg-kits-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}'
    + '@media(max-width:820px){.pg-kits-grid{grid-template-columns:1fr}}'
    + '.pg-kits-card{border:1.5px solid #e3e7ee;border-radius:14px;padding:16px;background:#fff;display:flex;flex-direction:column}'
    + '.pg-kits-card--hl{border-color:#f97316;box-shadow:0 6px 20px rgba(249,115,22,.12)}'
    + '.pg-kits-name{font-size:17px;font-weight:800;margin:0}'
    + '.pg-kits-tag{font-size:12.5px;color:#8a92a3;margin:2px 0 10px}'
    + '.pg-kits-list{margin:0 0 12px;padding:0;list-style:none;font-size:13.5px;color:#5b6474}'
    + '.pg-kits-list li{margin:5px 0;padding-left:18px;position:relative}'
    + '.pg-kits-list li:before{content:"✓";position:absolute;left:0;color:#16a34a;font-weight:700}'
    + '.pg-kits-price{font-size:16px;font-weight:800;color:#ea580c;margin:auto 0 4px}'
    + '.pg-kits-term{font-size:12.5px;color:#16a34a;font-weight:700;margin-bottom:12px}'
    + '.pg-kits-btn{display:block;text-align:center;padding:10px 12px;border-radius:10px;border:1.5px solid #f97316;color:#f97316;font-weight:700;font-size:14px;text-decoration:none;transition:.2s}'
    + '.pg-kits-btn:hover{background:rgba(249,115,22,.08)}'
    + '.pg-kits-btn--fill{background:#f97316;color:#fff}'
    + '.pg-kits-btn--fill:hover{background:#ea580c;color:#fff}'
    + '.pg-kits-foot{margin-top:12px;font-size:13.5px}'
    + '.pg-kits-foot a{color:#f97316}'
    + '.pg-kits-note{font-size:12px;color:#8a92a3;margin-top:8px}'

  function fmtMln(rub) {
    // два знака после запятой, чтобы Стандарт и Комфорт (+2,5%) различались
    var mln = Math.round(rub / 1e4) / 100
    return 'от ' + String(mln).replace('.', ',') + ' млн ₽'
  }

  function render(host) {
    var modelId = host.getAttribute('data-model') || 's2000'
    var pressure = host.getAttribute('data-pressure') || '8'
    var base = PRICES[modelId]
    var name = NAMES[modelId] || 'PREMIUM S'

    var style = document.createElement('style')
    style.textContent = CSS
    document.head.appendChild(style)

    var cards = KITS.map(function (kit) {
      var url3d = CONFIGURATOR_URL + '?config=' + kit.key + '&model=' + modelId
      return (
        '<div class="pg-kits-card' + (kit.highlight ? ' pg-kits-card--hl' : '') + '">'
        + '<h4 class="pg-kits-name">' + kit.label + '</h4>'
        + '<div class="pg-kits-tag">' + kit.tagline + '</div>'
        + '<ul class="pg-kits-list"><li>' + kit.bullets.join('</li><li>') + '</li></ul>'
        + (base ? '<div class="pg-kits-price">' + fmtMln(base * kit.mult) + '</div>' : '')
        + '<div class="pg-kits-term">Запуск за ' + DAYS_TO_LAUNCH + ' дней</div>'
        + '<a class="pg-kits-btn' + (kit.highlight ? ' pg-kits-btn--fill' : '') + '" href="' + url3d + '" target="_blank" rel="noopener">Посмотреть в 3D</a>'
        + '</div>'
      )
    }).join('')

    host.innerHTML =
      '<section class="pg-kits">'
      + '<div class="pg-kits-head">'
      + '<h3 class="pg-kits-title">Комплектации котла ' + name + ' · ' + pressure + ' бар</h3>'
      + '<p class="pg-kits-sub">Каждая комплектация собирается и испытывается на заводе. Кликните «Посмотреть в 3D» — покажем каждый элемент на модели котла.</p>'
      + '</div>'
      + '<div class="pg-kits-grid">' + cards + '</div>'
      + '<div class="pg-kits-foot">Чем отличаются комплектации и что входит в каждую — <a href="' + LANDING_URL + '?config=comfort_plus" target="_blank" rel="noopener">подробное сравнение</a>.</div>'
      + '<div class="pg-kits-note">Цены ориентировочные, без опций и доставки. Точное КП — после опросного листа.</div>'
      + '</section>'
  }

  function init() {
    var host = document.getElementById('pg-kits-widget')
    if (host) render(host)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
