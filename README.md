# singgah

a sortable options table for a trip (trains, buses, shuttles, flights), on github pages. phone-first. it is a reading aid, not a booking site: seats and fares are not checked live.

working on this with an AI agent? point it at AGENTS.md: the data fields, how to add a trip, the fare rules and how to check the page.

live site: https://vanipy.com/singgah/

trips so far: jakarta to kuala lumpur (a fare board with no event: sample weekend dates, nothing hidden by time), jakarta to jogja for PyJogja (sat 5 dec 2026, Garuda Spark Innovation Hub), jakarta to surabaya for SurabayaDev (sat 12 dec 2026), and jakarta to jogja for Bancakan JogjaDevs (sat 19 dec 2026, Universitas Teknologi Yogyakarta, Jombor Lor, Mlati). hides every option that is sold out, arrives too late for the start or leaves before the event ends (buffers: 90 min before start, 60 min after end; airport 150 and 120).

the home page asks you to pick a trip first; a `?trip=` link goes straight to one, and the pick goes into the URL.

when the sources give different hours for an event, the page uses the widest window (earliest start, latest end) and says so in `event.windowNote`. the direction opens on Going until the event starts, then on Return; a `?dir=` in the URL wins. the train, bus, shuttle and flight checkboxes are always visible.

## what is in the data

public timetable information only: train, class, stations, times and indicative fares, each with a note and a source link. nothing personal, no ticket or booking details.

- schedule: valid from 1 dec 2026, from detik and 168railway (links on the page).
- fares: indicative. Taksaka 34 is "Rp680k and up", Progo 300 about Rp330k from a 4 nov listing, Senja Utama about Rp590k. the Taksaka 31 return fare is an assumption (same as Taksaka 34). other fares were not found and show as n/a.
- added 25 Nov: Economy options (Progo, Fajar Utama Yogyakarta), more return trains (Progo 299, Senja Utama 195, Fajar Utama 197, Borobudur 77F/78F), and overnight bus, sleeper bus and travel shuttle legs. Combos D to H. Return fares for Progo 299, Senja Utama 195 and Fajar Utama 197 are assumptions (same as the going train).
- buy links on each table row: booking.kai.id for trains, tiket.com and Traveloka route pages for bus and shuttle. Each page was opened and matched the route on 25 Nov 2026. They are listings, not bookings; this site books nothing.
- bus and shuttle prices come from articles dated Feb to Aug 2026, not December, and departure times are typical or placeholders. Check the operator.
- Senja Utama Yogyakarta 196: arrival time not found.
- nothing was checked live. confirm seats and prices on https://booking.kai.id/ before relying on them.

## add another trip

edit `data/trips.json` and add an object to `trips` (copy the first one): `event`, `legs` (each with `dir` out/back, dates, times, price or null, note), and `combos` (lists of leg ids, which carry the buy links). optional: `event.when` and `event.note` for a trip with no date (a fare board: the page then filters nothing and shows every option), `event.windowNote` (shown under the event), `jogjaMap` (venue label for the Jogja schematic, `full: true` also shows the PyJogja last-mile lists), and `lastMile` (per-trip distances and taxi notes). the page picks it up in the trip menu, or open `?trip=<id>`. open a pull request or just edit.

## license

agpl-3.0. see LICENSE.

## Roadmap

- The trip page is measured in a browser: `tools/coverage.mjs` loads `index.html`, opens a trip, sorts a column twice, switches direction and opens another trip, then prints the ranges the page actually runs (168 of 240 today). The map and last-mile panels, the URL history handling and the missing-data branches are still unmeasured. [#1](https://github.com/irvan-putra/singgah/issues/1)

---

Built with AI assistance (Instinct and others). Not everything has been reviewed by Irvan.
- [#1 Coverage: measure the trip page in a real browser, and close the gap](https://github.com/irvan-putra/singgah/issues/1)
