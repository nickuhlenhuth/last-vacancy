import { decal } from '../geometry.js'

const ink = '#091829', cream = '#fff0b2', mint = '#68ffde', gold = '#ffb634'

function spark(c, x, y, size, color) {
  c.beginPath()
  for (let i=0; i<16; i++) {
    const a=i*Math.PI/8, r=size*(i%2 ? .2 : i%4 ? .55 : 1)
    c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)
  }
  c.closePath()
  c.fillStyle=color
  c.fill()
}

export function marquee() {
  return decal(1024, 232, c => {
    c.translate(512,116)
    c.transform(1,0,-.14,1,0,0)
    c.fillStyle=ink
    c.fillRect(-427,-94,854,188)
    c.strokeStyle='#ff5031'
    c.lineWidth=10
    c.strokeRect(-418,-84,836,168)
    c.strokeStyle=cream
    c.lineWidth=3
    c.strokeRect(-418,-84,836,168)
    c.font='146px Digits'
    c.textAlign='center'
    c.letterSpacing='9px'
    c.fillStyle='#08656e'
    c.fillText('SKYWAY',-1,71)
    c.fillStyle=mint
    c.fillText('SKYWAY',-1,62)
    for (const s of [-1,1]) {
      for(let j=0;j<3;j++) {
        c.fillStyle=gold
        c.fillRect(s*277,j*24-31,s*(53+j*22),10)
      }
      spark(c,s*418,0,95,gold)
      spark(c,s*418,0,53,cream)
    }
  })
}

// Screen-printed travel posters, one destination per pair of rooms.
export function postcard(i) {
  const [name,sky,ridge,sun] = [
    ['PALM BAY','#e65631','#541933','#ffdc63'],
    ['MOON KEY','#196095','#143153','#c5f6d7'],
    ['RED ROCK','#ff9934','#a73324','#fff39a'],
    ['BIG SUR','#0e969c','#183650','#ffb731'],
  ][i]
  return decal(512,384,(c,w,h)=>{
    c.fillStyle=cream
    c.fillRect(0,0,w,h)
    c.fillStyle=sky
    c.fillRect(14,14,484,356)
    c.fillStyle=sun
    c.beginPath()
    c.arc(315,161,112,0,2*Math.PI)
    c.fill()
    for(let j=0;j<8;j++){
      c.fillStyle=sky
      c.fillRect(165,146+j*16,290,1+j)
    }
    function fill(path,color){
      c.fillStyle=color
      c.fill(new Path2D(path))
    }
    fill('M14 173L48 150 129 174 196 129 224 187 281 207 299 232 342 226 455 169 498 152V370H14Z',ridge)
    fill('M14 202L87 169 136 218 186 241 293 254 364 229 442 208 498 219V370H14Z',ink)
    if (i !== 2) {
      fill('M62 280 Q140 124 125 89 L136 91 Q150 135 89 280Z',ink)
      for(let k=0;k<9;k++){
        c.save()
        c.translate(125,95)
        c.rotate(-.48+k*.51)
        fill('M0 0 Q60 -41 102 12 L65 -1 67 8 48 -4 50 2 30 -4Z',ink)
        c.restore()
      }
    } else fill('M52 261L61 185 80 180 88 131 101 123 114 80 148 80 164 148 186 158 203 250Z',ink)
    spark(c,419,62,31,cream)
    spark(c,455,111,14,cream)
    c.fillStyle=cream
    c.font='84px Digits'
    c.textAlign='center'
    c.letterSpacing='6px'
    c.fillText(name,260,347,428)
    for(let j=0;j<700;j++){
      c.fillStyle='#08152540'
      c.fillRect((143*j)%509,(251*j)%383,1+j%4,2)
    }
  })
}

export function stairSign(dir) {
  return decal(640,180,c=>{
    c.translate(320,90)
    c.fillStyle=ink
    c.fillRect(-320,-90,640,180)
    c.strokeStyle=gold
    c.lineWidth=10
    c.strokeRect(-309,-79,618,158)
    c.font='130px Digits'
    c.textAlign='center'
    c.fillStyle=cream
    c.fillText('STAIRS',-68*dir,56,401)
    c.translate(205*dir,0)
    c.scale(dir,1)
    c.rotate(-.74)
    c.fillStyle=mint
    c.fill(new Path2D('M-70 -18H0V-53L72 0 0 53V18H-70Z'))
  })
}
