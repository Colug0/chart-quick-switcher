// Neutral symbols an area can show above its label. Drawn here as plain
// outline SVG in the area's colour (currentColor); no brand logos, which
// would need each owner's permission and do not read at 20 px anyway.

const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`

export const SYMBOLS = {
  satellite: {
    title: 'Satellite',
    svg: svg(
      '<g transform="rotate(-45 12 12)">' +
        '<rect x="10" y="8.5" width="4" height="7" rx="1"/>' +
        '<rect x="1.5" y="9.5" width="6" height="5"/>' +
        '<rect x="16.5" y="9.5" width="6" height="5"/>' +
        '<path d="M7.5 12H10M14 12h2.5"/>' +
        '</g>'
    )
  },
  nautical: {
    title: 'Nautical chart',
    svg: svg('<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 11h8"/><path d="M5 14a7 7 0 0 0 14 0"/>')
  },
  map: {
    title: 'Map',
    svg: svg('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>')
  },
  globe: {
    title: 'Globe',
    svg: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>')
  },
  weather: {
    title: 'Weather',
    svg: svg('<path d="M7 17a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 8.5a4.25 4.25 0 0 1 0 8.5z"/><path d="M9 20v1M13 20v1"/>')
  },
  waves: {
    title: 'Sea',
    svg: svg(
      '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>' +
        '<path d="M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>' +
        '<path d="M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>'
    )
  }
}

export const SYMBOL_IDS = Object.keys(SYMBOLS)
