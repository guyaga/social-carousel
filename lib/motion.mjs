// Video formats for carousels (needs ffmpeg on PATH).
//  - slideToVideo: a still slide becomes a 1080x1350 MP4 that starts on the exact still and slowly pushes in,
//    so the first frame (what people see while swiping) still lines up with its neighbours.
//  - fitClip: any clip (for example an AI video made from the slide as its first frame) cropped to 1080x1350.
//  - panoramaReel: one long 1080x1920 reel that travels across the whole panorama, pausing on each slide.
import { spawn, spawnSync } from "node:child_process";
import sharp from "sharp";

export function hasFfmpeg() {
  return spawnSync("ffmpeg", ["-version"], { encoding: "utf8" }).status === 0;
}

function run(args) {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${(r.stderr || "").slice(0, 400)}`);
}

export function slideToVideo(png, out, { seconds = 5, zoom = 0.06, fps = 30 } = {}) {
  const frames = Math.round(seconds * fps);
  run(["-loop", "1", "-i", png, "-vf",
    `scale=2160:2700,zoompan=z='1+${zoom}*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1350:fps=${fps},format=yuv420p`,
    "-frames:v", String(frames), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-movflags", "+faststart", "-an", out]);
  return out;
}

export function fitClip(clip, out, { seconds } = {}) {
  run(["-i", clip, ...(seconds ? ["-t", String(seconds)] : []), "-vf",
    "scale=1080:1350:force_original_aspect_ratio=increase,crop=1080:1350,format=yuv420p",
    "-c:v", "libx264", "-crf", "18", "-c:a", "aac", "-movflags", "+faststart", out]);
  return out;
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Panorama -> vertical reel (1080x1920). The panorama runs through the middle at full size, so each pause
// shows exactly one slide; above and below is a soft blurred copy of the same scene. The window holds on
// every slide, then glides to the next one.
export async function panoramaReel(canvasPng, out, { slides, hold = 1.6, move = 1.2, fps = 30, audio = null } = {}) {
  const FH = 1920, VW = 1080;
  const meta = await sharp(canvasPng).metadata();
  const CW = meta.width, CH = meta.height, top = Math.round((FH - CH) / 2);
  const sharpRaw = await sharp(canvasPng).removeAlpha().raw().toBuffer();
  const s = FH / CH, BW = Math.round(CW * s);
  const blurRaw = await sharp(canvasPng).resize(BW, FH).blur(40).modulate({ brightness: 0.55 }).removeAlpha().raw().toBuffer();
  const stops = Array.from({ length: slides }, (_, i) => Math.min(CW - VW, i * Math.round(CW / slides)));
  const plan = [];
  for (let i = 0; i < slides; i++) {
    for (let f = 0; f < Math.round(hold * fps); f++) plan.push(stops[i]);
    const m = Math.round(move * fps);
    if (i < slides - 1) for (let f = 1; f <= m; f++) plan.push(Math.round(stops[i] + (stops[i + 1] - stops[i]) * ease(f / m)));
  }
  const args = ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${VW}x${FH}`, "-r", String(fps), "-i", "-"];
  if (audio) args.push("-i", audio, "-shortest", "-c:a", "aac");
  args.push("-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out);
  const ff = spawn("ffmpeg", args, { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
  for (const x of plan) {
    const frame = Buffer.allocUnsafe(VW * FH * 3);
    const bx = Math.max(0, Math.min(BW - VW, Math.round((x + VW / 2) * s - VW / 2)));
    for (let y = 0; y < FH; y++) {
      if (y >= top && y < top + CH) sharpRaw.copy(frame, y * VW * 3, ((y - top) * CW + x) * 3, ((y - top) * CW + x + VW) * 3);
      else blurRaw.copy(frame, y * VW * 3, (y * BW + bx) * 3, (y * BW + bx + VW) * 3);
    }
    if (!ff.stdin.write(frame)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await done;
  return { out, seconds: +(plan.length / fps).toFixed(1) };
}
