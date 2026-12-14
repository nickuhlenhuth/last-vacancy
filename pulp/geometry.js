import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { color, ink } from './render.js'
const V = T.Vector3
export function batch(parent, kind = 0) {
  const pieces = []
  const up = new V(0, 1, 0)
  let frame = new T.Matrix4()
  function add(shape, x, y, z, col, rotation = new T.Euler()) {
    shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotation).setPosition(x, y, z))
    shape.applyMatrix4(frame)
    if (!shape.index)
      shape.setIndex(Array.from({ length: shape.attributes.position.count }, (_, i) => i))
    if (!shape.attributes.normal) shape.computeVertexNormals()
    if (!shape.attributes.uv)
      shape.setAttribute(
        'uv',
        new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 2), 2),
      )
    const attr = new Float32Array(shape.attributes.position.count * 3)
    const rgb = color(col)
    for (let i = 0; i < attr.length; i += 3) rgb.toArray(attr, i)
    shape.setAttribute('color', new T.BufferAttribute(attr, 3))
    pieces.push(shape)
  }
  const box = (x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
    add(new T.BoxGeometry(w, h, d), x, y, z, col, new T.Euler(rx, ry, rz))
  const ball = (x, y, z, w, h, d, col) =>
    add(new T.SphereGeometry(1, 12, 9).scale(w, h, d), x, y, z, col)
  function rod(a, b, r, col, r2 = r, seg = 8) {
    const start = new V(...a),
      end = new V(...b),
      vec = end.clone().sub(start)
    const center = start.lerp(end, 0.5)
    const g = new T.CylinderGeometry(r2, r, vec.length(), seg).applyQuaternion(
      new T.Quaternion().setFromUnitVectors(up, vec.normalize()),
    )
    add(g, ...center.toArray(), col)
  }
  function quad(a, b, c, d, col) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    add(g, 0, 0, 0, col)
  }
  return {
    box,
    rod,
    ball,
    add,
    quad,
    place(x = 0, y = 0, z = 0, r = 0) {
      frame = new T.Matrix4().makeRotationY(r).setPosition(x, y, z)
    },
    finish() {
      const mesh = new T.Mesh(mergeGeometries(pieces), ink({ vertex: true, kind }))
      parent.add(mesh)
      for (const g of pieces) g.dispose()
      pieces.length = 0
      return mesh
    },
  }
}
export function print(parent, w, h, x, y, z, yaw, tex, tint = '#ffffff') {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), ink({ map: tex, kind: 1, tint }))
  m.position.set(x, y, z)
  m.rotation.y = yaw
  parent.add(m)
  return m
}
export function decal(w, h, draw) {
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  draw(sheet.getContext('2d'), w, h)
  const texture = new T.CanvasTexture(sheet)
  texture.anisotropy = 4
  return texture
}
