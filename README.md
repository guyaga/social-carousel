# social-carousel

A Claude Code skill that makes **social media carousels** for Instagram, LinkedIn, Facebook and Threads,
in three formats:

1. **Images only**, including the **seamless panorama**: one wide picture whose lines and shapes run across
   the slide borders, cut into slides that flow into each other when people swipe.
2. **Images mixed with video slides**: a slide that starts as the exact still and comes alive, or your own clip.
3. **One long reel** (1080x1920) that travels across the whole panorama.

It checks its own work (the slides glue back into the original to the pixel, plus a seam contact sheet),
and hands the result to the [social-media-publisher](https://github.com/guyaga/10d10s-day07-social-media)
skill when you want to post or schedule it.

![A 4-slide seamless panorama: the cut lines are dashed](docs/panorama-preview-strip.png)

![Seam check: each slide, and a zoom of every cut](docs/panorama-contact-sheet.png)

## What you need

| | |
|---|---|
| Claude Code | any plan |
| Node.js 18+ | https://nodejs.org |
| ffmpeg | only for video slides and reels (`winget install ffmpeg` / `brew install ffmpeg`) |
| Gemini API key | optional, for AI backgrounds and slides (Nano Banana 3, about $0.05 per image). Free key: https://aistudio.google.com/apikey |
| OpenAI API key | optional, for GPT Image 2.5 instead |

**Cost:** code-drawn panoramas, cutting, previews, video slides and reels are free.
An AI background for a whole panorama is one image (about $0.05-0.07). Classic AI slides are about $0.05 each.

## Install: paste this into Claude Code

```
Install the social-carousel skill from https://github.com/guyaga/social-carousel into
~/.claude/skills/social-carousel (git clone, or git pull if it is already there), run npm install
in that folder, then run "node ~/.claude/skills/social-carousel/setup.mjs" and tell me what it says.
```

One-line installers:

```powershell
iwr https://raw.githubusercontent.com/guyaga/social-carousel/main/install.ps1 | iex     # Windows
```
```bash
curl -fsSL https://raw.githubusercontent.com/guyaga/social-carousel/main/install.sh | bash   # Mac / Linux
```

Manual:

```bash
git clone https://github.com/guyaga/social-carousel ~/.claude/skills/social-carousel
cd ~/.claude/skills/social-carousel && npm install && node setup.mjs
```

Already installed an older version? `git pull` then `npm install` (new packages were added).

Set an image key if you want AI images:

```bash
export GEMINI_API_KEY=...          # Mac / Linux
$env:GEMINI_API_KEY="..."          # Windows PowerShell
```

## First things to ask

```
Make me a 4-slide seamless panorama carousel about waking up early. Free version, no AI.
```
```
Make a 5-slide seamless carousel about our new coffee blend, with an AI background of one long
coffee bar scene, in my brand colours. Show me the preview strip first.
```
```
Turn that carousel into a reel with music.mp3, and make slide 3 a video slide.
```
```
I made a 4320x1350 design in Canva: cut it into 4 Instagram slides and check the seams.
```
```
Schedule the carousel on Instagram for Sunday 10:00 with this caption.
```
(The last one uses the social-media-publisher skill, which always shows a preview and asks first.)

## What you get

```
~/carousels/<name>-<date>/
  slide-01.png ... slide-04.png   1080x1350 each, ready to post
  slide-03.mp4                    video slide (if asked)
  reel.mp4                        1080x1920 (if asked)
  panorama.png                    the whole wide canvas
  preview-strip.png               the panorama small, with the cut lines
  contact-sheet.png               the slides one by one + a zoom of every seam
  check.json                      the pixel check and seam numbers
  panorama.json                   the design; edit it and re-run with --spec
  post-command.txt                the command to post it with social-media-publisher
```

## Files

| File | What it does |
|---|---|
| `panorama.mjs` | Seamless panorama: build, cut, check, preview, video slides, reel |
| `cli.mjs` | Classic AI carousel: hook + 5 points + CTA, one AI image per slide |
| `setup.mjs` | Setup check with next steps |
| `lib/` | Panorama engine, video, image models, brand loading |
| `references/` | Panorama spec, the three formats, design rules, where the seamless method comes from |

Pairs with [brand-kit](https://github.com/guyaga/brand-kit) (your colours and logo in one place)
and [social-media-publisher](https://github.com/guyaga/10d10s-day07-social-media) (post and schedule).

MIT license.
