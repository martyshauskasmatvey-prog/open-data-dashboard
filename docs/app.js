const citySelect = document.getElementById('city')
const daysSelect = document.getElementById('days')
const exportBtn = document.getElementById('export')
const sourceBadge = document.getElementById('sourceBadge')
const anomalyNote = document.getElementById('anomalyNote')
const kpisEl = document.getElementById('kpis')
const tempSvg = document.getElementById('tempChart')
const precipSvg = document.getElementById('precipChart')
const anomaliesEl = document.getElementById('anomalies')

const SVG_NS = 'http://www.w3.org/2000/svg'
function el(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  if (text !== null) node.textContent = text
  return node
}

function renderKPIs(data) {
  const items = [
    { val: `${data.stats.temp_max.mean} °C`, lbl: 'Средний максимум' },
    { val: `${data.stats.temp_max.max} °C`, lbl: 'Пиковая температура' },
    { val: `${data.stats.precipitation.mean} мм`, lbl: 'Средние осадки/день' },
    { val: `${data.stats.wind_max.max} км/ч`, lbl: 'Максимальный ветер' },
  ]
  kpisEl.innerHTML = items.map(
    (i) => `<div class="kpi"><div class="val">${i.val}</div><div class="lbl">${i.lbl}</div></div>`,
  ).join('')
}

function renderLineChart(svg, labels, series, anomalies) {
  svg.innerHTML = ''
  const w = 800, h = 280, pad = { l: 48, r: 20, t: 20, b: 34 }
  const all = series.flatMap((s) => s.values)
  const min = Math.floor(Math.min(...all) - 2)
  const max = Math.ceil(Math.max(...all) + 2)
  const x = (i) => pad.l + (i / Math.max(1, labels.length - 1)) * (w - pad.l - pad.r)
  const y = (v) => pad.t + ((max - v) / Math.max(1, max - min)) * (h - pad.t - pad.b)

  for (let g = 0; g <= 4; g++) {
    const val = min + ((max - min) * g) / 4
    const yy = y(val)
    svg.appendChild(el('line', { x1: pad.l, x2: w - pad.r, y1: yy, y2: yy, stroke: '#334155', 'stroke-width': 1 }))
    svg.appendChild(el('text', { x: 8, y: yy + 4, fill: '#94a3b8', 'font-size': 11 }, val.toFixed(0)))
  }

  const step = Math.max(1, Math.floor(labels.length / 7))
  labels.forEach((lbl, i) => {
    if (i % step === 0 || i === labels.length - 1) {
      svg.appendChild(el('text', { x: x(i), y: h - 10, fill: '#94a3b8', 'font-size': 11, 'text-anchor': 'middle' }, lbl.slice(5)))
    }
  })

  series.forEach((s) => {
    const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')
    svg.appendChild(el('polyline', {
      points: pts, fill: 'none', stroke: s.color,
      'stroke-width': s.width || 2.5,
      'stroke-dasharray': s.dash || '',
    }))
  })

  anomalies.forEach((a) => {
    const i = labels.indexOf(a.label)
    if (i === -1) return
    svg.appendChild(el('circle', { cx: x(i), cy: y(a.value), r: 6, fill: '#f59e0b', stroke: '#0f172a', 'stroke-width': 2 }))
  })
}

function renderBarChart(svg, labels, values) {
  svg.innerHTML = ''
  const w = 800, h = 200, pad = { l: 48, r: 20, t: 16, b: 30 }
  const max = Math.max(1, ...values)
  const plotW = w - pad.l - pad.r
  const plotH = h - pad.t - pad.b
  const barW = Math.max(4, plotW / labels.length - 4)

  values.forEach((v, i) => {
    const bh = (v / max) * plotH
    const bx = pad.l + (i / labels.length) * plotW + 2
    const by = pad.t + plotH - bh
    svg.appendChild(el('rect', { x: bx, y: by, width: barW, height: bh, rx: 3, fill: '#38bdf8' }))
  })
  svg.appendChild(el('text', { x: 8, y: pad.t + 10, fill: '#94a3b8', 'font-size': 11 }, max.toFixed(1)))
  svg.appendChild(el('text', { x: 8, y: pad.t + plotH, fill: '#94a3b8', 'font-size': 11 }, '0'))
}

function renderAnomalies(anomalies) {
  if (!anomalies.length) {
    anomaliesEl.innerHTML = '<p class="subtitle">Аномалий в выбранном периоде не обнаружено.</p>'
    return
  }
  const rows = anomalies.map((a) => `
    <tr>
      <td>${a.label}</td>
      <td>${a.value} °C</td>
      <td>${a.z_score}</td>
      <td class="pill-${a.kind}">${a.kind === 'high' ? 'Выше нормы' : 'Ниже нормы'}</td>
    </tr>
  `).join('')
  anomaliesEl.innerHTML = `<table><thead><tr><th>Дата</th><th>Макс. t</th><th>Z-score</th><th>Тип</th></tr></thead><tbody>${rows}</tbody></table>`
}


const OFFLINE_DEMO = location.hostname.endsWith('.github.io')
const DEMO_CITIES = [
  { id: 'moscow', name: 'Москва' },
  { id: 'spb', name: 'Санкт-Петербург' },
  { id: 'berlin', name: 'Берлин' },
  { id: 'tokyo', name: 'Токио' },
  { id: 'newyork', name: 'Нью-Йорк' },
]

function demoWeather(city, days) {
  const seed = [...city].reduce((a, c) => a + c.charCodeAt(0), 0)
  const end = new Date('2026-12-23T00:00:00Z')
  const dates = [], temp_max = [], temp_min = [], precipitation = [], wind_max = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000)
    const x = (days - 1 - i) + seed
    dates.push(d.toISOString().slice(0, 10))
    const base = Math.sin(x * 0.45) * 4 + Math.cos(x * 0.17) * 2
    const spike = (days - 1 - i === Math.floor(days / 2)) ? 9 : 0
    temp_max.push(Number((2 + base + spike).toFixed(1)))
    temp_min.push(Number((-4 + base * 0.8).toFixed(1)))
    precipitation.push(Number(Math.max(0, Math.sin(x * 0.9) * 1.4 + 0.6).toFixed(2)))
    wind_max.push(Number((8 + Math.abs(Math.cos(x * 0.6)) * 10).toFixed(1)))
  }
  const mean = (arr) => Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2))
  const std = (arr) => {
    const m = mean(arr)
    return Math.sqrt(mean(arr.map((v) => (v - m) ** 2))) || 1
  }
  const m = mean(temp_max), s = std(temp_max)
  const anomalies = temp_max.map((v, i) => ({ label: dates[i], value: v, z_score: Number(((v - m) / s).toFixed(2)), kind: v > m ? 'high' : 'low' }))
    .filter((a) => Math.abs(a.z_score) >= 2)
  const maWindow = 3
  const temp_max_ma = temp_max.map((_, i) => {
    const slice = temp_max.slice(Math.max(0, i - maWindow + 1), i + 1)
    return Number(mean(slice).toFixed(2))
  })
  return {
    city, days, dates, temp_max, temp_min, temp_max_ma, precipitation, wind_max, anomalies,
    stats: { temp_max: { mean: m, max: Math.max(...temp_max) }, precipitation: { mean: mean(precipitation) }, wind_max: { max: Math.max(...wind_max) } },
    source: 'demo-offline',
  }
}

function downloadCsv(city, days) {
  const d = demoWeather(city, days)
  const lines = ['date,temp_max,temp_min,temp_max_ma,precipitation,wind_max']
  d.dates.forEach((_, i) => lines.push([d.dates[i], d.temp_max[i], d.temp_min[i], d.temp_max_ma[i], d.precipitation[i], d.wind_max[i]].join(',')))
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `weather-${city}-${days}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

async function load() {
  const city = citySelect.value || 'moscow'
  const days = daysSelect.value
  const data = OFFLINE_DEMO
    ? demoWeather(city, Number(days))
    : await (await fetch(`/api/weather?city=${encodeURIComponent(city)}&days=${encodeURIComponent(days)}`)).json()

  sourceBadge.textContent = data.source === 'open-meteo-live' ? '● Live: Open-Meteo API' : '● Demo: оффлайн-набор'
  sourceBadge.className = `badge ${data.source === 'open-meteo-live' ? 'live' : 'offline'}`
  anomalyNote.textContent = data.anomalies.length ? `Обнаружено аномалий: ${data.anomalies.length}` : ''

  renderKPIs(data)
  renderLineChart(tempSvg, data.dates, [
    { values: data.temp_max, color: '#f87171', width: 2.5 },
    { values: data.temp_max_ma, color: '#facc15', width: 2, dash: '5 4' },
    { values: data.temp_min, color: '#38bdf8', width: 2 },
  ], data.anomalies)
  renderBarChart(precipSvg, data.dates, data.precipitation)
  renderAnomalies(data.anomalies)
}

async function init() {
  const cities = OFFLINE_DEMO
    ? DEMO_CITIES
    : await (await fetch('/api/cities')).json()
  citySelect.innerHTML = cities.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')
  citySelect.addEventListener('change', load)
  daysSelect.addEventListener('change', load)
  exportBtn.addEventListener('click', () => {
    if (OFFLINE_DEMO) downloadCsv(citySelect.value, daysSelect.value)
    else location.href = `/api/weather/export.csv?city=${encodeURIComponent(citySelect.value)}&days=${encodeURIComponent(daysSelect.value)}`
  })
  await load()
}

init()
