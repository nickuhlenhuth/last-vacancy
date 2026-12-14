// All dimensions in metres. The rails, support slabs, room openings, pickups
// and the two routing layers share these coordinates.
export const deck = 3.08, curb = .08
export const runLength = 5.1, treads = 18
const landingDepth = 1.9
// Each wing has a shared ground approach and two flights rising away
// from one another, toward the rear gate (-Z) and office (+Z) bridges.
export const flights = [{ foot: -2.2, dir: -1 }, { foot: 1.15, dir: 1 }].map(({ foot, dir }) => {
  const landing = foot + dir * runLength
  return { foot, dir, landing, end: landing + dir * landingDepth,
    distance: z => (z - foot) * dir }
})
export const wings = [11.45, -13.3].map(x => {
  const side = Math.sign(x)
  const edge = x - side * 2.3
  return { x, side, edge, stair: edge - side * .95, yaw: -side * Math.PI / 2 }
})
export const spans = [[-12, -9.6], [8.55, 10.95]]
export const [east, west] = wings
// Centre, half extents, heading and support surface. The two roofs under the
// bridges need a different stance, but all three cars share the same body.
export const cars = [
  [-5.75, 1.1, 1.13, 2.43, .78, 1.5425, 0, 'car'],
  [3.14, 9.28, 1.12, 2.42, -1.78, 1.5425, 0, 'car'],
  [-2.6, -10.8, 1.12, 2.43, 1.01, 1.5425, 0, 'car'],
]
export const counterWall = [-1.24, 4.3, .735, .44, .34, 1.29, 0, 'counter']
export const bay = 4.65
export const rooms = []
export const lockedOffset = -1.456
export const roofLip = deck + 3.42
export const gate = { z:-13.16, top:2.205 }
const gifts = {
  103: 'power', 105: 'shield', 112: 'power', 115: 'shield',
  202: 2, 205: 'shield', 212: 1, 214: 'power',
}
for (const wing of wings)
  for (let floor = 0; floor < 2; floor++)
    for (let i = 0; i < 6; i++) {
      const number = (floor + 1) * 100 + (wing.side < 0 ? 11 : 1) + i
      const z = wing.side * (i - 2.5) * bay
      rooms.push({ ...wing, number, z, floor, y: floor ? deck : curb, kind: gifts[number],
        door: z + wing.side * (gifts[number] === undefined ? lockedOffset : -1.18) })
    }

export const openRooms = rooms.filter(r => r.kind !== undefined)
export function stairAt(x, z) {
  if (Math.abs(x - east.stair) > .95 && Math.abs(x - west.stair) > .95) return
  for (const flight of flights) {
    const d = flight.distance(z)
    if (d >= 0 && d <= runLength + landingDepth) return flight
  }
}
export function heightAt(x, z, y) {
  const flight = stairAt(x, z)
  if (flight) {
    const d = flight.distance(z)
    if (d <= runLength || y > deck / 2) return deck * Math.min(1, d / runLength)
  }
  if (y > deck / 2 && (x >= east.edge || x <= west.edge || spans.some(([a,b]) => z >= a && z <= b))) return deck
  return x > east.edge || x < west.edge ? curb : 0
}
export function sheltered({ x,y,z }) {
  return (y < 5.9 && (x > east.edge || x < west.edge)) ||
    (y < deck && spans.some(([a,b]) => z >= a && z <= b))
}

export function floorPlan() {
  const solids = [], lanes = [[], []], rails = [], pillars = []
  // A shape can stop movement, stop a sightline, or both. A rail blocks
  // feet along its full length but leaves space to see through the bars.
  function wall(level, x, z, w, d, top, bottom = 0, solid = true, kind) {
    const b = [x, z, w/2, d/2, 0, top, bottom, kind]
    if (solid) solids.push(b)
    if (level === 0 || level === 2) lanes[0].push(b)
    if (level === 1 || level === 2) lanes[1].push(b)
  }
  function rail(x, z, w, d) {
    rails.push({ x, z, w, d })
    wall(1, x, z, w || .075, d || .075, deck + .98, deck, false, 'rail')
    wall(null, x, z, w || .075, d || .075, deck + .96, deck + .89)
  }
  // Resolve the wide posts before the narrower rails so grazing the end
  // of a bridge slides along a post instead of snapping around its corner.
  for (const { edge, side } of wings) {
    for (const z of [...spans.flat(), -4.65, 4.65]) {
      const px = edge + side * .085
      pillars.push([px,z])
      wall(2, px, z, .15, .15, 5.92)
    }
  }
  for (const [a,b] of spans) {
    const x = (east.edge + west.edge) / 2, width = east.edge - west.edge
    wall(null, x, (a+b)/2, width, b-a, deck, deck-.21)
    for (const z of [a,b]) rail(x,z,width,0)
  }
  const openings = [...spans, ...flights.map(({ landing, end }) =>
    [Math.min(landing,end), Math.max(landing,end)])].sort((a,b) => a[0]-b[0])
  for (const { x, side, edge, stair } of wings) {
    wall(null, (x+edge)/2, 0, 2.3, 27.9, deck, deck-.24)
    wall(null, (x+edge)/2, 0, 2.3, 27.9, curb)
    let start = -13
    for (const [a,b] of openings) {
      rail(edge, (start+a)/2, 0, a-start)
      start = b
    }
    rail(edge, (start+11.22)/2, 0, 11.22-start)
    for (const z of [-13,11.22]) rail((edge+x)/2, z, 2.3, 0)
    // Solid service cabinet below the landing, closed stringers on both
    // sides. The continuous walking slope follows the separate visual treads.
    for (const { foot, dir, landing, end } of flights) {
      wall(0, stair, (end+landing)/2, 1.9, landingDepth, deck)
      wall(1, stair, end, 1.9, .07, deck+1, deck)
      wall(2, stair-side*.92, (foot+end)/2, .075, runLength+landingDepth, 0, 0, false, 'banister')
      wall(2, stair+side*.92, (foot+landing)/2, .075, runLength, 0, 0, false)
      for (let j = 0; j < treads; j++)
        wall(null, stair, foot + dir*(j+.5)*runLength/treads, 1.9, runLength/treads, deck*(j+1)/treads)
    }
  }
  for (const { x, y, z, side, floor, kind } of rooms) {
    const panel = (u, v, w, d, h = 2.84, kind) =>
      wall(floor, x-side*v, z+side*u, d, w, y+h, y, true, kind)
    if (kind === undefined) {
      panel(0, -.09, bay, .18)
      continue
    }
    panel(-2.1725, -.08, .305, .16)
    panel(.9925, -.08, 2.665, .16)
    for (const dir of [-1,1]) {
      panel(-1.18+dir*.84, -.07, .112, .32)
      panel(dir*2.28, -2.05, .09, 4.1)
    }
    wall(null,x+side*.08,z-side*1.18,.16,1.68,y+2.84,y+2.26)
    panel(0,-4.19,bay,.10)
    panel(1,-2.805,1.90,2.36,.72,'bed')
    panel(-.32,-3.68,.71,.71,.67)
    wall(null, x+2.11*side, z, 4.22, bay, y, y-.11)
    wall(null, x+2.11*side, z, 4.22, bay, y+2.81, y+2.73)
  }
  return { lanes, solids, rails, pillars }
}
