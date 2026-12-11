import { connectPlotterBus } from './bus.js'
import { describeTiles, graphemes, normalizeConfig, planTap } from './logic.js'
import { SYMBOLS } from './symbols.js'

const LONG_PRESS_MS = 600
const root = document.getElementById('root')

let client
let config = normalizeConfig(null)
let charts = []
let busy = false

try {
  client = await connectPlotterBus()
} catch (error) {
  showMessage('Open this widget in Freeboard-SK.')
  throw error
}

// The charts that were on before the first area was chosen belong to this
// screen, not to the user, so they stay on the device when the host can.
const RESTORE_STATE = client.has('state.storage') ? { scope: 'instance', storage: 'device' } : { scope: 'instance' }

await followDisplay()
await Promise.all([loadConfig(), loadCharts()])
render()

let reloadTimer
await client.subscribe(['chart.**'], () => {
  // A batch switch emits one event per chart; read the list once afterwards.
  clearTimeout(reloadTimer)
  reloadTimer = setTimeout(() => loadCharts().then(render, warn), 100)
})
await client.subscribe(['state.changed'], () => loadConfig().then(render, warn))

setUpPointer()

async function loadConfig() {
  const { values } = await client.call('state.get', { scope: 'instance' })
  config = normalizeConfig(values)
}

async function loadCharts() {
  const result = await client.call('chart.list')
  charts = Array.isArray(result?.charts) ? result.charts : []
}

function render() {
  const tiles = describeTiles(config, charts)
  root.className = `card n${config.areas}`
  root.replaceChildren(
    ...tiles.map((t) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.index = String(t.index)
      b.className = 'tile'
      if (!t.chartId && !t.missing) {
        b.classList.add('empty')
        b.textContent = config.areas === 1 ? 'Hold to set up' : '+'
      } else {
        if (t.icon && SYMBOLS[t.icon]) {
          b.classList.add('with-symbol')
          const sym = document.createElement('span')
          sym.className = 'symbol'
          // Markup from our own symbols.js, never from user input.
          sym.innerHTML = SYMBOLS[t.icon].svg
          b.append(sym)
          if (t.letter) b.append(labelSpan(t.letter))
        } else {
          b.append(labelSpan(t.letter))
          b.classList.toggle('long', graphemes(t.letter).length > 2)
        }
        b.classList.toggle('active', t.active)
        b.classList.toggle('missing', t.missing)
      }
      b.style.setProperty('--c', t.color)
      b.title = t.name
      b.setAttribute('aria-pressed', String(t.active))
      b.setAttribute('aria-label', t.name)
      return b
    })
  )
}

function labelSpan(text) {
  const span = document.createElement('span')
  span.className = 'label'
  span.textContent = text
  return span
}

async function tap(index) {
  if (busy) return
  busy = true
  try {
    await loadCharts()
    const { values } = await client.call('state.get', { ...RESTORE_STATE, keys: ['restore'] })
    const before = Array.isArray(values?.restore) ? values.restore : null
    const plan = planTap(config, charts, index, before)
    if (!plan) {
      await client.call('ui.openConfigPanel')
      return
    }
    // Show first, then hide, so the chart never goes blank in between.
    if (plan.show.length) await client.call('chart.setVisibility', { ids: plan.show, visible: true })
    if (plan.hide.length) await client.call('chart.setVisibility', { ids: plan.hide, visible: false })
    if (JSON.stringify(plan.restore) !== JSON.stringify(before)) {
      await client.call('state.set', { ...RESTORE_STATE, values: { restore: plan.restore } })
    }
    await loadCharts()
  } catch (error) {
    warn(error)
    await loadCharts().catch(warn)
  } finally {
    busy = false
    render()
  }
}

function setUpPointer() {
  let timer
  let longPressed = false
  const cancel = () => clearTimeout(timer)
  root.addEventListener('pointerdown', () => {
    longPressed = false
    cancel()
    timer = setTimeout(() => {
      longPressed = true
      client.call('ui.openConfigPanel').catch(warn)
    }, LONG_PRESS_MS)
  })
  root.addEventListener('pointerup', cancel)
  root.addEventListener('pointerleave', cancel)
  root.addEventListener('pointercancel', cancel)
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  root.addEventListener('click', (e) => {
    if (longPressed) {
      longPressed = false
      return
    }
    const tile = e.target instanceof Element ? e.target.closest('.tile') : null
    if (tile) tap(Number(tile.dataset.index))
  })
}

async function followDisplay() {
  if (!client.has('display')) return
  const apply = ({ panelOpacity, colorScheme }) => {
    document.documentElement.style.colorScheme = colorScheme === 'dark' ? 'dark' : 'light'
    if (typeof panelOpacity === 'number') {
      document.documentElement.style.setProperty('--card-alpha', `${Math.round(panelOpacity * 100)}%`)
    } else {
      document.documentElement.style.removeProperty('--card-alpha')
    }
  }
  try {
    apply(await client.call('display.get'))
    await client.subscribe(['display.changed'], (_name, state) => apply(state))
  } catch (error) {
    warn(error)
  }
}

function showMessage(text) {
  root.className = 'card n1 message'
  root.textContent = text
}

function warn(error) {
  console.warn('chart-quick-switcher:', error)
}
