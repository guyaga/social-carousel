// 3-slide preview strips (cover, a build slide, the call to action) for every look, in Hebrew and English.
// Uses the sample guide decks; give --image to show how a picture is cropped and colour-matched in each look.
import * as fs from "node:fs";
import * as path from "node:path";
import { tmpdir } from "node:os";
import sharp from "sharp";
import { LOOKS } from "./stage.mjs";
import { build } from "./build.mjs";

const MIDDLE = { editorial: "point", poster: "point", photo: "point", data: "stat", collage: "point", minimal: "stat" };

export async function previews({ out, image = null, skillDir, only = null }) {
  fs.mkdirSync(out, { recursive: true });
  const work = fs.mkdtempSync(path.join(tmpdir(), "carousel-previews-"));
  for (const id of Object.keys(LOOKS).filter((k) => !only || only.split(",").includes(k))) {
    for (const lang of ["he", "en"]) {
      const sample = JSON.parse(fs.readFileSync(path.join(skillDir, "examples", `guide-${lang}.json`), "utf8"));
      const mid = sample.slides.find((s) => s.role === MIDDLE[id]);
      const slides = [structuredClone(sample.slides[0]), structuredClone(mid), structuredClone(sample.slides.at(-1))];
      const img = image ? path.resolve(image) : null;
      if (img) {
        if (id !== "data" && id !== "minimal") slides[0].image = img;
        if (id === "photo" || id === "editorial") slides[1].image = img, slides[1].focus = "50% 65%";
        if (id === "photo") slides[2].image = img;
      }
      const deck = { ...sample, look: id, brand: path.join(skillDir, "examples", "demo-brand.json"), useLogo: false, slides };
      const df = path.join(work, `${id}-${lang}.json`);
      fs.writeFileSync(df, JSON.stringify(deck, null, 2));
      const dir = path.join(work, `${id}-${lang}`);
      await build(df, { out: dir, skillDir, faces: false, log: () => {} });
      const tiles = await Promise.all([1, 2, 3].map((i) => sharp(path.join(dir, `slide-0${i}.png`)).resize(540, 675).png().toBuffer()));
      const f = path.join(out, `${id}-${lang}.jpg`);
      await sharp({ create: { width: 540 * 3 + 2 * 12, height: 675, channels: 3, background: "#ffffff" } })
        .composite(tiles.map((t, k) => ({ input: t, left: k * 552, top: 0 }))).jpeg({ quality: 84, mozjpeg: true }).toFile(f);
      console.log(`  ${path.basename(f)}`);
    }
  }
  fs.rmSync(work, { recursive: true, force: true });
}
