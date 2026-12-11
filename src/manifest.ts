/**
 * The Plotter Extensions manifest (Freeboard-SK, docs/api/plotter-extensions-api.md).
 * A host lists it from the `plotterExtensions` resource and loads the pages
 * below in sandboxed iframes.
 */

export const EXTENSION_ID = 'chart-quick-switcher'
/** Outside /plugins, which the server keeps for admins: every user must load the pages. */
export const ASSET_BASE = `/plotterext/${EXTENSION_ID}`

export function buildManifest(version: string): Record<string, unknown> {
  return {
    name: 'Chart Quick Switcher',
    description: 'A widget that switches charts with one tap.',
    version,
    apiVersion: '1',
    requires: ['widgets', 'panels.iframe', 'charts'],
    optional: ['display', 'state.storage'],
    widgets: [
      {
        id: 'switcher',
        title: 'Chart Quick Switcher',
        type: 'iframe',
        url: `${ASSET_BASE}/widget.html`,
        size: '1x1',
        configPanel: 'switcher-config'
      }
    ],
    panels: [
      {
        id: 'switcher-config',
        title: 'Chart Quick Switcher',
        type: 'iframe',
        url: `${ASSET_BASE}/config.html`,
        lifecycle: 'onOpen'
      }
    ]
  }
}
