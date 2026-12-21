// Génère les icônes PNG de l'appli (sans dépendance) : hublot blanc sur fond bleu.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const BLUE = [37, 99, 235]
const WHITE = [255, 255, 255]
const LIGHT = [147, 180, 255]

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const SS = 4
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let acc = [0, 0, 0, 0]
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = pixel((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size)
        const a = c[3] ?? 255
        acc[0] += c[0] * a; acc[1] += c[1] * a; acc[2] += c[2] * a; acc[3] += a
      }
      const o = y * (size * 4 + 1) + 1 + x * 4
      const A = acc[3] / (SS * SS)
      raw[o] = acc[3] ? Math.round(acc[0] / acc[3]) : 0
      raw[o + 1] = acc[3] ? Math.round(acc[1] / acc[3]) : 0
      raw[o + 2] = acc[3] ? Math.round(acc[2] / acc[3]) : 0
      raw[o + 3] = Math.round(A)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

const inRounded = (u, v, r, inset = 0) => {
  const lo = inset, hi = 1 - inset
  if (u < lo || u > hi || v < lo || v > hi) return false
  const cx = Math.min(Math.max(u, lo + r), hi - r), cy = Math.min(Math.max(v, lo + r), hi - r)
  return (u - cx) ** 2 + (v - cy) ** 2 <= r * r
}
// Motif : hublot (anneau) + eau (demi-disque clair) + petit voyant
function glyph(u, v, scale = 1) {
  const cx = 0.5, cy = 0.54
  const d = Math.hypot((u - cx) / scale, (v - cy) / scale)
  if (Math.hypot((u - (0.5 - 0.2 * scale)) / scale, (v - (0.54 - 0.29 * scale)) / scale) < 0.035) return WHITE
  if (d < 0.27 && d > 0.205) return WHITE
  if (d <= 0.205 && v > cy + 0.02 * scale + Math.sin((u - cx) / scale * 18) * 0.025 * scale) return LIGHT
  return null
}

const full = (u, v) => glyph(u, v) ?? BLUE
const rounded = (u, v) => (inRounded(u, v, 0.22) ? glyph(u, v) ?? BLUE : [0, 0, 0, 0])
const maskable = (u, v) => glyph(u, v, 0.78) ?? BLUE
const badge = (u, v) => { const g = glyph(u, v, 1.25); return g ? [255, 255, 255, 255] : [0, 0, 0, 0] }

mkdirSync('public/icons', { recursive: true })
writeFileSync('public/icons/icon-192.png', png(192, rounded))
writeFileSync('public/icons/icon-512.png', png(512, rounded))
writeFileSync('public/icons/maskable-512.png', png(512, maskable))
writeFileSync('public/icons/apple-touch-icon.png', png(180, full))
writeFileSync('public/icons/badge-96.png', png(96, badge))
writeFileSync('public/icons/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#2563EB"/><circle cx="32" cy="34.5" r="15.2" fill="none" stroke="#fff" stroke-width="4.2"/><path d="M19.5 36 q3.2 -3 6.3 0 t6.3 0 t6.3 0 t6.3 0 v1 a13 13 0 0 1 -25.2 0z" fill="#93B4FF"/><circle cx="19.2" cy="16" r="2.3" fill="#fff"/></svg>`)
console.log('icons ok')
