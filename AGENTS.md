# singgah: guide for AI agents

A static page of trip options (trains, buses, shuttles, flights) published on GitHub Pages. There is no build step: `index.html` fetches `data/trips.json` at load and renders it.

## Files

- `index.html`: the whole app (render, filters, URL state).
- `data/trips.json`: every trip. This is the only file to change for content.
- `README.md`: human notes.

## data/trips.json

Top level is `{"trips": [trip, ...]}`. A trip:

- `id`: string, used in `?trip=<id>`.
- `title`: shown in the trip menu.
- `event`: `name`, `place`, `date` (`YYYY-MM-DD`), `start`, `end` (`HH:MM`, WIB). For a trip with no event (a fare board), set `date`, `start` and `end` to `null` and give `when` (a line shown instead of the date) and `note`.
- `event.windowNote` (optional): shown under the event, for example when sources disagree on the hours.
- `status`, `book` (fallback booking URL), `sources` (`[{label,url}]`), `tips` (list of strings, kept for context, not rendered).
- `legs`: the table rows.
- `combos`: which buy links each row shows.

A leg:

- `id`, `dir` (`out` or `back`), `train` (the row title), `class`, `from`, `to`
- `depDate`, `arrDate` (`YYYY-MM-DD`), `dep`, `arr` (`HH:MM`)
- `price` (integer rupiah, or `null`), `priceMax` (optional, when the row covers several classes)
- `priceNote` (where the price and availability came from, with the date and time of the check), `note`
- `mode`: `train`, `bus`, `shuttle` or `flight`
- `verified`: `true` only if a live listing was read for that exact date; otherwise `false`
- optional: `soldOut`, `variants` (`[{from,to,dep,arr,note}]`, merged pickup/drop-off/time rows), `airline` (brand name), `bufMin` (override the buffer)

A combo is `{id, name, legs: [leg ids], note, buy: [{label,url}], buyNote}`. A row shows the buy links of the first combo whose `legs` contains its id.

Optional Jogja blocks: `jogjaMap` (venue label for the schematic) and `lastMile` (`{title, intro, items:[{label,text}], taxi}`).

## Rules

- Public timetable and fare information only. No tickets, booking references, traveller names or any personal detail.
- `verified: true` only when a live listing was read that day; name the source, date and time in `priceNote`. Anything older stays `verified: false` and the row carries an "unverified" badge. Never present an estimate as checked.
- Fares are integers in rupiah. Keep times as 24h `HH:MM` and dates as `YYYY-MM-DD`: the filter compares them as strings against the event.
- Event fit: a going row must arrive at least 90 minutes before `event.start` (150 for flights); a return must leave at least 60 minutes after `event.end` (120 for flights). A trip with `date: null` filters nothing.
- When sources give different hours for an event, use the widest window (earliest start, latest end) and say so in `event.windowNote`.
- The page is deliberately minimal. Change data, not layout or controls, unless the change was asked for.

## Add a trip

1. Copy an existing trip in `data/trips.json`; change `id`, `title` and `event`.
2. Replace `legs` with the new rows, and `combos` so every leg id sits in a combo that carries its buy links.
3. Add a `sources` entry for every page you read.

## Check it

- `python3 -m http.server` in the repo, then open `http://localhost:8000/?trip=<id>`.
- `python3 -c "import json;json.load(open('data/trips.json'))"` must pass.
- At 390px wide: the chooser lists the trip, picking it renders rows, the direction buttons, transport and airline checkboxes work, and Back returns to the chooser.
- Live: `https://vanipy.com/singgah/?trip=<id>` after GitHub Pages publishes.
