import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const LOGO_PATH = path.join(ROOT, "public", "logo.png");
const ICONS_DIR = path.join(ROOT, "public", "icons");
const FAVICON_32_PATH = path.join(ROOT, "public", "favicon-32x32.png");
const FAVICON_ICO_PATH = path.join(ROOT, "public", "favicon.ico");

/**
 * Pack PNG image buffers into a standard multi-resolution .ico file.
 */
function createIcoBuffer(entries) {
  const count = entries.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + count * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICON
  header.writeUInt16LE(count, 4); // Image count

  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, buffer } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir.writeUInt8(size >= 256 ? 0 : size, 0); // Width (0 = 256)
    dir.writeUInt8(size >= 256 ? 0 : size, 1); // Height
    dir.writeUInt8(0, 2); // Color palette count
    dir.writeUInt8(0, 3); // Reserved
    dir.writeUInt16LE(1, 4); // Color planes
    dir.writeUInt16LE(32, 6); // Bits per pixel
    dir.writeUInt32LE(buffer.length, 8); // Image data size
    dir.writeUInt32LE(offset, 12); // Offset in file
    dirBuffers.push(dir);
    dataBuffers.push(buffer);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

async function createPaddedIcon(trimmedPng, size, ratio, background) {
  const innerSize = Math.max(1, Math.round(size * ratio));
  const resized = await sharp(trimmedPng)
    .resize({
      width: innerSize,
      height: innerSize,
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background,
    },
  })
    .composite([{ input: resized, gravity: "center" }])
    .png()
    .toBuffer();
}

async function main() {
  if (!fs.existsSync(LOGO_PATH)) {
    throw new Error(`Missing source logo: ${LOGO_PATH}`);
  }

  fs.mkdirSync(ICONS_DIR, { recursive: true });

  const trimmedBuffer = await sharp(LOGO_PATH)
    .ensureAlpha()
    .trim()
    .png()
    .toBuffer();

  const meta = await sharp(trimmedBuffer).metadata();
  console.log(`Trimmed logo size: ${meta.width}x${meta.height}`);

  // Sample average rich green pixel from logo for theme reference
  const { data: rawPixels, info } = await sharp(trimmedBuffer)
    .resize(64, 64, { fit: "inside" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let gCount = 0;
  for (let i = 0; i < rawPixels.length; i += info.channels) {
    const r = rawPixels[i];
    const g = rawPixels[i + 1];
    const b = rawPixels[i + 2];
    const a = info.channels === 4 ? rawPixels[i + 3] : 255;
    if (a > 200 && g > r + 30 && g > b + 30) {
      rSum += r;
      gSum += g;
      bSum += b;
      gCount++;
    }
  }
  if (gCount > 0) {
    const toHex = (n) => Math.round(n).toString(16).padStart(2, "0");
    console.log(
      `Sampled logo green: #${toHex(rSum / gCount)}${toHex(gSum / gCount)}${toHex(bSum / gCount)}`
    );
  }

  const whiteBg = { r: 255, g: 255, b: 255, alpha: 1 };
  const transparentBg = { r: 0, g: 0, b: 0, alpha: 0 };

  // 12% margin each side -> ~76% inner width
  const icon192 = await createPaddedIcon(trimmedBuffer, 192, 0.76, whiteBg);
  const icon512 = await createPaddedIcon(trimmedBuffer, 512, 0.76, whiteBg);
  // Maskable safe zone: 60% width on white background
  const iconMaskable512 = await createPaddedIcon(
    trimmedBuffer,
    512,
    0.6,
    whiteBg
  );
  const appleTouch180 = await createPaddedIcon(
    trimmedBuffer,
    180,
    0.76,
    whiteBg
  );

  // Favicons (transparent square with ~6% breathing room)
  const favicon32 = await createPaddedIcon(
    trimmedBuffer,
    32,
    0.88,
    transparentBg
  );
  const favicon16 = await createPaddedIcon(
    trimmedBuffer,
    16,
    0.88,
    transparentBg
  );
  const faviconIco = createIcoBuffer([
    { size: 16, buffer: favicon16 },
    { size: 32, buffer: favicon32 },
  ]);

  fs.writeFileSync(path.join(ICONS_DIR, "icon-192.png"), icon192);
  fs.writeFileSync(path.join(ICONS_DIR, "icon-512.png"), icon512);
  fs.writeFileSync(
    path.join(ICONS_DIR, "icon-maskable-512.png"),
    iconMaskable512
  );
  fs.writeFileSync(
    path.join(ICONS_DIR, "apple-touch-icon.png"),
    appleTouch180
  );
  fs.writeFileSync(FAVICON_32_PATH, favicon32);
  fs.writeFileSync(FAVICON_ICO_PATH, faviconIco);

  console.log("Generated icons:");
  console.log(" - public/icons/icon-192.png");
  console.log(" - public/icons/icon-512.png");
  console.log(" - public/icons/icon-maskable-512.png");
  console.log(" - public/icons/apple-touch-icon.png");
  console.log(" - public/favicon-32x32.png");
  console.log(" - public/favicon.ico");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
