# whisper-normalizer-widget

An iPhone Home Screen and Lock Screen widget that shows PyPI downloads of
[whisper-normalizer](https://github.com/kurianbenoy/whisper_normalizer).
It runs inside the Claude app and was built with Claude.

Read the story behind it, with screenshots:
[I built an Apple Widget - for tracking whisper-normalizer downloads](https://kurianbenoy.org/posts/2026/claude-widgets.html)

## What it shows

- Downloads for the latest day, the last 7 days, the last 30 days and all time
- The change against the period before, as a count and a percentage
- Charts with real axes: daily and weekly bars with a moving average, 30-day bars, and a running total
- A week-by-week diff in the extra large size
- Numbers in the Indian system: K, L (lakh), Cr (crore)

| Size | Content |
| --- | --- |
| Small | Latest day, its change, last 28 days as bars |
| Medium | Latest day, last 28 days, and all four ranges |
| Large | One chart, with buttons to switch between the ranges |
| Extra large | Large, plus the weekly diff |
| Lock Screen | Circular, rectangular and inline versions |

## Files

- `widget.js`: the whole widget (data loading, charts, layout)
- `widget.json`: its name, the original request, allowed hosts and refresh interval

## Use it

This is not a standalone app. `widget.js` uses the Claude app's widget runtime,
which provides `VStack`, `Text`, `Path`, `fetch` and the rest.

1. You need an iPhone or iPad with iOS 26.4 or later and a current Claude app.
2. Start a chat in the app, attach `widget.js` and `widget.json`, and ask Claude to make a Home Screen widget from them.

### Track another package

In `widget.js`, replace `whisper-normalizer` in the constants at the top
(`PKG`, `PAGE`, `DAILY`, `TOTAL`) with your package's name on PyPI.

## Data

- Daily counts, up to the last 181 days, mirrors included: [PyPI Stats](https://pypistats.org)
- All-time total: ClickHouse's public PyPI dataset, the one behind [ClickPy](https://clickpy.clickhouse.com/dashboard/whisper-normalizer)

Neither needs an API key. `demo` in the ClickHouse address is its public read-only user.
The widget asks for new data every 6 hours.

## License

[MIT](LICENSE)
