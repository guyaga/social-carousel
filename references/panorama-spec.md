# Panorama spec (panorama.json)

Every run writes `panorama.json` next to the slides. Edit it and run `node panorama.mjs --spec panorama.json`
to move things, change words or add shapes. The canvas is `slides x 1080` wide and `1350` tall.

```json
{
  "slides": 4,
  "background": { "type": "gradient", "colors": ["#111111", "#2f2f2f", "#111111"] },
  "elements": [
    { "type": "path", "d": "M 0 1080 C 900 900, 1500 1250, 4320 1000", "stroke": "#E63B2E", "strokeWidth": 26 },
    { "type": "circle", "x": 1080, "y": 1000, "r": 150, "stroke": "#E63B2E", "strokeWidth": 10 },
    { "type": "image", "path": "product.png", "x": 860, "y": 520, "w": 520, "h": 620 },
    { "type": "text", "slide": 1, "x": 96, "y": 150, "text": "Your hook", "size": 108, "maxWidth": 888, "color": "#F5F3EE", "weight": 900 }
  ]
}
```

| Background `type` | Fields |
|---|---|
| `color` | `color` |
| `gradient` | `colors` (left to right), `angle: "diagonal"` optional |
| `image` | `path` (any size; cropped to cover), `position` (`centre`, `left`, ...) |

| Element `type` | Fields |
|---|---|
| `text` | `text`, `x`, `y` (top), `size`, `weight`, `color`, `maxWidth` (wraps), `align` (`left`/`center`/`right`), `lineHeight`, `letterSpacing`, `opacity`, `font`. Hebrew/Arabic switch to right-to-left by themselves |
| `rect` | `x`, `y`, `w`, `h`, `r` (corner), `fill`, `stroke`, `strokeWidth`, `opacity` |
| `circle` | `x`, `y` (centre), `r`, `fill`, `stroke`, `strokeWidth`, `opacity` |
| `line` | `x`, `y`, `x2`, `y2`, `stroke`, `strokeWidth`, `dash` |
| `path` | `d` (SVG path), `fill`, `stroke`, `strokeWidth` |
| `image` | `path`, `x`, `y`, `w`, `h`, `fit` (`contain`/`cover`). Cut-outs with transparency look best |
| `svg` | `markup`: any raw SVG (gradients, masks, patterns) |

`"slide": n` makes `x`/`y` relative to that slide (handy for text). Without it, `x` is on the whole canvas,
so slide 2 starts at x = 1080, slide 3 at 2160, a cut sits at every multiple of 1080.
Elements are drawn in order: first is at the back.

## Rules that make it feel seamless
- Something must **cross every cut**: a line, a road, a body, a product, a ring centred on the cut (`x = k*1080`).
- Keep **text inside one slide**, at least 90 px from its edges. Text on a cut is unreadable when swiped.
- Put one big element half on slide 1 and half on slide 2. It is what makes people swipe.
- Same background through the whole canvas, no frames or panels per slide.
- The last slide closes the scene (the line ends, the object arrives) and holds the call to action.
