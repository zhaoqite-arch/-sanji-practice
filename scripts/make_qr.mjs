// Generate the scan-to-open QR code PNG and verify it with two independent decoders.
// Usage: node scripts/make_qr.mjs [url] [outfile]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { QRCodeReader, RGBLuminanceSource, BinaryBitmap, HybridBinarizer, DecodeHintType } from '@zxing/library';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'https://zhaoqite-arch.github.io/sanji-practice/';
const out = path.resolve(ROOT, process.argv[3] || 'qr/sanji-sanyan-qr.png');
fs.mkdirSync(path.dirname(out), { recursive: true });

await QRCode.toFile(out, url, {
  type: 'png',
  errorCorrectionLevel: 'M',
  margin: 4,
  width: 1080,
  color: { dark: '#102c31ff', light: '#ffffffff' },
});

const buf = fs.readFileSync(out);
const png = PNG.sync.read(buf);
const pixels = new Uint8ClampedArray(png.data.buffer, png.data.byteOffset, png.data.length);

const jsqr = jsQR(pixels, png.width, png.height);
const gray = new Uint8ClampedArray(png.width * png.height);
for (let i = 0; i < gray.length; i++) {
  const o = i * 4;
  gray[i] = Math.round((png.data[o] + 2 * png.data[o + 1] + png.data[o + 2]) / 4);
}
const zxingReader = new QRCodeReader();
let zxingText = null;
try {
  const zxing = zxingReader.decode(
    new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray, png.width, png.height))),
    new Map([[DecodeHintType.TRY_HARDER, true]]),
  );
  zxingText = zxing.getText();
} catch (e) { zxingText = null; }

const result = {
  url,
  file: path.relative(ROOT, out).replace(/\\/g, '/'),
  width: png.width,
  height: png.height,
  bytes: buf.length,
  sha256: crypto.createHash('sha256').update(buf).digest('hex'),
  decoders: {
    jsQR: jsqr ? { ok: jsqr.data === url, text: jsqr.data } : { ok: false, text: null },
    zxing: { ok: zxingText === url, text: zxingText },
  },
};
fs.writeFileSync(out.replace(/\.png$/i, '') + '.verification.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
if (!result.decoders.jsQR.ok || !result.decoders.zxing.ok) {
  console.error('QR decode verification FAILED');
  process.exit(1);
}
console.log('QR verified by jsQR + ZXing: OK');
