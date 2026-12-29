# The deck file

One JSON file describes the carousel. Claude writes it from the conversation; the user can edit the words.

```json
{
  "look": "editorial",            // editorial | poster | photo | data | collage | minimal
  "lang": "he",                   // he (right to left) or en; guessed from the text if left out
  "mode": "carousel",             // or "panorama" (one design across every swipe); --panorama does the same
  "brand": "auto",                // auto = brand-kit, then brand.json in the skill folder; or "none",
                                  // a path to a brand.json, or { "name", "handle", "logo", "colors": { "accent" } }
  "useLogo": true,                // false = show the brand name instead of the logo
  "kicker": "Field notes",        // masthead line (editorial)
  "colors": { "accent": "#1F3BD1" },  // override any look colour: paper, ink, accent, accent2, ground, mute
  "grade": "editorial",           // override the picture grade: editorial duotone film clean riso soft none
  "media": { ... },               // only for generated pictures and clips, see media.md
  "panorama": { "image": "wide.jpg", "prompt": "...", "values": [3, 5, 4, 8, 9] },
  "slides": [ ... ]
}
```

## Slides
Every slide has a `role`. Default: first = `cover`, last = `cta`, the rest = `point`.

| role | fields |
|---|---|
| `cover` | `kicker`, `title`, `sub`, `image`, `video` |
| `point` | `kicker`, `title`, `body`, `image`, `video` (numbered automatically) |
| `list` | `title`, `items: []`, or `bars` in the data look |
| `stat` | `value` ("8", "73%", "₪129"), `label`, `body`, `source`, `bars: [{label, value}]`, `unit` |
| `quote` | `text`, `by` |
| `image` | `image`, `title`, `caption` (picture-led slide) |
| `cta` | `title`, `action`, then the brand signature |

Extra per slide: `focus: "50% 30%"` (where to crop a picture), `flip: true` (words to the other end),
`grade`, `seconds` (video slide length), `loop: "boomerang" | "none"`.

Text: `*word*` sets one word in the look's emphasis (use rarely); `\n` forces a line break. Numbers, prices and
times are set as fixed left-to-right runs in a face with clear digits, also inside Hebrew lines.

## Writing for the rhythm
- Cover: up to 8 words that promise one result. Build slides: one idea each, title up to 6 words, body one sentence.
- Put the strongest proof (a number, a quote, a photo) on the payoff slide just before the CTA.
- CTA: one action only (save, share, follow, comment a word).
- 5-8 slides is the sweet spot; 2-15 work here (Instagram allows 20).
