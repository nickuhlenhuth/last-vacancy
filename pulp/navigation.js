import * as T from 'three'
import { deck, east, west, spans, stairAt, heightAt } from './motel/layout.js'
import { surface, crossing } from './traversal.js'

const { cos, sin, abs, hypot, max, min } = Math
const clamp = T.MathUtils.clamp
const local = new T.Ray(), point = new T.Vector3()

export function navigation(walls, actors, plan) {
  function obstacle([x, z, hx, hz, yaw = 0, top, base = 0, kind]) {
    const box = new T.Box3(new T.Vector3(-hx, base, -hz), new T.Vector3(hx, top ?? (hx > 1 ? 1.38 : 6), hz))
    return { x, z, hx, hz, c: cos(yaw), s: sin(yaw), box, kind, mount:kind === 'car' || kind === 'bed' }
  }
  const ground = walls.map(obstacle)
  const boxes = plan ? ground.concat(plan.solids.map(obstacle)) : ground
  const lanes = plan ? [ground.concat(plan.lanes[0].map(obstacle)), plan.lanes[1].map(obstacle)] : [ground]
  const features = lanes.map(lane => lane.filter(b => b.kind))
  // The car roof is a few millimetres above the stair midpoint. Only a
  // stair can change layers there, even beneath a bridge.
  const level = p => +(!!plan && p.y > deck/2 && (p.y > 1.56 || !!stairAt(p.x,p.z)))
  function support(x,z,high,inset=0) {
    for (const b of features[high]) {
      if (!b.mount) continue
      const dx=x-b.x, dz=z-b.z
      if (abs(b.c*dx-b.s*dz) <= b.hx-inset && abs(b.s*dx+b.c*dz) <= b.hz-inset) return b
    }
  }
  const top = (b,x,z) => surface(b, b.s*(x-b.x)+b.c*(z-b.z))
  function floor(x,z,y) {
    const high = level({x,y,z})
    const b = support(x,z,high)
    if (b && y > b.box.min.y+.4) return top(b,x,z)
    return plan ? heightAt(x,z,high ? deck : 0) : 0
  }
  function cover(ray) {
    let near = Infinity
    for (const { x, z, c, s, box } of boxes) {
      const dx = ray.origin.x - x, dz = ray.origin.z - z, v = ray.direction
      local.origin.set(c * dx - s * dz, ray.origin.y, s * dx + c * dz)
      local.direction.set(c * v.x - s * v.z, v.y, s * v.x + c * v.z)
      if (local.intersectBox(box, point)) near = min(near, point.distanceTo(local.origin))
    }
    return near
  }
  const ray = new T.Ray()
  function clear(a, b, lift = .93) {
    ray.origin.copy(a).y += lift
    ray.direction.subVectors(b, a)
    const distance = ray.direction.length()
    // A pickup directly under the player has no segment to test.
    if (distance < 1e-6) return true
    ray.direction.normalize()
    return cover(ray) >= distance
  }
  const left = plan ? west.x - 4.2 : -10.68, right = plan ? east.x + 4.2 : 8.71
  function confine(p, r) {
    p.x = clamp(p.x, left+r, right-r)
    p.z = clamp(p.z, -13.03+r, 11.22-r)
    const high = level(p)
    for (const b of lanes[high]) {
      const { x, z, c, s, hx, hz } = b
      const dx = p.x - x, dz = p.z - z
      const ax = c * dx - s * dz
      const px = hx + r - abs(ax)
      if (px <= 0) continue
      const az = s * dx + c * dz
      const pz = hz + r - abs(az)
      if (pz <= 0) continue
      if (b.mount && p.y >= b.box.min.y+.4) {
        // Crowd separation and the partner's sidestep must not teleport
        // somebody off a roof. Deliberate exits use walkOff or a drop link.
        const u = clamp(ax,-hx+.001,hx-.001)-ax
        const v = clamp(az,-hz+.001,hz-.001)-az
        p.x += c*u+s*v
        p.z += c*v-s*u
        continue
      }
      const u = px < pz ? (ax < 0 ? -px : px) : 0,
        v = px >= pz ? (az < 0 ? -pz : pz) : 0
      p.x += c * u + s * v
      p.z += c * v - s * u
    }
    p.y = floor(p.x,p.z,p.y)
  }
  function constrain(p, actor) {
    const radius = actor ? .28 : .31
    confine(p, radius)
    for (const other of actors) {
      if (!other.hp || other === actor || abs(p.y - other.body.y) > .68) continue
      const x = p.x - other.body.x, z = p.z - other.body.z
      const d = max(.0001, hypot(x, z))
      const r = actor ? .69 : .78
      if (d < r && (!plan || clear(p, other.body))) {
        const k = min(.16, r - d) / d
        p.x += x * k
        p.z += z * k
        confine(p, radius)
      }
    }
  }

  // Test a face in obstacle coordinates, so a bumper or angled fender
  // works as well as an axis-aligned rail. Only commit to a clear exit.
  function attempt(p, b, dx, dz, reach) {
    const {x,z,c,s,hx,hz,kind} = b
    const u = c*(p.x-x)-s*(p.z-z), v = s*(p.x-x)+c*(p.z-z)
    const side = abs(u)-hx > abs(v)-hz
    const across = side ? v : u, half = side ? hz : hx
    const gap = side ? abs(u)-hx : abs(v)-hz
    if (gap < .18 || gap > reach || abs(across) > half+.05) return
    const sign = (side ? u : v) < 0 ? 1 : -1
    const nx = sign*(side ? c : s), nz = sign*(side ? -s : c)
    if (((dx || dz) && nx*dx+nz*dz < .45) || (!b.mount && (side ? hx : hz) > .5)) return
    if (kind === 'banister' && !stairAt(p.x,p.z)) return
    if (kind === 'rail' && abs(p.y-deck) > .01) return
    const edge = new T.Vector3(p.x+nx*gap, b.box.max.y, p.z+nz*gap)
    if (b.mount) edge.y = top(b,edge.x,edge.z)
    if (kind === 'banister') edge.y = p.y+.96
    const rise = edge.y-p.y
    if (rise < .35 || rise > 1.6) return
    const to = edge.clone()
    const depth = b.mount ? .67 : kind === 'counter' ? 1.52 : 1.02
    const adjust = clamp(across, -half+.32, half-.32)-across
    to.x += nx*depth + (side ? s : c)*adjust
    to.z += nz*depth + (side ? c : -s)*adjust
    if (b.mount) to.y = top(b,to.x,to.z)
    else {
      // A landing may be a stair tread or a car below the bridge.
      if (to.z < -12.72 && nz < 0 && z > -12.2) to.z = -12.65
      const under = support(to.x,to.z,0,.14)
      to.y = under ? top(under,to.x,to.z) : plan ? heightAt(to.x,to.z,0) : 0
      if (to.y > p.y+.15 || (kind === 'rail' && stairAt(to.x,to.z) && abs(nz) > .5)) return
    }
    probe.copy(to)
    confine(probe,.32)
    if (probe.distanceToSquared(to) > .0001) return
    // The jump must clear both its start and its landing. Posts, end
    // walls and the service cabinets never become traversal surfaces.
    for (const wall of lanes[level(p)]) {
      if (wall === b || wall.kind || wall.box.max.y < edge.y+.1) continue
      const ex = edge.x-wall.x, ez = edge.z-wall.z
      if (abs(ex*wall.c-ez*wall.s)<wall.hx+.28 && abs(ex*wall.s+ez*wall.c)<wall.hz+.28) return
    }
    // The upper door glass slopes inward from the fender to the drip rail.
    if (b.kind === 'car') {
      const inset = side ? .17*clamp((edge.y-.94)/.6,0,1) : .11
      edge.x += nx*inset
      edge.z += nz*inset
    }
    return crossing(b.mount ? 'climb' : 'vault',p,edge,to)
  }
  function traverse(p, dx, dz) {
    const length = hypot(dx,dz)
    if (!length) return
    for (const b of features[level(p)]) {
      const m = attempt(p,b,dx/length,dz/length,.6)
      if (m) return m
    }
  }
  // Natural walk-off from a raised surface, with room for the body at
  // ground level. The landing check also prevents dropping through walls.
  function walkOff(p,dx,dz,height=0) {
    const high = level(p)
    const b = support(p.x,p.z,high)
    if (!b || support(p.x+dx,p.z+dz,high) === b) return
    const to = new T.Vector3(p.x+dx, b.box.min.y, p.z+dz)
    confine(to,.34)
    if (to.distanceToSquared(p) > 3.2 || (to.x-p.x)*dx+(to.z-p.z)*dz <= 0) return
    const from = p.clone()
    from.y += height
    return crossing('drop',from,from,to)
  }

  // Cache the walkable cells once. A rooftop shares the ground layer,
  // never the bridge above it.
  const cell = .25, W = Math.ceil((right - left)/cell)+1, H = 99, layer = W * H
  const X = i => left + (i % W)*cell, Z = i => Math.floor((i % layer)/W)*cell - 13
  const nodes = new Array(layer * lanes.length)
  const probe = new T.Vector3()
  for (let i = 0; i < nodes.length; i++) {
    const x = X(i), z = Z(i), high = i >= layer
    if (high && x > west.edge && x < east.edge && !spans.some(([a,b]) => z >= a && z <= b)
      && !stairAt(x,z)) continue
    probe.set(x, high ? deck : 0, z)
    const stand = support(x,z,+high,.075)
    if (stand) probe.y = top(stand,x,z)
    confine(probe, .315)
    if (abs(probe.x-x)+abs(probe.z-z) > .001 || level(probe) !== +high) continue
    nodes[i] = { x, y:probe.y, z, links:[] }
  }
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]
    if (!a) continue
    for (const d of [1,-1,W,-W]) {
      let j = i + d
      if (plan && !nodes[j]) j += i < layer ? layer : -layer
      const b = nodes[j]
      if (!b || abs(b.y-a.y)>=.24 || abs(b.x-a.x)+abs(b.z-a.z)>=.26) continue
      // Two neighbouring free cells can still straddle a rotated bumper.
      if (!a.y && !b.y) {
        const x=(a.x+b.x)/2, z=(a.z+b.z)/2
        probe.set(x,0,z)
        confine(probe,.315)
        if (abs(probe.x-x)+abs(probe.z-z)>.001) continue
      }
      a.links.push(j)
    }
  }
  function nearest(p) {
    const i = Math.round((p.x-left)/cell) + W*Math.round((p.z+13)/cell) + level(p)*layer
    if (nodes[i] && abs(p.y-nodes[i].y)<.3) return i
    let best = Infinity, result = -1
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) {
      const key = i+x+z*W
      const b = nodes[key]
      if (!b) continue
      const d = (b.x-p.x)**2+(b.z-p.z)**2+(b.y-p.y)**2
      if (d < best) { best = d; result = key }
    }
    return result
  }
  // Directed, weighted shortcuts. A climb has a reverse step off. A rail
  // only leads down, so a pursuing pack still takes the stairs going up.
  function link(i,j,m,cost) {
    const edge = { i, j, m, cost }
    ;(nodes[i].outgoing ??= []).push(edge)
    ;(nodes[j].incoming ??= []).push(edge)
  }
  for (let i=0;i<nodes.length;i++) {
    const a = nodes[i]
    if (!a) continue
    for (const b of features[+(i>=layer)]) {
      if (abs(b.x-a.x)>b.hx+b.hz+.62 || abs(b.z-a.z)>b.hx+b.hz+.62) continue
      // Leave at least a cell of tolerance beyond the collision radius
      // so a rail between grid lines still has a takeoff on both wings.
      const m = attempt(a,b,0,0,.315+cell+.01)
      if (!m) continue
      const j = nearest(m.to)
      if (j<0 || m.to.distanceToSquared(nodes[j])>.085) continue
      link(i,j,m,m.kind==='climb' ? 8 : 10)
      if (m.kind === 'climb')
        link(j,i,crossing('drop',m.to,m.to,m.from),5)
    }
  }
  const queue = new Int32Array(nodes.length+1)
  const queued = new Uint8Array(nodes.length)
  const routes = new WeakMap()
  function fieldTo(player) {
    const goal = nearest(player)
    let route = routes.get(player)
    if (!route) {
      route = { last: -2, field: new Int16Array(nodes.length) }
      routes.set(player, route)
    }
    const { field } = route
    if (goal !== route.last) {
      route.last = goal
      field.fill(32767)
      if (goal < 0) return field
      field[goal] = 0
      let n = 1, i = 0
      queue[0] = goal
      function relax(j, score) {
        if (field[j] <= score) return
        field[j] = score
        if (queued[j]) return
        queued[j] = 1
        queue[n] = j
        n = (n+1)%queue.length
      }
      while (i !== n) {
        const a = queue[i]
        i = (i+1)%queue.length
        queued[a] = 0
        for (const j of nodes[a].links) relax(j,field[a]+1)
        if (nodes[a].incoming)
          for (const e of nodes[a].incoming) relax(e.i,field[a]+e.cost)
      }
    }
    return field
  }
  function direct(p, target) {
    const dx = target.x-p.x, dz = target.z-p.z
    const steps = Math.ceil(hypot(dx,dz) / .18)
    let y = p.y
    for (let i = 1; i <= steps; i++) {
      const x = p.x+dx*i/steps, z = p.z+dz*i/steps
      probe.set(x,y,z)
      confine(probe,.279)
      if (abs(probe.x-x)+abs(probe.z-z) > .001 || abs(probe.y-y) > .24) return false
      y = probe.y
    }
    return abs(y - target.y) < .24
  }
  function guide(p, player) {
    if (direct(p,player)) return player
    const field = fieldTo(player)
    let i = nearest(p)
    if (i < 0 || field[i] === 32767) return p
    let goal = nodes[i]
    // Look a few cells ahead, but never cut through an inside corner.
    for (let k = 0; k < 5 && field[i]; k++) {
      const edge = nodes[i].outgoing?.find(e=>field[e.j]+e.cost===field[i])
      if (edge) {
        const from = edge.m.from
        if (k && !direct(p,from)) break
        return p.distanceToSquared(from) < .015 ? { ...edge.m.to, crossing:edge.m } : from
      }
      let best = Infinity, next = i
      for (const j of nodes[i].links) {
        if (field[j] >= field[i]) continue
        const b = nodes[j], score = (b.x-player.x)**2 + (b.z-player.z)**2
        if (score < best) { best = score; next = j }
      }
      if (!direct(p,nodes[next])) break
      i = next
      goal = nodes[i]
    }
    return goal
  }
  function chase(a, step, player, dest = guide(a.body, player)) {
    const p = a.body, x = p.x, z = p.z
    if (dest.crossing) {
      const { kind, edge, to } = dest.crossing
      a.traversal = crossing(kind,p,edge,to)
      return 0
    }
    const u = dest.x - x, v = dest.z - z
    const k = min(1, step / max(.001,hypot(u,v)))
    p.x += u * k
    p.z += v * k
    constrain(p, a)
    return hypot(p.x-x,p.z-z)
  }
  return { cover, constrain, chase, clear, direct, guide, traverse, walkOff, floor }
}
