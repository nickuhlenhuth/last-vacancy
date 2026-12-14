import { bloodArt, paintSpray, spray, tileSize } from './blood.js'

const art = bloodArt()

function lens(g) {
  return {
    focal: Math.min(g.h * 0.87, g.w * 1.21),
    horizon: g.h * (g.w / g.h < 0.86 ? 0.514 : 0.538),
    aspect: Math.min(1, Math.max(0.54, g.w / g.h / 1.32)),
  }
}

// Invert the illustrated lot's projection at the hit cel's depth.
export function stain(g, view, x, y, kind) {
  const { focal, horizon, aspect } = lens(g)
  const s = focal / view.d
  const origin = {
    x: g.player.x + (x - g.shakeX - g.w / 2) / (s * aspect),
    y: Math.max(0.03, 1.26 + g.player.bob - (y - g.shakeY - horizon) / s),
    z: -view.a.z,
  }
  g.sprays.push(spray(origin, 0, kind, g.clock))
}

export function paintBlood(c, g, ground) {
  if (!g.sprays.length) return
  const { focal, horizon, aspect } = lens(g)
  function stroke(tile, x, y, z, width, dx, dy) {
    if ((tile === 3) !== ground) return
    const depth = -z - g.player.z
    if (depth < 0.42) return
    const s = focal / depth, w = width * s
    c.save()
    c.translate(g.w / 2 + (x - g.player.x) * s * aspect, horizon + (1.26 + g.player.bob - y) * s)
    if (ground) {
      c.scale(1, Math.min(0.55, 1.1 / depth))
      c.rotate(dx)
      c.drawImage(art, tile * tileSize, 0, tileSize, tileSize, -w / 2, -w * 0.4, w, w * 0.8)
    } else {
      c.rotate(Math.atan2(-dy, dx * aspect))
      const len = Math.hypot(dx * aspect, dy) * s
      c.drawImage(art, tile * tileSize, 0, tileSize, tileSize, -len - w / 2, -w / 2, len + w, w)
    }
    c.restore()
  }
  for (const burst of g.sprays) paintSpray(burst, g.clock, stroke)
}
