# Pictures and video slides (paid, only when the user asks)

Default is design only: no key, no cost. When the user asks for pictures or video, offer them, show the price
list, and run the paid step only after a clear yes.

```bash
node "$SKILL/carousel.mjs" media deck.json          # price list, nothing is sent
node "$SKILL/carousel.mjs" media deck.json --yes    # make them, then build
```
Every generated file is kept in `<out>/media/` with its prompt; `media/manifest.json` records what exists and
what it cost, so running it again never pays twice. Change a slide's `image.prompt` to make that one again.

## Generated pictures
```json
"media": {
  "model": "nano",                  // nano = Nano Banana 3 (GEMINI_API_KEY, default) | gpt = GPT Image 2.5 (OPENAI_API_KEY)
  "size": "2K",                     // 1K | 2K | 4K
  "subject": "a woman barista in her thirties, short dark curly hair, dark green apron",
  "subjectRef": "me.jpg",           // optional photo of the real person or product to keep
  "style": "..."                    // optional: replaces the look's picture style
},
"slides": [ { "role": "cover", "title": "...", "image": { "prompt": "what happens in the picture", "subject": true } } ]
```
- The look adds its own picture style (editorial film photo, poster studio light, collage cut-out...).
- The prompt is told the picture box's shape and where the words will sit ("keep the lower 40% calm, faces in the
  upper part"), because the layout is measured before anything is generated.
- One subject across slides: the first `subject: true` picture (or `subjectRef`) becomes the reference image for
  every later subject picture.
- After the build, Gemini Helium finds faces, hands and products in each picture slide. If words cover a face the
  slide flips once (words to the other end) and is checked again. See `check-sheet.jpg`.
- Prices (Dec 2026): Nano Banana 3 about $0.06 at 2K, $0.12 at 4K; GPT Image 2.5 about $0.17 at high quality.

## Video slides (3-6 s)
```json
{ "role": "point", "image": { "prompt": "...", "subject": true },
  "video": { "prompt": "she keeps pouring; steam rises; she looks up", "seconds": 4 } }
```
- Made from the slide's own picture (image-to-video) through the shared video runner in `video/` (copied from the
  seedance skill): Seedance 2.6 Flash by default; `"model": "seedance-2.6"` or `"kling-4.5"` per slide or in
  `media.video`. The cheapest connected provider is used (Pika, fal, Higgsfield); the price is shown first.
- About $0.33-0.36 for 4 s at 720p on Pika (Seedance 2.6 Flash), about $0.81 on fal.
- The clip plays inside the slide's picture box; the look's words and graphics stay on top, graded with the same
  colour grade as the stills (a 3D LUT made from the look). By default it plays forward then backward
  (`loop: "boomerang"`), so Instagram's endless loop has no jump.
- Free option: `"video": "motion"` makes a slow push-in of the picture only.
- Check one video slide with Gemini Helium (about $0.01): `node carousel.mjs check-video out/post/02.mp4`.

## The user's own photos and clips
`"image": "photos/shop.jpg"` and `"video": "clips/pour.mp4"` (paths relative to the deck). The skill crops them to
the picture box (around `focus`, or the most interesting part), normalises the levels and applies the look's
grade, so they match the designed slides. A clip's first frame is used as the slide's still.

## What Instagram accepts (checked on every build, `post/`)
- Images: JPEG, sRGB, 8 MB max, 4:5 to 1.91:1; every item in the first item's shape (here 1080x1350).
- Video items: MP4, H.264 (or HEVC), yuv420p, 23-60 fps, max 1920 px wide, max 25 Mbps, AAC max 48 kHz,
  moov atom first, 3-60 s. The skill writes H.264 High, 30 fps, closed GOP, silent AAC 48 kHz, faststart.
- 2-20 items; some schedulers post only 10.
- `node carousel.mjs igcheck <folder>` checks any folder of finished files.
Source: Meta's Instagram Graph API media reference, checked 29.12.2026.
