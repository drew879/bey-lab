# Bey Lab

A small web app for a set of six Beyblade X tops: what each stock top came with, a mix-and-match builder, fair fights between two builds, the tournament builds these parts can make, and a launch speed meter.

No build step. Everything the page needs is in `docs/`, and GitHub Pages serves that folder: every push to `main` goes live at https://drew879.github.io/bey-lab/ a minute or two later.

| Path | What it is |
| --- | --- |
| `docs/data.js` | The parts (box numbers, weights), tournament records, and the power and fairness maths |
| `docs/app.js`, `docs/style.css`, `docs/index.html` | The first four screens. The lists of fights and best builds are at the top of `app.js` |
| `docs/ear.js` | Turns sound into launch RPM: finds the bang of a launch, then the hum that slides down after it |
| `docs/speed.js` | The Speed screen: microphone, two players, launch history. Player names are typed on the page and stay in that browser |
| `docs/store.js` | Saved builds, battle scores and launch speeds. On GitHub Pages they stay in the browser; as a claude.ai page they use its shared database |
| `docs/img/` | The 18 part pictures, written by `tools/cut.py` from `photos/`, which is kept on the Mac and not in this repo |
| `test/` | `node --test` |

Try it locally: `python3 -m http.server 5188 --directory docs`, then open http://localhost:5188.

**Adding a new top:** put its box photo in `photos/`, add its three parts to `tools/cut.py` and `docs/data.js`, and run the tests. They fail if a listed "fair" fight is not fair or needs the same part twice.

**Launch speed needs the Hexa bit.** It hums once per turn; pointed bits are close to silent. Checked against one launch filmed at 240 fps on 2027-01-01 (6,165 RPM): the page read 6,090. Browsers only allow the microphone on https pages and localhost.

**Power is an estimate.** `base` in `data.js` reflects how often tournament players pick a part; `PAIR` and `BEATS` adjust for parts that suit each other and blades that counter each other. Records are from beywatch.gg, read 2026-12-25.
