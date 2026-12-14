import * as T from 'three'
import { decal } from '../geometry.js'

// A screened pool of color, with hand-set speed lines and four-point glints.
// This sits behind the solid, depth-tested case. It never shows through a wall.
export function flare(color, gear = false) {
  const map = decal(384, 320, c => {
    c.translate(192, 160)
    c.rotate(-.095)
    const ink = '#080e19', paper = '#fff4cb'
    function fill(points, tint, width = 4) {
      c.beginPath()
      for (const [x,y] of points) c.lineTo(x,y)
      c.closePath()
      c.fillStyle = tint
      c.strokeStyle = ink
      c.lineWidth = width
      c.lineJoin = 'round'
      c.stroke()
      c.fill()
    }
    for (let x=-160;x<160;x+=10) for (let y=-130;y<135;y+=10) {
      const r = 4.8*(1-Math.hypot(x/177,y/148)**3)
      if (r<.6) continue
      c.beginPath()
      c.arc(x,y,r,0,Math.PI*2)
      c.fillStyle = color
      c.fill()
    }
    const ring = [[-174,-44],[-98,-44],[-136,-117],[-64,-78],[-72,-118],[-14,-92],[33,-144],
      [49,-88],[118,-119],[102,-66],[176,-82],[122,-23],[170,-18],[119,15],[179,65],[98,56],
      [115,108],[52,80],[32,130],[9,85],[-74,116],[-58,78],[-150,94],[-99,44],[-179,25],[-121,3]]
    fill(ring, color, 10)
    fill(ring.map(([x,y])=>[x*.77,y*.76]), ink)
    for (const [x,y,r] of [[130,-91,27],[-145,73,21],[161,-111,11]]) {
      fill([[x,y-r],[x+r*.26,y-r*.19],[x+r*.8,y],[x+r*.22,y+r*.19],[x,y+r],[x-r*.22,y+r*.19],
        [x-r*.8,y],[x-r*.22,y-r*.19]],paper,3)
    }
    if (gear) {
      c.fillStyle=paper
      c.font='168px Brush'
      c.textAlign='center'
      c.fillText('!',0,61)
    }
  })
  return new T.SpriteMaterial({map,depthWrite:false})
}
