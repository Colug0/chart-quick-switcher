# Chart Quick Switcher

A widget for [Freeboard-SK](https://github.com/SignalK/freeboard-sk) that switches charts with one tap. Put it on the chart, give each of its areas a chart, and tap an area to bring that chart up.

- 1, 2 or 4 areas in one widget tile. Each area shows a short label, optionally under a symbol (satellite, nautical chart, map, globe, weather, sea), in its own colour; hover over it to see the chart's name.
- An area is lit while its chart is on, whoever switched it.
- **Other charts:** *Leave on* only switches the widget's own charts. *Turn off* turns off every chart except those of the active areas.
- **Areas active:** *One at a time* turns the other areas' charts off. *Several* toggles each area by itself.
- Tapping the last active area off brings back the charts that were on before you chose the first area.

Place the widget several times for several sets of charts; each placement has its own settings.

## Requirements

- Signal K server with Freeboard-SK 3.6 or later (Plotter Extensions with the `charts` capability).

## Installation

Install **chart-quick-switcher** from the Signal K App Store, then enable it under *Server → Plugin Config*. Reload Freeboard-SK.

## Setup

1. In Freeboard-SK, press and hold an empty widget cell on the chart and choose **Chart Quick Switcher**.
2. Press and hold the new widget to open its settings:
   - **Areas:** 1, 2 or 4.
   - **Other charts** and **Areas active:** see above.
   - For each area a chart, and optionally a label (up to four characters, such as `Esri` or `Nav`), a symbol and a colour. Without a label and symbol the widget shows the first letter of the chart's name; without a colour it picks one per area.
3. Tap an area to switch.

The settings are saved with your Freeboard-SK user settings. To remove the widget, press and hold it and choose *Remove*.

## Limits

In Freeboard-SK's split view the widget switches the main chart. When the second chart shows its own charts, the widget does not reach them.

## License

MIT
