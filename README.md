# social-carousel

A Claude Code skill that makes **social media carousels that look designed, not generated**, for Instagram,
LinkedIn, Facebook and Threads, in Hebrew (right to left) or English:

- **Six looks** a studio would make: editorial magazine, bold type poster, photo-led story, data and
  infographic, playful collage, minimal premium. Each has its own type system, a cover that stops the scroll,
  a cover / build / payoff / call-to-action rhythm, and a slot for your brand.
- **Seamless panorama** in any look: one design across every swipe, cut into slides to the pixel.
- **Pictures and video slides when you ask**: a generated picture per slide with the same person or product
  throughout (Nano Banana 3 or GPT Image 2.5), 3-6 s video slides (Seedance 2.6 Flash, Seedance 2.6 or Kling),
  or your own photos and clips, colour-matched to the look. Every paid step shows its price first.
- **Checks itself**: Instagram's safe margins, text direction, fonts, no words over faces, and video slides
  that meet Instagram's limits. Then hands off to the
  [social-media-publisher](https://github.com/guyaga/10d10s-day07-social-media) skill to post or schedule.

![The six looks, three slides each, in Hebrew and English](docs/looks/all-looks.jpg)

## At a glance

- **What it makes:** a designed social media carousel (1080x1350 slides, JPG/PNG, optional MP4 video slides) in Hebrew or English, exported in upload order with a contact sheet and a check report.
- **Good for:** Instagram, LinkedIn, Facebook and Threads carousels; a seamless panorama across every swipe; a photo-story from your own event photos; carousels with a generated picture of the same person or product on several slides.
- **Models and tools:** six HTML/CSS looks rendered by headless Chrome (puppeteer), Google Fonts. Optional: Nano Banana 3 or GPT Image 2.5 for pictures; Seedance 2.6 Flash, Seedance 2.6 or Kling for 3-6 s video slides (through fal, Higgsfield or Pika); Gemini for the face and video checks; ffmpeg for video slides.
- **What you need:** Node.js 18+ and `npm install` in the skill folder. Design-only carousels run with no key. Optional: `GEMINI_API_KEY` (free key at https://aistudio.google.com/apikey) or `OPENAI_API_KEY` for pictures; for video slides fal (`irm https://genmedia.sh/install.ps1 | iex` on Windows or `curl -fsSL https://genmedia.sh/install | sh`, then `genmedia setup`, or `FAL_KEY`), Higgsfield (`npm i -g @higgsfield/cli`, then `higgsfield auth login`) or a `PIKA_API_KEY`. `node setup.mjs` says what is connected.
- **Cost:** designed carousels, panoramas, checks and export are free. A picture is about $0.06, a 4 s video slide about $0.35, a face check about $0.01 per picture slide. The price is shown before anything is paid.
- **Time:** a few minutes for a design-only carousel (estimate); pictures and video slides add a few minutes each.
- **Works with:** brand-kit, social-media-publisher, nano-banano-pro, gpt2-image, seedance, kling.
- **Install:** Members: copy the install prompt from the skill's page at guyaga.club. Or by hand: `git clone https://github.com/guyaga/social-carousel ~/.claude/skills/social-carousel`, then `npm install` in that folder.

## What you need

| | |
|---|---|
| Claude Code | any plan |
| Node.js 18+ | https://nodejs.org |
| Internet | the looks load their fonts from Google Fonts |
| ffmpeg | only for video slides and reels (`winget install Gyan.FFmpeg` / `brew install ffmpeg`) |
| Gemini API key | optional: pictures (Nano Banana 3) and the face and video checks. Free key: https://aistudio.google.com/apikey |
| A video provider | optional, for video slides: fal (`genmedia` CLI), Higgsfield (CLI) or a Pika key. `setup.mjs` shows how |

**Cost:** designed carousels, panoramas, checks and export are free. A picture is about $0.06, a 4 s video
slide about $0.35, a face check about $0.01 per picture slide. The skill says the price before anything is paid.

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

Already installed an older version? `git pull` then `npm install` (puppeteer was added; it downloads Chrome once).

Keys go in a `.env` file in the skill folder (copy `.env.example`), or in your environment. They are never printed.

## First things to ask

```
Make me a 6-slide Instagram carousel in Hebrew about running a neighbourhood café. Show me the looks first.
```
```
Make a 5-slide English carousel, poster look, "Write hooks that stop the scroll". Design only, no AI.
```
```
Same carousel, but in the editorial look with a picture of our barista on slides 1, 2 and 4,
and make slide 2 a short video. Tell me the price first.
```
```
Here are 4 photos from our event (photos/). Make a photo-story carousel from them.
```
```
Make it a seamless panorama in the collage look.
```
```
Schedule it on Instagram for Sunday 10:00 with this caption.
```
(The last one uses the social-media-publisher skill, which always shows a preview and asks first.)

## What you get

```
<your folder>/out/
  post/01.jpg, 02.mp4, ...   exactly what to upload, in order (checked against Instagram's limits)
  slide-01.png ...           1080x1350 stills
  contact-sheet.jpg          every slide (and frames of each video slide) on one sheet
  check-sheet.jpg            safe area, text boxes and faces drawn over each slide
  preview-strip.png          panorama only: the whole design with the cut lines
  seam-sheet.png             panorama only: a zoom of every cut
  media/                     generated pictures and clips, with their prompts and costs
  report.json                every check, and what was spent
  post-command.txt           the command to post it with social-media-publisher
```

## Files

| File | What it does |
|---|---|
| `carousel.mjs` | The main command: looks, new, build, media, check-video, igcheck, previews |
| `lib/looks/` | The six looks (HTML and CSS, rendered by headless Chrome) |
| `lib/build.mjs`, `lib/stage.mjs` | Render, check, cut, composite video slides, export |
| `lib/media.mjs`, `video/` | Paid pictures and clips (the video runner is shared with the seedance skill) |
| `panorama.mjs`, `cli.mjs` | The v2 commands, still working (`panorama.mjs --look <id>` uses the new looks) |
| `setup.mjs` | Setup check with next steps |
| `references/` | One spec per look, the deck format, pictures and video, Instagram limits, design notes |

Pairs with [brand-kit](https://github.com/guyaga/brand-kit) (your colours and logo in one place)
and [social-media-publisher](https://github.com/guyaga/10d10s-day07-social-media) (post and schedule).

MIT license.

---

Made by Guy Aga for **Sparta by Guyaga**, the Hebrew-first AI club at https://guyaga.club. Members get the step-by-step video for this skill, the courses, hourly AI news and the community.
