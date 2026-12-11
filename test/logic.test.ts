import { describe, expect, it } from 'vitest'
import { autoColor, autoLetter, describeTiles, MAX_LABEL, normalizeConfig, planTap } from '../public/logic.js'
import { SYMBOL_IDS, SYMBOLS } from '../public/symbols.js'

type Chart = { id: string; name: string; visible: boolean }

const charts = (visible: string[]): Chart[] =>
  ['osm', 'sea', 'harbour', 'sat', 'depth'].map((id) => ({ id, name: `${id} chart`, visible: visible.includes(id) }))

const config = (over: Record<string, unknown> = {}) =>
  normalizeConfig({
    areas: 2,
    mode: 'add',
    select: 'one',
    tiles: [{ chartId: 'sea' }, { chartId: 'harbour' }],
    ...over
  })

describe('normalizeConfig', () => {
  it('fills defaults for an empty state', () => {
    const c = normalizeConfig(undefined)
    expect(c).toMatchObject({ areas: 1, mode: 'add', select: 'one' })
    expect(c.tiles).toHaveLength(4)
    expect(c.tiles[0]).toEqual({ chartId: null, letter: null, icon: null, color: null })
  })

  it('drops values it does not know', () => {
    const c = normalizeConfig({
      areas: 3,
      mode: 'x',
      select: 'y',
      tiles: [{ chartId: '', letter: '  ', icon: 'google-logo', color: 'red' }]
    })
    expect(c).toMatchObject({ areas: 1, mode: 'add', select: 'one' })
    expect(c.tiles[0]).toEqual({ chartId: null, letter: null, icon: null, color: null })
  })

  it('keeps a label of at most four characters, a known symbol and a hex colour', () => {
    expect(MAX_LABEL).toBe(4)
    const c = normalizeConfig({ tiles: [{ chartId: 'a', letter: ' Esri Sat ', icon: 'satellite', color: '#AABBCC' }] })
    expect(c.tiles[0]).toEqual({ chartId: 'a', letter: 'Esri', icon: 'satellite', color: '#aabbcc' })
  })

  it('counts characters as the user sees them', () => {
    expect(normalizeConfig({ tiles: [{ letter: 'Öl⚓ab' }] }).tiles[0].letter).toBe('Öl⚓a')
  })

  it('counts a letter with a combining accent as one character', () => {
    const e = 'é'
    expect(normalizeConfig({ tiles: [{ letter: e.repeat(5) }] }).tiles[0].letter).toBe(e.repeat(4))
  })

  it('keeps a two-letter label stored before labels grew to four', () => {
    expect(normalizeConfig({ tiles: [{ chartId: 'a', letter: 'Ab' }] }).tiles[0].letter).toBe('Ab')
  })
})

describe('autoLetter and autoColor', () => {
  it('takes the first letter or digit of the name', () => {
    expect(autoLetter('noaa 123')).toBe('N')
    expect(autoLetter('— 5 Hafen')).toBe('5')
    expect(autoLetter('ölkarte')).toBe('Ö')
    expect(autoLetter('')).toBe('?')
  })

  it('gives each area its own colour', () => {
    expect(new Set([0, 1, 2, 3].map(autoColor)).size).toBe(4)
  })
})

describe('describeTiles', () => {
  it('shows only the configured number of areas, active when the chart is on', () => {
    const tiles = describeTiles(config(), charts(['harbour']))
    expect(tiles).toHaveLength(2)
    expect(tiles.map((t: { active: boolean }) => t.active)).toEqual([false, true])
    expect(tiles[0]).toMatchObject({ letter: 'S', name: 'sea chart', color: autoColor(0) })
  })

  it('marks an area whose chart is gone', () => {
    const [tile] = describeTiles(config({ tiles: [{ chartId: 'gone' }] }), charts([]))
    expect(tile).toMatchObject({ missing: true, chartId: null, active: false })
  })

  it('shows only the typed label under a symbol', () => {
    const tiles = describeTiles(
      config({ tiles: [{ chartId: 'sea', icon: 'satellite' }, { chartId: 'harbour', icon: 'nautical', letter: 'Nav' }] }),
      charts([])
    )
    expect(tiles.map((t: { icon: string; letter: string }) => [t.icon, t.letter])).toEqual([
      ['satellite', ''],
      ['nautical', 'Nav']
    ])
  })

  it('uses the letter and colour the user set', () => {
    const [tile] = describeTiles(config({ tiles: [{ chartId: 'sea', letter: 'K', color: '#112233' }] }), charts([]))
    expect(tile).toMatchObject({ letter: 'K', color: '#112233' })
  })
})

describe('planTap, one at a time, other charts left on', () => {
  it('turns the chart on and remembers what was on before', () => {
    expect(planTap(config(), charts(['osm']), 0, null)).toEqual({ show: ['sea'], hide: [], restore: ['osm'] })
  })

  it('switches from one area to the other', () => {
    expect(planTap(config(), charts(['osm', 'sea']), 1, ['osm'])).toEqual({
      show: ['harbour'],
      hide: ['sea'],
      restore: ['osm']
    })
  })

  it('brings back the charts from before when the active area is tapped again', () => {
    expect(planTap(config(), charts(['osm', 'sea', 'sat']), 0, ['osm', 'depth'])).toEqual({
      show: ['depth'],
      hide: ['sea', 'sat'],
      restore: null
    })
  })

  it('only turns the chart off when nothing was remembered', () => {
    expect(planTap(config(), charts(['osm', 'sea']), 0, null)).toEqual({ show: [], hide: ['sea'], restore: null })
  })

  it('leaves out remembered charts that no longer exist', () => {
    expect(planTap(config(), charts(['sea']), 0, ['osm', 'gone'])).toEqual({
      show: ['osm'],
      hide: ['sea'],
      restore: null
    })
  })

  it('makes an area the only active one when several are on', () => {
    expect(planTap(config(), charts(['osm', 'sea', 'harbour']), 0, ['osm'])).toEqual({
      show: [],
      hide: ['harbour'],
      restore: ['osm']
    })
  })
})

describe('planTap, other charts turned off', () => {
  const exclusive = config({ mode: 'exclusive' })

  it('leaves only the chosen chart on', () => {
    expect(planTap(exclusive, charts(['osm', 'sat']), 0, null)).toEqual({
      show: ['sea'],
      hide: ['osm', 'sat'],
      restore: ['osm', 'sat']
    })
  })

  it('restores the charts from before', () => {
    expect(planTap(exclusive, charts(['sea']), 0, ['osm', 'sat'])).toEqual({
      show: ['osm', 'sat'],
      hide: ['sea'],
      restore: null
    })
  })

  it('keeps the charts of all active areas with several areas allowed', () => {
    const many = config({ mode: 'exclusive', select: 'many' })
    expect(planTap(many, charts(['sea']), 1, ['osm'])).toEqual({ show: ['harbour'], hide: [], restore: ['osm'] })
  })

  it('turns charts the user switched on by hand off again', () => {
    expect(planTap(exclusive, charts(['sea', 'sat']), 1, ['osm'])).toEqual({
      show: ['harbour'],
      hide: ['sea', 'sat'],
      restore: ['osm']
    })
  })
})

describe('planTap, several areas at a time', () => {
  const many = config({ select: 'many' })

  it('adds an area without touching the others', () => {
    expect(planTap(many, charts(['osm', 'sea']), 1, ['osm'])).toEqual({ show: ['harbour'], hide: [], restore: ['osm'] })
  })

  it('turns one of several active areas off', () => {
    expect(planTap(many, charts(['osm', 'sea', 'harbour']), 0, ['osm'])).toEqual({
      show: [],
      hide: ['sea'],
      restore: ['osm']
    })
  })

  it('restores when the last active area goes off', () => {
    expect(planTap(many, charts(['harbour']), 1, ['osm'])).toEqual({ show: ['osm'], hide: ['harbour'], restore: null })
  })
})

describe('planTap, edge cases', () => {
  it('does nothing for an area without a chart', () => {
    expect(planTap(config({ tiles: [] }), charts([]), 0, null)).toBeNull()
  })

  it('ignores areas beyond the configured count', () => {
    expect(planTap(config({ areas: 1 }), charts([]), 1, null)).toBeNull()
  })

  it('keeps the remembered charts when the active area was removed', () => {
    const fewer = config({ areas: 1 })
    expect(planTap(fewer, charts(['harbour']), 0, ['osm'])).toMatchObject({ show: ['sea'], restore: ['osm'] })
    expect(planTap(fewer, charts(['sea', 'harbour']), 0, ['osm'])).toEqual({
      show: ['osm'],
      hide: ['sea', 'harbour'],
      restore: null
    })
  })

  it('treats two areas with the same chart as one', () => {
    const same = config({ tiles: [{ chartId: 'sea' }, { chartId: 'sea' }] })
    expect(planTap(same, charts(['sea']), 1, ['osm'])).toEqual({ show: ['osm'], hide: ['sea'], restore: null })
  })
})

describe('symbols', () => {
  it('draws every symbol as an outline in the area colour', () => {
    expect(SYMBOL_IDS.length).toBeGreaterThan(3)
    for (const id of SYMBOL_IDS) {
      const { svg, title } = (SYMBOLS as Record<string, { svg: string; title: string }>)[id]!
      expect(title).toBeTruthy()
      expect(svg).toMatch(/^<svg viewBox="0 0 24 24"/)
      expect(svg).toContain('stroke="currentColor"')
      expect(svg).toContain('aria-hidden="true"')
    }
  })
})
