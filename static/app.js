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

async function load() {
  const city = citySelect.value || 'moscow'
  const days = daysSelect.value
  const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}&days=${encodeURIComponent(days)}`)
  const data = await res.json()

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
  const res = await fetch('/api/cities')
  const cities = await res.json()
  citySelect.innerHTML = cities.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')
  citySelect.addEventListener('change', load)
  daysSelect.addEventListener('change', load)
  exportBtn.addEventListener('click', () => {
    location.href = `/api/weather/export.csv?city=${encodeURIComponent(citySelect.value)}&days=${encodeURIComponent(daysSelect.value)}`
  })
  await load()
}

init()
