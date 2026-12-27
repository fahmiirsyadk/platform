const TAU = Math.PI * 2
const scene = C.scene

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const rgb = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)).concat(1)

const mats = {}
function mat(hex, rough = 0.42, metal = 0) {
  const key = `${hex}-${rough}-${metal}`
  if (mats[key]) return mats[key]
  const m = D.materials.new(key)
  m.use_nodes = true
  const n = m.node_tree.nodes.get("Principled BSDF")
  n.inputs.get("Base Color").default_value = rgb(hex)
  n.inputs.get("Roughness").default_value = rough
  n.inputs.get("Metallic").default_value = metal
  n.inputs.get("Coat Weight").default_value = metal ? 0 : 0.18
  mats[key] = m
  return m
}

let col = null
let root = null

function begin(slug) {
  col = D.collections.new(slug)
  scene.collection.children.link(col)
  root = D.objects.new(`root-${slug}`, null)
  col.objects.link(root)
}

function add(verts, faces, material, { at = [0, 0, 0], rot = [0, 0, 0], bevel = 0.02, smooth = false, scale = [1, 1, 1] } = {}) {
  const mesh = D.meshes.new("m")
  mesh.from_pydata(verts, [], faces)
  mesh.update()
  mesh.materials.append(material)
  const ob = D.objects.new("o", mesh)
  col.objects.link(ob)
  ob.location = at
  ob.rotation_euler = rot
  ob.scale = scale
  ob.parent = root
  if (smooth) mesh.polygons.foreach_set("use_smooth", new Uint8Array(faces.length).fill(1))
  if (bevel > 0) {
    const b = ob.modifiers.new("b", "BEVEL")
    b.width = bevel
    b.segments = 3
    b.limit_method = "ANGLE"
    b.angle_limit = 0.6
    b.harden_normals = false
  }
  return ob
}

function box(w, d, h, material, at = [0, 0, 0], opts = {}) {
  const { taper = 1, ...rest } = opts
  const [x, y] = [w / 2, d / 2]
  const [a, b] = [x * taper, y * taper]
  const v = [[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [-a, -b, h], [a, -b, h], [a, b, h], [-a, b, h]]
  return add(v, [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], material, { at, ...rest })
}

function lathe(profile, material, at = [0, 0, 0], { seg = 40, smooth = true, ...opts } = {}) {
  const v = []
  for (const [r, z] of profile) for (let i = 0; i < seg; i++) v.push([Math.cos((i / seg) * TAU) * r, Math.sin((i / seg) * TAU) * r, z])
  const f = []
  for (let k = 0; k < profile.length - 1; k++)
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg
      f.push([k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i])
    }
  f.push(Array.from({ length: seg }, (_, i) => seg - 1 - i))
  f.push(Array.from({ length: seg }, (_, i) => (profile.length - 1) * seg + i))
  return add(v, f, material, { at, bevel: 0, smooth, ...opts })
}

const cyl = (r, h, material, at, opts = {}) => lathe([[r, 0], [opts.top ?? r, h]], material, at, { bevel: 0.012, smooth: false, seg: 32, ...opts })

function prism(poly, depth, material, at = [0, 0, 0], opts = {}) {
  const n = poly.length
  const v = [...poly.map(([x, z]) => [x, -depth / 2, z]), ...poly.map(([x, z]) => [x, depth / 2, z])]
  const f = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => 2 * n - 1 - i)]
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    f.push([i, i + n, j + n, j])
  }
  return add(v, f, material, { at, ...opts })
}

function tube(points, r, material) {
  const curve = D.curves.new("c", "CURVE")
  curve.dimensions = "3D"
  curve.bevel_depth = r
  curve.bevel_resolution = 4
  curve.use_fill_caps = true
  const s = curve.splines.new("POLY")
  s.points.add(points.length - 1)
  points.forEach((p, i) => {
    s.points[i].co = [...p, 1]
  })
  curve.materials.append(material)
  const ob = D.objects.new("t", curve)
  col.objects.link(ob)
  ob.parent = root
  return ob
}

const sphere = (r, material, at, squash = 1, opts = {}) =>
  lathe(Array.from({ length: 17 }, (_, i) => [Math.max(Math.sin((i / 16) * Math.PI) * r, 0.0005), -Math.cos((i / 16) * Math.PI) * r * squash]), material, at, opts)

const base = (hex, r = 0.98) => lathe([[r - 0.03, 0], [r, 0.03], [r, 0.11], [r - 0.03, 0.14]], mat(hex, 0.6), [0, 0, 0], { seg: 64 })
const arc = (r, a0, a1, n, y = 0, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.cos(a) * r, y, z + Math.sin(a) * r] })

const stone = mat("#d9d4c9", 0.75), snow = mat("#f6f8fa", 0.55), hill = "#57b9e6", ground = "#8fd6f6", gold = mat("#e0a93b", 0.26, 0.85), dark = mat("#263246", 0.5), glass = mat("#9fd4ee", 0.14), red = mat("#d8402f", 0.4), wood = mat("#8a5a3c", 0.6)

const icons = {
  japan() {
    base(ground)
    lathe([[0.6, 0], [0.44, 0.36], [0.27, 0.76], [0.13, 1.1], [0.1, 1.12]], mat("#6f8fb5", 0.7), [0.02, 0.36, 0.13], { seg: 48 })
    lathe([[0.3, 0], [0.285, 0.02], [0.145, 0.37], [0.115, 0.4], [0.02, 0.385]], snow, [0.02, 0.36, 0.86], { seg: 48 })
    for (const x of [-0.5, 0.5]) {
      cyl(0.085, 1.28, red, [x, -0.28, 0.14], { top: 0.07 })
      cyl(0.115, 0.13, dark, [x, -0.28, 0.13])
    }
    box(1.3, 0.12, 0.11, red, [0, -0.28, 1.0])
    box(0.1, 0.1, 0.22, red, [0, -0.28, 1.1])
    prism([[-0.86, 1.4], [-0.4, 1.33], [0, 1.31], [0.4, 1.33], [0.86, 1.4], [0.9, 1.53], [0.4, 1.45], [0, 1.43], [-0.4, 1.45], [-0.9, 1.53]], 0.17, red, [0, -0.28, 0])
    prism([[-0.93, 1.53], [-0.4, 1.45], [0, 1.43], [0.4, 1.45], [0.93, 1.53], [0.97, 1.62], [0.4, 1.53], [0, 1.51], [-0.4, 1.53], [-0.97, 1.62]], 0.24, dark, [0, -0.28, 0])
  },
  "south-korea"() {
    lathe([[0.98, 0], [0.96, 0.12], [0.8, 0.3], [0.52, 0.5], [0.24, 0.6]], mat(hill, 0.8), [0, 0, 0], { seg: 56 })
    cyl(0.12, 0.72, snow, [0, 0, 0.56], { top: 0.09 })
    lathe([[0.12, 0], [0.36, 0.1], [0.38, 0.2], [0.36, 0.23]], snow, [0, 0, 1.2])
    lathe([[0.33, 0], [0.33, 0.14]], glass, [0, 0, 1.42], { seg: 28 })
    lathe([[0.37, 0], [0.37, 0.05], [0.26, 0.08], [0.24, 0.2], [0.2, 0.22]], snow, [0, 0, 1.55])
    cyl(0.05, 0.36, mat("#eef1f4", 0.4), [0, 0, 1.76], { top: 0.035 })
    cyl(0.028, 0.34, red, [0, 0, 2.1], { top: 0.012 })
    const roof = (x, y, s) => {
      box(0.36 * s, 0.26 * s, 0.17 * s, mat("#efe6d6", 0.7), [x, y, 0.3])
      prism([[-0.3 * s, 0.03], [-0.14 * s, 0.13 * s], [0.14 * s, 0.13 * s], [0.3 * s, 0.03], [0.26 * s, 0], [-0.26 * s, 0]], 0.4 * s, dark, [x, y, 0.3 + 0.16 * s])
    }
    roof(-0.34, -0.6, 1)
    roof(0.4, -0.52, 0.86)
  },
  singapore() {
    base(ground)
    const tree = (x, y, h, r, hue) => {
      const m = mat(hue, 0.45)
      lathe([[0.15 * r, 0], [0.09 * r, h * 0.4], [0.1 * r, h * 0.7], [0.2 * r, h * 0.9]], mat("#3b86b5", 0.75), [x, y, 0.13])
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU
        tube([[0.1, 0.55], [0.15, 0.78], [0.32, 0.93], [0.62, 1.03]].map(([d, z]) => [x + Math.cos(a) * d * r, y + Math.sin(a) * d * r, 0.13 + z * h]), 0.017, m)
      }
      for (const [d, z] of [[0.62, 1.03], [0.42, 0.965]]) tube(Array.from({ length: 41 }, (_, i) => [x + Math.cos((i / 40) * TAU) * d * r, y + Math.sin((i / 40) * TAU) * d * r, 0.13 + z * h]), 0.016, m)
      lathe([[0.2 * r, 0], [0.36 * r, 0.045]], mat("#eef1f4", 0.4), [x, y, 0.13 + h * 0.9])
    }
    tree(0.08, 0.12, 1.65, 1.05, "#a34d86")
    tree(-0.56, -0.3, 1.05, 0.66, "#c0609c")
    tree(0.56, -0.42, 0.84, 0.58, "#8b4b93")
  },
  malaysia() {
    base(ground)
    const steel = mat("#c4d3df", 0.24, 0.55)
    for (const x of [-0.36, 0.36]) {
      lathe([[0.29, 0], [0.29, 0.95], [0.25, 0.97], [0.25, 1.25], [0.2, 1.27], [0.2, 1.47], [0.14, 1.49], [0.14, 1.62], [0.07, 1.72], [0.025, 1.84], [0.012, 2.12]], steel, [x, 0, 0.13], { seg: 16, smooth: false })
      for (let k = 0; k < 9; k++) lathe([[0.302, 0], [0.302, 0.03]], glass, [x, 0, 0.22 + k * 0.1], { seg: 16, smooth: false })
      sphere(0.04, steel, [x, 0, 1.99])
    }
    box(0.5, 0.1, 0.07, steel, [0, 0, 0.8])
    tube([[-0.14, 0, 0.55], [0, 0, 0.8], [0.14, 0, 0.55]], 0.018, steel)
    box(1.0, 0.7, 0.16, mat("#e4e0d5", 0.7), [0, 0, 0.12])
  },
  "saudi-arabia"() {
    lathe([[0.98, 0], [0.96, 0.11], [0.74, 0.2], [0.42, 0.25], [0.2, 0.25]], mat("#e2bd84", 0.85), [0, 0, 0], { seg: 56 })
    const palm = (x, y, h, lean) => {
      tube(Array.from({ length: 9 }, (_, i) => [x + lean * (i / 8) ** 2, y, 0.16 + (h * i) / 8]), 0.055, wood)
      const leaf = mat("#4f8f4e", 0.6)
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU
        const pts = [[0, 0.02, 0.02], [0.2, 0.13, 0.055], [0.42, 0.07, 0.05], [0.6, -0.12, 0.008]]
        const v = []
        for (const [d, z, w] of pts) for (const s of [-1, 1]) v.push([Math.cos(a) * d - Math.sin(a) * w * s, Math.sin(a) * d + Math.cos(a) * w * s, z])
        const ob = add(v, [[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6]], leaf, { at: [x + lean, y, 0.17 + h], bevel: 0 })
        const s = ob.modifiers.new("s", "SOLIDIFY")
        s.thickness = 0.022
      }
      for (let i = 0; i < 4; i++) sphere(0.055, mat("#a5622f", 0.5), [x + lean + Math.cos(i * 1.6) * 0.09, y + Math.sin(i * 1.6) * 0.09, 0.1 + h])
    }
    palm(-0.36, 0.22, 1.28, 0.12)
    palm(-0.62, -0.18, 0.86, -0.08)
    const lamp = [0.36, -0.2, 0.23]
    const brass = mat("#c98f34", 0.28, 0.85)
    lathe([[0.27, 0], [0.27, 0.07], [0.2, 0.1]], brass, lamp, { seg: 6, smooth: false })
    lathe([[0.19, 0], [0.25, 0.16], [0.25, 0.46], [0.19, 0.6]], mat("#ffd98a", 0.2), [lamp[0], lamp[1], lamp[2] + 0.1], { seg: 6, smooth: false })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      tube([[0.195, 0.1], [0.255, 0.26], [0.255, 0.56], [0.195, 0.7]].map(([r, z]) => [lamp[0] + Math.cos(a) * r, lamp[1] + Math.sin(a) * r, lamp[2] + z]), 0.018, brass)
    }
    lathe([[0.25, 0], [0.2, 0.08], [0.1, 0.22], [0.035, 0.32], [0.02, 0.36]], brass, [lamp[0], lamp[1], lamp[2] + 0.7], { seg: 6, smooth: false })
    tube(Array.from({ length: 21 }, (_, i) => [lamp[0] + Math.cos((i / 20) * TAU) * 0.07, lamp[1], lamp[2] + 1.13 + Math.sin((i / 20) * TAU) * 0.07]), 0.014, brass)
  },
  europe() {
    base(ground)
    const iron = mat("#8a6a50", 0.42, 0.25)
    const levels = [[0.56, 0.13], [0.36, 0.62], [0.225, 1.0], [0.11, 1.55], [0.055, 1.95]]
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let k = 0; k < levels.length - 1; k++) {
        const [r0, z0] = levels[k], [r1, z1] = levels[k + 1]
        tube([[sx * r0, sy * r0, z0], [sx * r1, sy * r1, z1]], 0.055 - k * 0.009, iron)
      }
      box(0.24, 0.24, 0.09, stone, [sx * 0.56, sy * 0.56, 0.12])
    }
    for (let k = 0; k < 4; k++) {
      const [r0, z0] = levels[k], [r1, z1] = levels[k + 1]
      const n = k === 0 ? 0 : 3
      for (let s = 0; s < 4; s++) {
        const rot = ([x, y, z]) => (s === 0 ? [x, y, z] : s === 1 ? [-y, x, z] : s === 2 ? [-x, -y, z] : [y, -x, z])
        for (let i = 0; i < n; i++) {
          const a = i / n, b = (i + 1) / n
          const ra = r0 + (r1 - r0) * a, rb = r0 + (r1 - r0) * b, za = z0 + (z1 - z0) * a, zb = z0 + (z1 - z0) * b
          tube([rot([-ra, -ra, za]), rot([rb, -rb, zb])], 0.014, iron)
          tube([rot([ra, -ra, za]), rot([-rb, -rb, zb])], 0.014, iron)
        }
        if (k === 0) tube(arc(0.37, 0.12, Math.PI - 0.12, 18, -0.46, 0.2).map(rot), 0.024, iron)
      }
    }
    box(0.86, 0.86, 0.07, iron, [0, 0, 0.6])
    box(0.54, 0.54, 0.055, iron, [0, 0, 0.99])
    box(0.19, 0.19, 0.1, iron, [0, 0, 1.92])
    cyl(0.02, 0.24, iron, [0, 0, 2.02], { top: 0.008 })
  },
  china() {
    base(ground)
    const brick = mat("#c2ad8c", 0.8)
    for (const s of [-1, 1]) {
      prism([[0, 0], [0.62, 0], [0.62, 0.3], [0, 0.5]], 0.34, brick, [s > 0 ? 0.3 : -0.3, 0, 0.13], { rot: [0, 0, s > 0 ? 0 : Math.PI] })
      for (let i = 0; i < 4; i++) for (const y of [-0.15, 0.15]) box(0.08, 0.06, 0.1, brick, [s * (0.39 + i * 0.15), y, 0.595 - i * 0.05])
    }
    box(0.82, 0.68, 0.84, brick, [0, 0, 0.13], { taper: 0.9 })
    for (let i = -2; i <= 2; i++) {
      for (const y of [-0.31, 0.31]) box(0.1, 0.07, 0.11, brick, [i * 0.16, y, 0.97])
      if (Math.abs(i) < 2) for (const x of [-0.37, 0.37]) box(0.07, 0.1, 0.11, brick, [x, i * 0.16, 0.97])
    }
    for (const x of [-0.18, 0.18]) prism([[-0.07, 0], [0.07, 0], [0.07, 0.16], [0, 0.23], [-0.07, 0.16]], 0.04, dark, [x, -0.325, 0.5], { bevel: 0.006 })
    box(0.46, 0.38, 0.3, red, [0, 0, 0.97])
    const roof = (w, z) => prism([[-w, 0.09], [-w * 0.86, 0], [w * 0.86, 0], [w, 0.09], [w * 0.55, 0.17], [w * 0.3, 0.25], [-w * 0.3, 0.25], [-w * 0.55, 0.17]], w * 1.5, mat("#3f6f63", 0.5), [0, 0, z])
    roof(0.44, 1.25)
    box(0.26, 0.22, 0.14, red, [0, 0, 1.46])
    roof(0.29, 1.58)
    sphere(0.045, gold, [0, 0, 1.86])
  },
  thailand() {
    base(ground)
    for (const [w, z, h] of [[1.24, 0.13, 0.12], [1.0, 0.25, 0.12], [0.78, 0.37, 0.12]]) box(w, w, h, snow, [0, 0, z])
    lathe([[0.36, 0], [0.38, 0.06], [0.3, 0.12], [0.33, 0.2], [0.31, 0.36], [0.23, 0.54], [0.13, 0.66], [0.12, 0.72], [0.15, 0.74], [0.15, 0.79], [0.1, 0.83], [0.085, 0.95], [0.05, 1.18], [0.012, 1.5]], gold, [0, 0, 0.48], { seg: 48 })
    for (const [x, y] of [[0.48, 0.48], [0.48, -0.48], [-0.48, 0.48], [-0.48, -0.48]]) lathe([[0.1, 0], [0.105, 0.03], [0.08, 0.06], [0.09, 0.13], [0.045, 0.24], [0.035, 0.32], [0.006, 0.55]], gold, [x, y, 0.25], { seg: 28 })
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU
      prism([[-0.12, 0], [0.12, 0], [0.12, 0.14], [0, 0.34], [-0.12, 0.14]], 0.05, red, [Math.sin(a) * 0.36, -Math.cos(a) * 0.36, 0.49], { rot: [0, 0, a], bevel: 0.01 })
    }
  },
  australia() {
    lathe([[0.95, 0], [0.98, 0.03], [0.98, 0.1], [0.95, 0.13]], mat("#4aa3c9", 0.2), [0, 0, 0], { seg: 64 })
    box(1.5, 0.9, 0.16, mat("#c9a98b", 0.75), [0, 0, 0.12], { taper: 0.95 })
    const shell = (x, y, s, dir) => {
      const v = [], f = [], n = 12, m = 8
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
        const t = i / n, a = (j / m - 0.5) * Math.PI * 0.86
        const w = Math.sin((1 - t) * Math.PI * 0.5) * 0.36
        v.push([dir * (t * 0.78 - 0.1 - Math.cos(a) * 0.05), Math.sin(a) * w, Math.sin(t * Math.PI * 0.5) * 0.95 * (0.35 + 0.65 * Math.cos(a)) + 0.02])
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; f.push([k, k + 1, k + m + 2, k + m + 1]) }
      const ob = add(v, f, snow, { at: [x, y, 0.27], bevel: 0, smooth: true, scale: [s, s, s] })
      const so = ob.modifiers.new("s", "SOLIDIFY")
      so.thickness = 0.035
    }
    shell(-0.5, 0.18, 1.12, 1)
    shell(-0.14, 0.18, 0.92, 1)
    shell(0.52, 0.18, 0.66, -1)
    shell(-0.34, -0.24, 0.78, 1)
    shell(-0.04, -0.24, 0.6, 1)
  },
  turkey() {
    lathe([[0.98, 0], [0.96, 0.1], [0.7, 0.14], [0.2, 0.14]], mat("#dcc3a1", 0.85), [0, 0, 0], { seg: 56 })
    for (const [x, y, h, r] of [[-0.55, 0.12, 0.6, 0.17], [-0.32, 0.46, 0.44, 0.14], [0.58, 0.34, 0.52, 0.16], [0.5, -0.42, 0.34, 0.13]]) {
      lathe([[r, 0], [r * 0.72, h * 0.55], [r * 0.42, h * 0.8]], mat("#e6cfae", 0.85), [x, y, 0.11])
      lathe([[r * 0.62, 0], [r * 0.5, h * 0.12], [0.012, h * 0.32]], mat("#a9835f", 0.85), [x, y, 0.11 + h * 0.76])
    }
    const n = 12
    for (let g = 0; g < n; g++) {
      const v = [], f = [], prof = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [Math.sin(Math.pow(t, 0.8) * Math.PI * 0.97 + 0.05) * 0.56 * (0.55 + 0.45 * t) + 0.06, t * 1.12] })
      for (const [r, z] of prof) for (let k = 0; k <= 4; k++) { const a = ((g + k / 4) / n) * TAU, rr = r * (1 + 0.035 * Math.sin((k / 4) * Math.PI)); v.push([Math.cos(a) * rr, Math.sin(a) * rr, z]) }
      for (let i = 0; i < 14; i++) for (let k = 0; k < 4; k++) { const q = i * 5 + k; f.push([q, q + 1, q + 6, q + 5]) }
      add(v, f, mat(g % 3 === 0 ? "#f3c623" : g % 3 === 1 ? "#d8402f" : "#f6f1e7", 0.5), { at: [0.02, -0.08, 0.98], bevel: 0, smooth: true })
    }
    box(0.19, 0.19, 0.16, wood, [0.02, -0.08, 0.66])
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) tube([[0.02 + x * 0.085, -0.08 + y * 0.085, 0.81], [0.02 + x * 0.1, -0.08 + y * 0.1, 1.02]], 0.008, dark)
  },
  vietnam() {
    lathe([[0.95, 0], [0.98, 0.03], [0.98, 0.1], [0.95, 0.13]], mat("#5cb0a6", 0.2), [0, 0, 0], { seg: 64 })
    const v = [], f = [], n = 20
    for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1, w = 0.24 * (1 - t * t) ** 0.7 + 0.006, lift = 0.32 * t * t * Math.abs(t); v.push([t * 0.92, -w, 0.34 + lift], [t * 0.88, -w * 0.5, 0.15 + lift], [t * 0.88, w * 0.5, 0.15 + lift], [t * 0.92, w, 0.34 + lift]) }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const q = i * 4 + k; f.push([q, q + 1, q + 5, q + 4]) }
    const hull = add(v, f, wood, { bevel: 0, smooth: true })
    hull.modifiers.new("s", "SOLIDIFY").thickness = 0.03
    lathe([[0.17, 0], [0.13, 0.3], [0.09, 0.42]], mat("#2f6fb0", 0.65), [-0.3, 0, 0.26])
    sphere(0.085, mat("#e2b08c", 0.6), [-0.3, 0, 0.75])
    lathe([[0.27, 0], [0.135, 0.12], [0.004, 0.23]], mat("#ecd7a4", 0.7), [-0.3, 0, 0.775], { seg: 40 })
    tube([[-0.1, 0.1, 1.05], [-0.62, 0.24, 0.12]], 0.017, wood)
    for (const [x, y, z, h] of [[0.18, 0, 0.32, "#d8402f"], [0.42, 0.03, 0.36, "#f3c623"], [0.3, -0.03, 0.55, "#e8743b"]]) {
      lathe([[0.05, 0], [0.12, 0.05], [0.14, 0.11], [0.12, 0.17], [0.05, 0.22]], mat(h, 0.45), [x, y, z], { seg: 24 })
      cyl(0.05, 0.02, dark, [x, y, z + 0.215])
    }
  },
  "hong-kong"() {
    lathe([[0.95, 0], [0.98, 0.03], [0.98, 0.1], [0.95, 0.13]], mat("#3f93b8", 0.2), [0, 0, 0], { seg: 64 })
    prism([[-0.78, 0.4], [-0.66, 0.12], [0.6, 0.12], [0.84, 0.44], [0.6, 0.36], [-0.4, 0.34], [-0.46, 0.5], [-0.8, 0.54]], 0.36, wood, [0, 0, 0], { bevel: 0.03 })
    const sail = (x, z, w, h) => {
      const poly = [[-w * 0.5, 0], [w * 0.42, 0.04], [w * 0.62, h * 0.36], [w * 0.5, h * 0.74], [w * 0.12, h], [-w * 0.4, h * 0.86]]
      prism(poly, 0.03, red, [x, 0, z], { bevel: 0.008 })
      for (let i = 0; i <= 5; i++) tube([[x - w * 0.5, -0.03, z + (h * 0.88 * i) / 5.4], [x + w * (0.46 + 0.14 * Math.sin((i / 5) * Math.PI)), -0.03, z + 0.05 + (h * 0.84 * i) / 5]], 0.011, wood)
      cyl(0.024, h + 0.24, wood, [x - w * 0.08, 0.035, z - 0.18])
    }
    sail(0.06, 0.5, 0.74, 1.3)
    sail(-0.56, 0.62, 0.42, 0.74)
    sail(0.6, 0.52, 0.36, 0.62)
  },
  taiwan() {
    base(ground)
    const jade = mat("#5fa39a", 0.26, 0.3)
    box(0.86, 0.86, 0.18, stone, [0, 0, 0.12])
    box(0.62, 0.62, 0.4, jade, [0, 0, 0.29], { taper: 0.76 })
    for (let k = 0; k < 7; k++) { box(0.36, 0.36, 0.155, jade, [0, 0, 0.69 + k * 0.165], { taper: 1.28 }); box(0.475, 0.475, 0.018, mat("#d9e8e4", 0.3), [0, 0, 0.838 + k * 0.165], { bevel: 0.004 }) }
    box(0.26, 0.26, 0.13, jade, [0, 0, 1.85], { taper: 0.8 })
    box(0.14, 0.14, 0.1, jade, [0, 0, 1.98], { taper: 0.7 })
    cyl(0.03, 0.3, snow, [0, 0, 2.07], { top: 0.008 })
  },
  "united-kingdom"() {
    base(ground)
    const sand = mat("#d8b981", 0.7)
    box(0.52, 0.52, 1.28, sand, [0.28, 0.22, 0.13])
    for (const x of [-0.17, 0, 0.17]) for (const [dx, dy, r] of [[x, -0.262, 0], [x, 0.262, 0], [0.262, x, Math.PI / 2], [-0.262, x, Math.PI / 2]]) box(0.05, 0.03, 1.02, mat("#c4a165", 0.7), [0.28 + dx, 0.22 + dy, 0.22], { rot: [0, 0, r], bevel: 0.006 })
    box(0.6, 0.6, 0.44, sand, [0.28, 0.22, 1.36])
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU
      const [nx, ny] = [Math.sin(a), -Math.cos(a)]
      const face = lathe([[0.2, 0], [0.2, 0.03]], snow, [0.28 + nx * 0.295, 0.22 + ny * 0.295, 1.58], { rot: [Math.PI / 2, 0, a], smooth: false })
      face.name = "jam"
      tube([[0.28 + nx * 0.335, 0.22 + ny * 0.335, 1.58], [0.28 + nx * 0.335, 0.22 + ny * 0.335, 1.73]], 0.012, dark)
      tube([[0.28 + nx * 0.335, 0.22 + ny * 0.335, 1.58], [0.28 + nx * 0.335 + Math.cos(a) * 0.1, 0.22 + ny * 0.335 + Math.sin(a) * 0.1, 1.62]], 0.014, dark)
    }
    lathe([[0.42, 0], [0.24, 0.2], [0.21, 0.28], [0.02, 0.62]], mat("#44566b", 0.45), [0.28, 0.22, 1.8], { seg: 4, smooth: false, rot: [0, 0, Math.PI / 4] })
    box(0.74, 0.27, 0.5, red, [-0.32, -0.52, 0.2], { bevel: 0.045 })
    for (const z of [0.3, 0.52]) box(0.68, 0.285, 0.1, mat("#233042", 0.15), [-0.32, -0.52, z], { bevel: 0.008 })
    for (const x of [-0.54, -0.1]) for (const y of [-0.66, -0.38]) lathe([[0.075, 0], [0.075, 0.05]], dark, [x, y + 0.025, 0.21], { rot: [Math.PI / 2, 0, 0], smooth: false, seg: 24 })
  },
  "united-states"() {
    lathe([[0.95, 0], [0.98, 0.03], [0.98, 0.1], [0.95, 0.13]], mat("#4aa3c9", 0.2), [0, 0, 0], { seg: 64 })
    const c = mat("#cf4a34", 0.4)
    for (const x of [-0.5, 0.5]) {
      box(0.2, 0.5, 0.2, stone, [x, 0, 0.1])
      for (const y of [-0.17, 0.17]) box(0.1, 0.1, 1.5, c, [x, y, 0.26], { taper: 0.8 })
      for (const z of [0.56, 0.92, 1.24, 1.58]) box(0.085, 0.34, 0.09, c, [x, 0, z])
    }
    box(1.92, 0.36, 0.055, c, [0, 0, 0.5])
    box(1.92, 0.27, 0.02, mat("#4a5565", 0.8), [0, 0, 0.553], { bevel: 0.004 })
    for (const y of [-0.17, 0.17]) {
      const cable = (x) => (Math.abs(x) <= 0.5 ? 0.66 + 1.08 * (x / 0.5) ** 2 : 1.74 - ((Math.abs(x) - 0.5) / 0.46) * 1.16)
      tube(Array.from({ length: 49 }, (_, i) => { const x = -0.96 + (i / 48) * 1.92; return [x, y, cable(x)] }), 0.02, c)
      for (let i = 1; i < 24; i++) { const x = -0.96 + (i / 24) * 1.92; if (Math.abs(Math.abs(x) - 0.5) > 0.05) tube([[x, y, 0.55], [x, y, cable(x)]], 0.007, c) }
    }
  },
  indonesia() {
    base(ground)
    box(1.14, 1.14, 0.12, stone, [0, 0, 0.13])
    lathe([[0.2, 0], [0.22, 0.1], [0.42, 0.27], [0.5, 0.34], [0.5, 0.38]], snow, [0, 0, 0.25], { seg: 4, smooth: false, rot: [0, 0, Math.PI / 4] })
    lathe([[0.19, 0], [0.1, 0.32], [0.075, 1.0], [0.07, 1.12]], snow, [0, 0, 0.62], { seg: 4, smooth: false, rot: [0, 0, Math.PI / 4] })
    lathe([[0.07, 0], [0.2, 0.05], [0.2, 0.09]], snow, [0, 0, 1.73], { seg: 4, smooth: false, rot: [0, 0, Math.PI / 4] })
    lathe([[0.07, 0], [0.135, 0.07], [0.125, 0.15], [0.085, 0.23], [0.06, 0.3], [0.004, 0.42]], gold, [0, 0, 1.82], { seg: 24 })
  },
}

for (const ob of Array.from(D.objects)) D.objects.remove(ob, { do_unlink: true })
for (const [slug, build] of Object.entries(icons)) {
  begin(slug)
  build()
  root.rotation_euler = [0, 0, 0]
  root.keyframe_insert("rotation_euler", { frame: 1 })
  root.rotation_euler = [0, 0, TAU]
  root.keyframe_insert("rotation_euler", { frame: 17 })
  const act = root.animation_data.action
  for (const fc of act.layers.get(0).strips.get(0).channelbag(act.slots.get(0)).fcurves) for (const k of fc.keyframe_points) k.interpolation = "LINEAR"
  col.hide_render = true
}

const area = (at, size, power, color = [1, 1, 1]) => {
  const l = D.lights.new("a", "AREA")
  l.size = size
  l.energy = power
  l.color = color
  const ob = D.objects.new("a", l)
  scene.collection.objects.link(ob)
  ob.location = at
  ob.rotation_euler = Vector([0, 0, 0.9]).sub(Vector(at)).to_track_quat("-Z", "Y").to_euler()
}
area([-3.4, -3.6, 5.2], 3, 290)
area([4.2, -2.6, 2.6], 3, 95, [0.88, 0.95, 1])
area([1.5, 4.4, 4.2], 2.4, 190)
const world = D.worlds.new("w")
world.use_nodes = true
const bg = world.node_tree.nodes.get("Background") ?? world.node_tree.nodes.new("ShaderNodeBackground")
bg.inputs.get("Color").default_value = [0.86, 0.92, 1, 1]
bg.inputs.get("Strength").default_value = 0.42
scene.world = world

const cam = D.objects.new("cam", D.cameras.new("cam"))
scene.collection.objects.link(cam)
cam.data.lens = 108
cam.location = [0, -9.2, 3.7]
cam.rotation_euler = Vector([0, 0, 1.06]).sub(cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
scene.render.film_transparent = true
scene.view_settings.view_transform = "Standard"
scene.frame_start = 1
scene.frame_end = 16
return Object.keys(icons)
