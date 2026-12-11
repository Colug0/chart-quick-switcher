import { connectPlotterBus } from './bus.js'
import { autoColor, autoLetter, cleanLabel, graphemes, MAX_LABEL, normalizeConfig } from './logic.js'
import { SYMBOL_IDS, SYMBOLS } from './symbols.js'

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
  // While an input method composes, the text is not final; cutting it would
  // cancel or change the composition. compositionend applies it instead.
  if (!e.isComposing) applyLabel(e.target)
})
form.addEventListener('compositionend', (e) => applyLabel(e.target))

function applyLabel(t) {
  if (!(t instanceof HTMLInputElement) || t.dataset.field !== 'letter') return
  const label = cleanLabel(t.value)
  config.tiles[t.dataset.i].letter = label
  // Cut what will not be saved, so the field shows what reopening will show.
  // Only a cut: trimming here would swallow a space typed between letters.
  if (graphemes(t.value.trim()).length > MAX_LABEL) t.value = label ?? ''
  save(false)
}

form.addEventListener('click', (e) => {
  const t = e.target
  const button = t instanceof Element ? t.closest('button') : null
  if (!button) return
  if (button.dataset.field === 'autoColor') {
    config.tiles[button.dataset.i].color = null
    save()
  } else if (button.dataset.field === 'icon') {
    const i = button.dataset.i
    config.tiles[i].icon = button.dataset.icon || null
    // Update in place: re-rendering would drop the focus of a keyboard user.
    for (const b of form.querySelectorAll(`button[data-field="icon"][data-i="${i}"]`)) {
      b.setAttribute('aria-pressed', String(b === button))
    }
    const letter = form.querySelector(`input[data-field="letter"][data-i="${i}"]`)
    if (letter) letter.placeholder = config.tiles[i].icon ? '' : autoLetter(chartName(config.tiles[i].chartId) ?? '')
    save(false)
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
      letter.dataset.field = 'letter'
      letter.dataset.i = String(i)
      letter.value = tile.letter ?? ''
      letter.placeholder = tile.icon ? '' : autoLetter(chartName(tile.chartId) ?? '')
      letter.setAttribute('aria-label', `Label of area ${i + 1}, up to ${MAX_LABEL} characters`)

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

      const symbols = document.createElement('div')
      symbols.className = 'symbol-row'
      symbols.setAttribute('role', 'group')
      symbols.setAttribute('aria-label', `Symbol of area ${i + 1}`)
      for (const id of ['', ...SYMBOL_IDS]) {
        const b = document.createElement('button')
        b.type = 'button'
        b.dataset.field = 'icon'
        b.dataset.i = String(i)
        b.dataset.icon = id
        b.className = 'symbol-option'
        b.title = id ? SYMBOLS[id].title : 'No symbol'
        b.setAttribute('aria-pressed', String((tile.icon ?? '') === id))
        if (id) b.innerHTML = SYMBOLS[id].svg
        else b.textContent = 'Aa'
        symbols.append(b)
      }

      const block = document.createElement('div')
      block.className = 'tile-block'
      block.append(row, symbols)
      return block
    })
  )
  updatePreviews()
}

function updatePreviews() {
  for (const el of tilesEl.querySelectorAll('[data-preview]')) {
    const i = Number(el.dataset.preview)
    const tile = config.tiles[i]
    el.style.background = tile.color ?? autoColor(i)
    el.classList.toggle('with-symbol', !!tile.icon)
    const label = document.createElement('span')
    label.textContent = tile.icon
      ? (tile.letter ?? '')
      : (tile.letter ?? (tile.chartId ? autoLetter(chartName(tile.chartId) ?? '') : '–'))
    el.replaceChildren()
    if (tile.icon) {
      const sym = document.createElement('span')
      sym.innerHTML = SYMBOLS[tile.icon].svg
      el.append(sym)
    }
    if (label.textContent) el.append(label)
  }
}
