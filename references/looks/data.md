# Ledger: data and infographic (`data`)

**Idea:** a page from an analyst's notebook. Every claim gets its number, and every number is drawn to scale.

**Use for:** results, research, comparisons, rankings, before/after numbers, how-to with steps. Only with real numbers and their source.

## Type
| | Hebrew | English |
|---|---|---|
| Headlines | Secular One 72-104 px | Space Grotesk 700, tight |
| Reading text | Heebo 400, 36 px | Space Grotesk 400, 36 px |
| Big values | Secular One 420 px | Space Grotesk 700 |
| Labels, sources | Heebo 500, 21-26 px | Space Grotesk 500 |

## Colour
Squared paper `#F7F8FA` with a 54 px grid, navy ink `#0C1B33`, one accent (default `#2E5BFF` or the brand accent) for the highlighted bar and the progress rail.

## Rhythm
- **Cover:** chip, headline, a small bar chart (from `bars` or a rising default).
- **Build:** numbered chip, headline, text; `list` slides can be ranked bars.
- **Payoff:** a 420 px value, its label, bars drawn to scale (`bars: [{label, value}]`), and `source`.
- **CTA:** headline, the action on a solid chip, the brand signature.
A progress rail at the bottom of every slide shows how far through the carousel you are.

## Brand slot
Top line: brand name or logo at the start, "02/06" at the end. CTA: logo or name plus handle.

## Pictures
Clean studio product photo on a plain light background, framed with a 3 px ink border. Grade `clean`.

## Panorama
One sheet of squared paper and one line chart running through every slide along the bottom, with a marked point on every cut (`panorama.values` sets the line).

## Avoid
Invented numbers. A chart without a source. More than five bars.
