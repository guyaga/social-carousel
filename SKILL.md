---
name: social-carousel
description: Make social media carousels for Instagram, LinkedIn, Facebook and Threads in three formats - images only, images mixed with video slides, or one long reel - including the seamless panorama carousel (one wide N x 1080 by 1350 canvas whose design crosses the slide borders, cut pixel-exact into slides that flow into each other when swiped, with a preview strip and a seam check). Backgrounds and slides from Nano Banana 3 or GPT Image, or pure code at no cost, on-brand via brand-kit. Hands the finished slides to the social-media-publisher skill to post or schedule. Use when the user wants a carousel, slides post, swipe post, panorama or seamless carousel, a carousel with video slides, a carousel turned into a reel, or to split a wide design into Instagram slides.
allowed-tools: Read, Write, Edit, Bash, Glob
---

# Social Carousel

Skill folder: `$HOME/.claude/skills/social-carousel` (below: `$SKILL`). Node 18+. Run `npm install` once in it.

## First: setup check

```bash
node "$SKILL/setup.mjs"
```
Shows Node, packages, ffmpeg, image keys, brand-kit and the publisher skill, and what to do next.
- Pure-code panoramas need no key and cost nothing.
- AI images: `GEMINI_API_KEY` (Nano Banana 3, about $0.05 per 2K image) or `OPENAI_API_KEY` (GPT Image 2.5 Sunburst).
- Video slides and reels need ffmpeg.

## Pick the format with the user

| Format | Command | Good for |
|---|---|---|
| Seamless panorama (images) | `panorama.mjs` | Stories, step-by-step, product journeys: anything that "travels" |
| Panorama with video slides | `panorama.mjs --video-slides 3` or `--clip 3=clip.mp4` | Waking people up mid-swipe |
| One long reel | `panorama.mjs --reel` | The same design as a Reel/TikTok |
| Classic AI slides | `cli.mjs` | Hook + 5 points + CTA, each slide a separate AI image |

Ask: topic, number of slides (4-7 is the sweet spot), the hook, the points, the call to action, brand colours,
background (code, AI scene or their image), and which formats. Write short copy: hook up to 8 words,
point titles up to 6, bodies one sentence. Rules: `references/carousel-design.md`.

## Seamless panorama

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

## Video slides and the long reel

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

## Classic AI slides

```bash
node "$SKILL/cli.mjs"
```
Interactive: picks the model (Nano Banana 3, GPT Image 2.5 Sunburst, or both to compare), loads the brand,
asks for the hook, 5 points and the CTA, then makes 7 slides of 4:5 in parallel. About $0.05 per slide on
Nano Banana 3. Set `CAROUSEL_ASPECT=1:1` for square.

Brand source, first match wins: brand-kit (`~/.claude/brand-kits/active.txt`), then `$SKILL/brand.json`,
then a short interview that is saved for next time.

## Posting (hand-off)

This skill makes the files. To post or schedule them, use the **social-media-publisher** skill (Upload-Post).
`post-command.txt` in the output folder has the command, with the slides (and video slides) in order:

```bash
node ~/.claude/skills/social-media-publisher/scripts/publish.mjs --profile <profile> --platforms instagram \
  --media slide-01.png slide-02.png slide-03.mp4 slide-04.png --caption-file caption.txt [--schedule ... --timezone ...]
```
Write the caption to `caption.txt` (UTF-8) with the user. The command shows a preview; add `--send` only
after the user says yes. If the publisher skill is not installed, give the user the folder and the link
https://github.com/guyaga/10d10s-day07-social-media.

## Costs

| What | Cost |
|---|---|
| Code panorama, cutting, previews, video slides, reel | free |
| Nano Banana 3 background (one per panorama) | about $0.05 at 2K, $0.11 at 4K |
| Classic AI slides | about $0.05 per slide (Nano Banana 3), more on GPT Image high |

Always say what a run will cost before an AI call, and what it cost after (the scripts print it).
