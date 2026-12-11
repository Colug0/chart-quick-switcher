// The switching rules of the widget, without DOM or bus, so they can be tested
// on their own. Charts come from the host's `chart.list`:
// { id, name, visible }.

import { SYMBOL_IDS } from './symbols.js'

export const AREA_COUNTS = [1, 2, 4]
export const MAX_AREAS = 4
/** Fits under a symbol in one of four areas at 11 px. */
export const MAX_LABEL = 4
export const PALETTE = ['#1e88e5', '#e53935', '#43a047', '#fb8c00']

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null

/** The characters as the user sees them: "é" from e and a combining accent is one. */
export function graphemes(text) {
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : [...text]
}

/** At most MAX_LABEL characters, counted as the user sees them. */
export function cleanLabel(value) {
  if (typeof value !== 'string') return null
  const chars = graphemes(value.trim()).slice(0, MAX_LABEL).join('')
  return chars || null
}

/**
 * A complete configuration from whatever the instance state holds.
 * mode:   'add' leaves charts outside the widget alone; 'exclusive' turns
 *         off every chart except those of the active areas.
 * select: 'one' keeps one area active; 'many' toggles each area by itself.
 */
export function normalizeConfig(raw) {
  const c = raw && typeof raw === 'object' ? raw : {}
  const tiles = []
  for (let i = 0; i < MAX_AREAS; i++) {
    const t = Array.isArray(c.tiles) && c.tiles[i] && typeof c.tiles[i] === 'object' ? c.tiles[i] : {}
    tiles.push({
      chartId: typeof t.chartId === 'string' && t.chartId ? t.chartId : null,
      // `letter` is the label, kept under its first name so stored settings stay valid.
      letter: cleanLabel(t.letter),
      icon: SYMBOL_IDS.includes(t.icon) ? t.icon : null,
      color: typeof t.color === 'string' && /^#[0-9a-f]{6}$/i.test(t.color) ? t.color.toLowerCase() : null
    })
  }
  return {
    areas: AREA_COUNTS.includes(c.areas) ? c.areas : 1,
    mode: c.mode === 'exclusive' ? 'exclusive' : 'add',
    select: c.select === 'many' ? 'many' : 'one',
    tiles
  }
}

/** The first letter or digit of a chart name, upper case. */
export function autoLetter(name) {
  const m = /[\p{L}\p{N}]/u.exec(String(name ?? ''))
  return m ? m[0].toUpperCase() : '?'
}

export function autoColor(index) {
  return PALETTE[index % PALETTE.length]
}

/**
 * What each shown area displays. An area is active while its chart is on.
 * With a symbol the label is only what the user typed; without one it falls
 * back to the chart's first letter.
 */
export function describeTiles(config, charts) {
  const byId = new Map(charts.map((c) => [c.id, c]))
  return config.tiles.slice(0, config.areas).map((t, index) => {
    const chart = t.chartId ? byId.get(t.chartId) : undefined
    return {
      index,
      chartId: chart ? chart.id : null,
      name: chart ? chart.name : t.chartId ? 'Chart not available' : 'No chart chosen',
      icon: t.icon,
      letter: t.icon ? (t.letter ?? '') : (t.letter ?? (chart ? autoLetter(chart.name) : '–')),
      color: t.color ?? autoColor(index),
      active: !!chart && !!chart.visible,
      missing: !!t.chartId && !chart
    }
  })
}

/**
 * The charts to show and hide when area `index` is tapped.
 *
 * `restore` is the list of charts that were on before the first area was
 * chosen; it is taken when an area turns on while none is active, and put
 * back when the last active area is tapped off. Returns the new `restore`
 * with the change, or null when the area has no chart.
 */
export function planTap(config, charts, index, restore) {
  const tiles = describeTiles(config, charts)
  const tile = tiles[index]
  if (!tile || !tile.chartId) return null

  const target = tile.chartId
  const known = new Set(charts.map((c) => c.id))
  const visible = new Set(charts.filter((c) => c.visible).map((c) => c.id))
  const widgetCharts = new Set(tiles.filter((t) => t.chartId).map((t) => t.chartId))
  const activeCharts = new Set(tiles.filter((t) => t.active).map((t) => t.chartId))
  const othersActive = [...activeCharts].filter((id) => id !== target)

  let next
  let nextRestore = Array.isArray(restore) ? restore : null

  if (tile.active && othersActive.length === 0) {
    // The last active area goes off: back to the charts from before.
    next = nextRestore ? new Set(nextRestore.filter((id) => known.has(id))) : without(visible, target)
    next.delete(target)
    nextRestore = null
  } else if (tile.active && config.select === 'many') {
    next = without(visible, target)
  } else {
    // Keep a state already remembered: no area may look active only because
    // its area was removed or its chart was switched off elsewhere.
    if (activeCharts.size === 0 && !nextRestore) nextRestore = [...visible]
    const keep = config.select === 'one' ? new Set([target]) : new Set([...othersActive, target])
    if (config.mode === 'exclusive') {
      next = keep
    } else {
      next = new Set(visible)
      for (const id of widgetCharts) if (!keep.has(id)) next.delete(id)
      next.add(target)
    }
  }

  return {
    show: [...next].filter((id) => !visible.has(id)),
    hide: [...visible].filter((id) => !next.has(id)),
    restore: nextRestore
  }
}

function without(set, id) {
  const copy = new Set(set)
  copy.delete(id)
  return copy
}
