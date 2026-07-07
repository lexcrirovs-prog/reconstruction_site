/**
 * Отправка лидов + UTM + цели Метрики.
 * Эндпоинт: /site/lead.php (см. lead.php в корне репо) — принимает POST JSON
 * { name, phone, email?, context, payload? } и шлёт письмо на завод
 * (+ копию клиенту, если указан email).
 */
import { LINKS } from './data.js'

export function getUTM() {
  const p = new URLSearchParams(location.search)
  const utm = {}
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    if (p.get(k)) utm[k] = p.get(k)
  }
  return utm
}

/**
 * @param {{name:string, phone:string, email?:string, context:string, payload?:Object}} lead
 * @returns {Promise<boolean>} успех
 */
export async function sendLead(lead) {
  const body = {
    ...lead,
    utm: getUTM(),
    page: location.href,
    timestamp: new Date().toISOString(),
  }
  try {
    const res = await fetch(LINKS.leadEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    reachGoal(lead.context)
    return res.ok
  } catch {
    return false
  }
}

/** Цель Яндекс.Метрики (счётчик основного сайта, если страница перенесена туда) */
export function reachGoal(goal) {
  try {
    if (typeof ym === 'function') ym(92109661, 'reachGoal', goal)
  } catch {
    /* noop */
  }
}
