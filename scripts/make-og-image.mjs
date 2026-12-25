// يولّد public/og-image.png (1200×630): الشعار على ورق الدفتر.
// node scripts/make-og-image.mjs
import { createReadStream, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const W = 1200;
const H = 630;
const PAPER = [0xfa, 0xf4, 0xe6]; // palette.paper
const LOGO_HEIGHT = 470;

const logo = await new Promise((resolve, reject) =>
  createReadStream('assets/logo.png').pipe(new PNG()).on('parsed', function () { resolve(this); }).on('error', reject),
);

const scale = LOGO_HEIGHT / logo.height;
const tw = Math.round(logo.width * scale);
const th = LOGO_HEIGHT;
const out = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i += 1) {
  out.data[i * 4] = PAPER[0];
  out.data[i * 4 + 1] = PAPER[1];
  out.data[i * 4 + 2] = PAPER[2];
  out.data[i * 4 + 3] = 255;
}

const ox = Math.round((W - tw) / 2);
const oy = Math.round((H - th) / 2);
// متوسط المساحة: تصغير نظيف بلا تعرّج، بألفا مضروبة مسبقاً.
for (let y = 0; y < th; y += 1) {
  for (let x = 0; x < tw; x += 1) {
    const x0 = Math.floor(x / scale);
    const x1 = Math.max(x0 + 1, Math.min(logo.width, Math.floor((x + 1) / scale)));
    const y0 = Math.floor(y / scale);
    const y1 = Math.max(y0 + 1, Math.min(logo.height, Math.floor((y + 1) / scale)));
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let sy = y0; sy < y1; sy += 1) {
      for (let sx = x0; sx < x1; sx += 1) {
        const p = (sy * logo.width + sx) * 4;
        const al = logo.data[p + 3] / 255;
        r += logo.data[p] * al; g += logo.data[p + 1] * al; b += logo.data[p + 2] * al; a += al; n += 1;
      }
    }
    const cover = a / n;
    if (cover <= 0) continue;
    const o = ((oy + y) * W + ox + x) * 4;
    const cr = r / a, cg = g / a, cb = b / a;
    out.data[o] = Math.round(cr * cover + PAPER[0] * (1 - cover));
    out.data[o + 1] = Math.round(cg * cover + PAPER[1] * (1 - cover));
    out.data[o + 2] = Math.round(cb * cover + PAPER[2] * (1 - cover));
  }
}
writeFileSync('public/og-image.png', PNG.sync.write(out));
console.log(`public/og-image.png ${W}x${H}, logo ${tw}x${th}`);
