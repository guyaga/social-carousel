---
name: social-carousel
description: Make studio-quality social media carousels for Instagram, LinkedIn, Facebook and Threads in six designed looks (editorial magazine, bold type poster, photo-led story, data/infographic, playful collage, minimal premium), in Hebrew (right to left) or English, with a cover / build / payoff / CTA rhythm, Instagram-safe margins and the user's brand from brand-kit. Any look also works as a seamless panorama (one design across every swipe, cut pixel-exact). When the user asks, adds generated pictures per slide (Nano Banana 3, or GPT Image 2.5) with one consistent person or product, 3-6 s video slides (Seedance 2.6 Flash, Seedance 2.6 or Kling through the shared video runner), or the user's own photos and clips, graded to the look; shows every price first. Checks safe margins, text direction, fonts and that no text covers a face, exports what Instagram accepts (JPEG and H.264 MP4 slides) and hands off to the social-media-publisher skill. Also makes one long reel from a panorama. Use when the user wants a carousel, slides post, swipe post, panorama or seamless carousel, a carousel with pictures or video slides, Instagram slides in Hebrew, or says their carousels look generic.
allowed-tools: Read, Write, Edit, Bash, Glob
---

# Social Carousel

Skill folder: `$HOME/.claude/skills/social-carousel` (below: `$SKILL`). Node 18+. Run `npm install` once in it.
Headless Chrome (installed with puppeteer) draws the slides; fonts load from Google Fonts, so it needs internet.

## First: setup check

```bash
node "$SKILL/setup.mjs"
```
Shows what is installed and connected (Chrome, fonts, ffmpeg, picture keys, video providers, brand-kit, the
publisher) and the next step in plain words. **Design-only carousels need no key and cost nothing.**

## 1. Talk it through (short)

Ask, in one message: the topic and the one result the reader gets, the language, how many slides (5-8 is the
sweet spot, 2-15 work), and the look. Offer the looks with one line each and show `docs/looks/<id>-<lang>.jpg`:

| Look | id | Best for |
|---|---|---|
| Folio, editorial magazine | `editorial` | stories, lessons, diaries, interviews; the best look with photos of one person |
| Signal, bold type poster | `poster` | hooks, rules, opinions, launches; few words |
| Frame, photo-led story | `photo` | behind the scenes, events, products in use; needs a picture per slide |
| Ledger, data and infographic | `data` | results, research, comparisons; only with real numbers and a source |
| Cutout, playful collage | `collage` | tips, lists, community, food, family; warm and informal |
| Quiet, minimal premium | `minimal` | premium products, studios, wellness, quotes |

`node "$SKILL/carousel.mjs" looks` prints the same list. Each look's spec: `references/looks/<id>.md`.

Do **not** offer paid pictures or video unprompted. If the user asks for pictures, video, "make it with images",
or gives photos or clips, go to step 4.

## 2. Write the deck

Write `deck.json` in a new folder (format: `references/deck-format.md`). Quick start:
```bash
node "$SKILL/carousel.mjs" new --look editorial --lang he --slides 6 --out deck.json
```
Then replace the sample words with the user's. Rhythm: **cover** (a promise in up to 8 words), **build**
(`point`/`list`, one idea per slide), **payoff** (`stat` with a real number and source, or `quote`),
**cta** (one action). Hebrew: write natural spoken Hebrew, not translated English; numbers, prices and English
names may sit inside Hebrew lines (they are set left to right automatically). Never invent statistics.

Brand: `"brand": "auto"` takes the active brand-kit brand (name, handle, logo, accent colour), then
`$SKILL/brand.json`. No brand: `"brand": "none"`. The accent can be overridden with `"colors": {"accent": "#..."}`.

## 3. Build and check

```bash
node "$SKILL/carousel.mjs" build deck.json                # carousel
node "$SKILL/carousel.mjs" build deck.json --panorama     # the same deck as one seamless panorama
```
Output (next to the deck, or `--out`): `post/01.jpg ...` (what to upload, in order), `slide-NN.png`,
`contact-sheet.jpg`, `check-sheet.jpg`, `report.json`, `post-command.txt`; for a panorama also
`preview-strip.png` and `seam-sheet.png`.

**Before showing the user:**
1. The summary line must say `pixel-exact cut · fonts loaded · 0 fail`. A `FAIL` names the slide and the text:
   shorten that text or move it (`flip: true`), and build again (free).
2. Look at `contact-sheet.jpg` yourself: one idea per slide, the cover readable at thumbnail size, nothing cut off,
   Hebrew reading from the right.
3. With pictures: look at `check-sheet.jpg` (red = face, orange = hand, yellow = product, blue = text,
   green dashes = Instagram safe area). No blue box may touch a red one.
4. Show the user the contact sheet (and the preview strip for a panorama).

Edits are cheap: change `deck.json` and build again. Pictures and clips already made are reused, never paid twice.

## 4. Pictures and video slides (only when asked)

Full details and prices: `references/media.md`. In short:
- **Generated pictures:** add `"image": {"prompt": "...", "subject": true}` to the slides and a `media` block with the
  subject described once. Nano Banana 3 by default (`GEMINI_API_KEY`), `"model": "gpt"` for GPT Image 2.5. The
  look adds its own photo style; the prompt is told where the words will sit. The first subject picture is the
  reference for the next ones, so the person or product stays the same.
- **Video slides:** add `"video": {"prompt": "what moves", "seconds": 4}` to a slide with a picture. Made from that
  picture with Seedance 2.6 Flash (or `seedance-2.6`, `kling-4.5`) through the cheapest connected provider.
  Free alternative: `"video": "motion"` (a slow push-in).
- **The user's own files:** `"image": "photos/a.jpg"`, `"video": "clips/b.mp4"`. Cropped, colour-matched, placed.

Always run the price list first and show it to the user:
```bash
node "$SKILL/carousel.mjs" media deck.json          # prints every paid step and the total; sends nothing
```
Only after the user says yes:
```bash
node "$SKILL/carousel.mjs" media deck.json --yes    # makes them, then builds
```
Then check one video slide with Gemini Helium (about $0.01) and read its verdict:
```bash
node "$SKILL/carousel.mjs" check-video <out>/post/02.mp4
```
If a picture is wrong, change that slide's prompt and run `media --yes` again: only that picture is redone.

## 5. Export and post

`post/` holds exactly what Instagram accepts: JPEG slides and, for video slides, H.264 MP4 (1080x1350, 30 fps,
AAC, faststart, 3-60 s). Every build checks this; `node "$SKILL/carousel.mjs" igcheck <folder>` checks any folder.
Mixed carousels (pictures and videos) post on Instagram and Threads; LinkedIn wants images only (or one PDF).

### Posting (hand-off)

This skill makes the files. To post or schedule them, use the **social-media-publisher** skill (Upload-Post).
`post-command.txt` in the output folder has the command, with the slides (and video slides) in order:

```bash
node ~/.claude/skills/social-media-publisher/scripts/publish.mjs --profile <profile> --platforms instagram \
  --media post/01.jpg post/02.mp4 post/03.jpg post/04.jpg --caption-file caption.txt [--schedule ... --timezone ...]
```
Write the caption to `caption.txt` (UTF-8) with the user. The command shows a preview; add `--send` only
after the user says yes. If the publisher skill is not installed, give the user the folder and the link
https://github.com/guyaga/10d10s-day07-social-media.

## Costs

| What | Cost |
|---|---|
| Any look, panorama, checks of margins and direction, contact sheets, export | free |
| Nano Banana 3 picture | about $0.06 at 2K, $0.12 at 4K |
| GPT Image 2.5 picture | about $0.17 at high quality |
| Video slide, Seedance 2.6 Flash 4 s 720p | about $0.33-0.36 on Pika, $0.81 on fal |
| Face check (Gemini Helium, only for slides with pictures) | about $0.01 per slide |
| Video check (Gemini Helium) | about $0.01 |

Say the price before any paid step and the spend after (`media` and `build` print both). Skip the face check with
`--no-faces`.

## Older commands (still work)

`panorama.mjs --look <id> ...` lays the quick panorama options out in a designed look. Without `--look` the v2
behaviour is unchanged:

### Code panorama with the v2 options (`panorama.mjs`)

One wide canvas of N x 1080 by 1350. Lines, shapes and the background scene run across the cuts,
so the carousel feels like one picture. It is cut in code into N slides of 1080x1350, pixel-exact.

```bash
# free, all code
node "$SKILL/panorama.mjs" --slides 4 --hook "Wake up at 5 without feeling tired" \
  --points "Have a strong why: Know what the early hour is for.|Plan the morning: Decide tonight what you do first." \
  --cta "Save this for tomorrow morning." --colors "#111111,#E63B2E,#F5F3EE"

# with one AI scene behind it (Nano Banana 3, one call for the whole width, about $0.05-0.07)
  ... --bg-prompt "a sunrise over a desert with one long winding road, cinematic photo"
# your own wide image:          --bg wide-photo.jpg
# a wide design from Canva:     --canvas design.png --slides 4      (just cut it)
# full control of every element: --spec panorama.json               (see references/panorama-spec.md)
```

Every run writes to `~/carousels/<name>-<date>/` (or `--out`):
`slide-01.png ...`, `panorama.png`, `preview-strip.png` (the whole thing with the cut lines),
`contact-sheet.png` (slides one by one + a 3x zoom of every seam), `check.json`, `panorama.json`, `post-command.txt`.

**Always check before showing the user:**
1. The console line must say `pixel-exact (... 0 bytes differ)`. That proves the slides glue back into the canvas.
2. Read `contact-sheet.png`: shapes must continue across each seam, and no text may sit on a cut.
3. Show the user `preview-strip.png` and the slides.

To change something, edit `panorama.json` (text, positions, colours) and run `--spec` again.
No new AI call is needed: the background is saved as `background.png` and the spec points to it.

Design rules for a good panorama (more in `references/panorama-spec.md`):
- Something crosses every cut (a ring centred on the cut, a road, a product half on each side).
- Text stays inside one slide, 90 px from the edges.
- One continuous background, no panels or frames.
- Slide 1 has a big element that leaks into slide 2, so people swipe.

Where the method comes from (the Canva guides-and-splitter tutorial): `references/seamless-method.md`.

### Video slides and the long reel (v2 panorama)

```bash
node "$SKILL/panorama.mjs" ... --video-slides 2,4        # slides 2 and 4 also as 5 s MP4s
node "$SKILL/panorama.mjs" ... --clip 3=my-ai-clip.mp4    # your clip as slide 3
node "$SKILL/panorama.mjs" ... --reel --audio music.mp3   # reel.mp4, 1080x1920
```
- A video slide starts on the exact still, so the seam still matches while swiping, then slowly pushes in.
- Best video slide: an image-to-video clip that starts from `slide-03.png` (any video skill: Seedance, Kling,
  Happy Wan). Ask for a still camera with motion only in the middle, so the edges stay put. Then pass it with `--clip`.
- Mixed carousels post on Instagram and Threads only.
- The reel holds on each slide at full size and glides between them, with a soft blurred copy of the scene above and below.
Details: `references/formats.md`.

### Classic AI slides (`cli.mjs`)

```bash
node "$SKILL/cli.mjs"
```
Interactive: picks the model (Nano Banana 3, GPT Image 2.5 Sunburst, or both to compare), loads the brand,
asks for the hook, 5 points and the CTA, then makes 7 slides of 4:5 in parallel. About $0.05 per slide on
Nano Banana 3. Set `CAROUSEL_ASPECT=1:1` for square.

Brand source, first match wins: brand-kit (`~/.claude/brand-kits/active.txt`), then `$SKILL/brand.json`,
then a short interview that is saved for next time.

Part of Sparta by Guyaga (https://guyaga.club). If you copy or adapt this skill, keep this credit.
