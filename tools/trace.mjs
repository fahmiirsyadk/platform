export function traceShape(data, w, h, scale, pad) {
  const f = (x, y) => data[(y * w + x) * 4 + 3] / 255 - 0.5001

  const next = new Map()
  const key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const [a, b, c, e] = [f(x, y), f(x + 1, y), f(x + 1, y + 1), f(x, y + 1)]
      const code = (a > 0) | ((b > 0) << 1) | ((c > 0) << 2) | ((e > 0) << 3)
      if (code === 0 || code === 15) continue
      const top = [x + a / (a - b), y]
      const right = [x + 1, y + b / (b - c)]
      const bottom = [x + e / (e - c), y + 1]
      const left = [x, y + a / (a - e)]
      const lines = { 1: [[left, top]], 2: [[top, right]], 3: [[left, right]], 4: [[right, bottom]], 5: [[left, top], [right, bottom]], 6: [[top, bottom]], 7: [[left, bottom]], 8: [[bottom, left]], 9: [[bottom, top]], 10: [[top, right], [bottom, left]], 11: [[bottom, right]], 12: [[right, left]], 13: [[right, top]], 14: [[top, left]] }[code]
      for (const [p, q] of lines) next.set(key(p), q)
    }
  const loops = []
  while (next.size) {
    const [start] = next.keys()
    const loop = []
    let k = start
    while (next.has(k)) {
      const q = next.get(k)
      next.delete(k)
      loop.push(q)
      k = key(q)
    }
    if (loop.length > 60) loops.push(loop)
  }
  const num = (v) => v.toFixed(1).replace(/\.0$/, "")
  return loops
    .map((loop) => {
      const n = loop.length
      const at = (i) => loop[((i % n) + n) % n]
      const point = (i) => {
        let [sx, sy] = [0, 0]
        for (let d = -5; d <= 5; d++) {
          const [x, y] = at(i + d)
          sx += x
          sy += y
        }
        return [sx / 11 / scale - pad, sy / 11 / scale - pad]
      }
      const angle = (i) => Math.atan2(at(i + 7)[1] - at(i - 7)[1], at(i + 7)[0] - at(i - 7)[0])
      const knots = [0]
      let [last, length] = [angle(0), 0]
      for (let i = 1; i < n - 6; i++) {
        length += Math.hypot(at(i)[0] - at(i - 1)[0], at(i)[1] - at(i - 1)[1]) / scale
        const turned = Math.abs(Math.atan2(Math.sin(angle(i) - last), Math.cos(angle(i) - last)))
        if ((turned > 0.24 && length > 1) || (turned > 0.035 && length > 4) || length > 30) {
          knots.push(i)
          ;[last, length] = [angle(i), 0]
        }
      }
      const nodes = knots.map((i) => ({ p: point(i), a: angle(i) }))
      return `M${nodes[0].p.map(num).join(" ")}${nodes
        .map((from, i) => {
          const to = nodes[(i + 1) % nodes.length]
          const reach = Math.hypot(to.p[0] - from.p[0], to.p[1] - from.p[1]) / 3
          return `C${[from.p[0] + Math.cos(from.a) * reach, from.p[1] + Math.sin(from.a) * reach, to.p[0] - Math.cos(to.a) * reach, to.p[1] - Math.sin(to.a) * reach, ...to.p].map(num).join(" ")}`
        })
        .join("")}Z`
    })
    .join("")
}
