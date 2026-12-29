# Three carousel formats

## 1. Images only
Standard carousel or seamless panorama. 2-20 slides of 1080x1350 (Instagram's 4:5).
- `node cli.mjs`: AI-designed slides (hook, 5 points, CTA), one image call per slide.
- `node panorama.mjs ...`: one wide canvas cut into slides that flow into each other.

## 2. Images mixed with video slides
Instagram and Threads accept photos and videos in the same carousel (up to 20 items).
- `--video-slides 2,4`: those slides become 5 s MP4s. Frame one is the exact still, then a slow push-in,
  so the cut still lines up while people swipe, and the slide comes alive once it is on screen.
- `--clip 3=my-clip.mp4`: your own clip as slide 3, cropped to 1080x1350.
  Best result: make an AI video **from that slide's PNG as the first frame** (image-to-video in Seedance,
  Kling, Happy Wan or any video skill you have). Its first frame then matches the panorama exactly.
  Keep the edges calm in the prompt ("camera still, only the centre moves") so the seams hold.
- Keep video slides short (3-8 s). Put the hook on a still slide 1.

## 3. One long reel
`--reel` turns the panorama into a 1080x1920 MP4. The panorama runs through the middle at full size,
the frame pauses on each slide and glides to the next, with a soft blurred copy of the scene above and below.
Add `--audio music.mp3` for a soundtrack (it ends when the shorter one ends).
Post it as a Reel or TikTok, and the slides as a carousel: the same design, two posts.

## Posting
Every run writes `post-command.txt` with a ready command for the social-media-publisher skill
(Upload-Post). It shows a preview first and posts only after a clear yes. The media order follows
the slides, with video slides in place.
