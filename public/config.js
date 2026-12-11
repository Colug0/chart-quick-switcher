import { connectPlotterBus } from './bus.js'
import { autoColor, autoLetter, normalizeConfig } from './logic.js'

const form = document.getElementById('form')
const tilesEl = document.getElementById('tiles')
const statusEl = document.getElementById('status')

const client = await connectPlotterBus()
// Opened for a widget, the panel reads and writes that widget's instance state.
let config = normalizeConfig((await client.call('state.get', { scope: 'instance' })).values)
let charts = []
try {
  charts = (await client.call('chart.list')).charts ?? []
} catch (error) {
  statusEl.textContent = `Could not read the charts: ${error.message}`
}
const byName = [...charts].sort((a, b) => String(a.name).localeCompare(String(b.name)))
const chartName = (id) => charts.find((c) => c.id === id)?.name

if (client.has('display')) {
  const apply = ({ colorScheme }) => {
    document.documentElement.style.colorScheme = colorScheme === 'dark' ? 'dark' : 'light'
  }
  apply(await client.call('display.get'))
  await client.subscribe(['display.changed'], (_n, s) => apply(s))
}

render()

form.addEventListener('change', (e) => {
  const t = e.target
  if (t.name === 'areas') config.areas = Number(t.value)
  else if (t.name === 'mode') config.mode = t.value
  else if (t.name === 'select') config.select = t.value
  else if (t.dataset.field === 'chartId') config.tiles[t.dataset.i].chartId = t.value || null
  else if (t.dataset.field === 'color') config.tiles[t.dataset.i].color = t.value
  else return
  save()
})

form.addEventListener('input', (e) => {
  const t = e.target
  if (t.dataset.field !== 'letter') return
  config.tiles[t.dataset.i].letter = t.value.trim().slice(0, 2).toUpperCase() || null
  save(false)
})

form.addEventListener('click', (e) => {
  const t = e.target
  if (t instanceof HTMLButtonElement && t.dataset.field === 'autoColor') {
    config.tiles[t.dataset.i].color = null
    save()
  }
})

document.getElementById('close').addEventListener('click', () => client.call('ui.closePanel').catch(() => {}))

async function save(rerender = true) {
  config = normalizeConfig(config)
  if (rerender) render()
  else updatePreviews()
  try {
    await client.call('state.set', { scope: 'instance', values: config })
    statusEl.textContent = ''
  } catch (error) {
    statusEl.textContent = `Not saved: ${error.message}`
  }
}

function render() {
  for (const name of ['areas', 'mode', 'select']) {
    for (const r of form.elements[name]) r.checked = r.value === String(config[name])
  }
  tilesEl.replaceChildren(
    ...config.tiles.slice(0, config.areas).map((tile, i) => {
      const row = document.createElement('div')
      row.className = 'tile-row'

      const preview = document.createElement('div')
      preview.className = 'preview'
      preview.dataset.preview = String(i)

      const select = document.createElement('select')
      select.dataset.field = 'chartId'
      select.dataset.i = String(i)
      select.setAttribute('aria-label', `Chart of area ${i + 1}`)
      select.append(new Option('— no chart —', ''))
      for (const c of byName) select.append(new Option(c.name, c.id))
      if (tile.chartId && !chartName(tile.chartId)) {
        select.append(new Option(`(not available: ${tile.chartId})`, tile.chartId))
      }
      select.value = tile.chartId ?? ''

      const letter = document.createElement('input')
      letter.type = 'text'
      letter.maxLength = 2
      letter.dataset.field = 'letter'
      letter.dataset.i = String(i)
      letter.value = tile.letter ?? ''
      letter.placeholder = autoLetter(chartName(tile.chartId) ?? '')
      letter.setAttribute('aria-label', `Letter of area ${i + 1}`)

      const color = document.createElement('input')
      color.type = 'color'
      color.dataset.field = 'color'
      color.dataset.i = String(i)
      color.value = tile.color ?? autoColor(i)
      color.setAttribute('aria-label', `Colour of area ${i + 1}`)

      const auto = document.createElement('button')
      auto.type = 'button'
      auto.textContent = 'Auto'
      auto.title = 'Automatic colour'
      auto.dataset.field = 'autoColor'
      auto.dataset.i = String(i)
      auto.disabled = tile.color === null

      row.append(preview, select, letter, color, auto)
      return row
    })
  )
  updatePreviews()
}

function updatePreviews() {
  for (const el of tilesEl.querySelectorAll('[data-preview]')) {
    const i = Number(el.dataset.preview)
    const tile = config.tiles[i]
    el.style.background = tile.color ?? autoColor(i)
    el.textContent = tile.letter ?? (tile.chartId ? autoLetter(chartName(tile.chartId) ?? '') : '–')
  }
}
