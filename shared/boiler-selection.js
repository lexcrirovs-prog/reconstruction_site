/**
 * Подбор паровых котлов + расчёт ориентировочной стоимости сборки.
 * Логика подбора портирована из калькулятора kotelpremium.ru/calc
 * (selectSteamBoilers, calc.js) — чтобы квиз и калькулятор давали один результат.
 */
import { STEAM_BOILERS, KITS, ADDONS } from './data.js'

/**
 * Подбор котла(ов) под требуемую паропроизводительность, кг/ч.
 * При need > максимальной модели — каскад из N одинаковых долей.
 * @param {number} needKgH
 * @param {boolean} reserve — добавить резервный котёл (100% резерв: ещё один такой же)
 * @returns {{boilers: Array<{model, count}>, cascade: boolean}}
 */
export function selectSteamBoilers(needKgH, reserve = false) {
  const sorted = [...STEAM_BOILERS].sort((a, b) => a.maxSteam - b.maxSteam)
  const max = sorted[sorted.length - 1]
  let result

  if (needKgH <= max.maxSteam) {
    const model = sorted.find((b) => b.maxSteam >= needKgH) || max
    result = [{ model, count: 1 }]
  } else {
    // каскад из одинаковых котлов, поровну
    const n = Math.ceil(needKgH / max.maxSteam)
    const share = needKgH / n
    const model = sorted.find((b) => b.maxSteam >= share) || max
    result = [{ model, count: n }]
  }

  if (reserve) {
    // 100% резерв: ещё один котёл той же модели
    result = result.map((r) => ({ ...r, count: r.count + 1, reserveIncluded: true }))
  }

  return { boilers: result, cascade: result[0].count > 1 }
}

/**
 * Ориентировочная стоимость сборки: котёл(ы) × комплектация + опции с известной ценой.
 * Возвращает {total, parts: [{label, price|null}]}; null-цены («по подбору») в сумму не входят.
 */
export function estimatePrice({ modelId, count = 1, kitKey = 'standard', addons = [] }) {
  const model = STEAM_BOILERS.find((b) => b.id === modelId)
  if (!model) return null
  const kit = KITS[kitKey] || KITS.standard

  const boilerWithKit = Math.round(model.price * kit.multiplier)
  const parts = [
    {
      label: `${model.name} · комплектация «${kit.label}»${count > 1 ? ` × ${count}` : ''}`,
      price: boilerWithKit * count,
    },
  ]

  for (const key of addons) {
    const addon = ADDONS[key]
    if (!addon) continue
    if (addon.priceFromBoiler && model.economizerPrice) {
      parts.push({ label: addon.label, price: model.economizerPrice * count })
    } else {
      parts.push({ label: addon.label, price: null, note: addon.priceNote || 'по подбору' })
    }
  }

  const total = parts.reduce((s, p) => s + (p.price || 0), 0)
  // опции без прайса («по подбору») — в сумму не входят, но показываются отдельно
  const onRequest = parts.filter((p) => p.price === null).map((p) => p.label)
  return { model, kit, count, parts, total, onRequest }
}
