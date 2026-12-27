import { ExtrudeGeometry, Path, Shape } from "three"

export function roundedRect<T extends Path>(target: T, w: number, h: number, r: number): T {
  const x = -w / 2
  const y = -h / 2
  target.moveTo(x + r, y)
  target.lineTo(x + w - r, y)
  target.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  target.lineTo(x + w, y + h - r)
  target.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  target.lineTo(x + r, y + h)
  target.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  target.lineTo(x, y + r)
  target.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return target
}

export function slab(w: number, h: number, d: number, r: number, bevel: number): ExtrudeGeometry {
  const geometry = new ExtrudeGeometry(roundedRect(new Shape(), w - bevel * 2, h - bevel * 2, Math.max(r - bevel, 0.01)), {
    depth: d - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 10,
    curveSegments: 28,
  })
  geometry.translate(0, 0, -(d - bevel * 2) / 2)
  return geometry
}

export function frame(w: number, h: number, d: number, r: number, border: number, bevel: number): ExtrudeGeometry {
  const shape = roundedRect(new Shape(), w - bevel * 2, h - bevel * 2, r)
  shape.holes.push(roundedRect(new Path(), w - border * 2, h - border * 2, Math.max(r - border, 0.02)))
  const geometry = new ExtrudeGeometry(shape, { depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 24 })
  geometry.translate(0, 0, -(d - bevel * 2) / 2)
  return geometry
}

export function fitUv(geometry: { attributes: Record<string, unknown> }, w: number, h: number) {
  const uv = geometry.attributes.uv as { count: number; getX(i: number): number; getY(i: number): number; setXY(i: number, x: number, y: number): void }
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5)
}
