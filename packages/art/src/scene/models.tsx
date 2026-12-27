"use client"

import type { ThreeElements } from "@react-three/fiber"
import { useMemo } from "react"
import { CanvasTexture, CatmullRomCurve3, ExtrudeGeometry, SRGBColorSpace, Shape, ShapeGeometry, type Texture, TubeGeometry, Vector2, Vector3 } from "three"
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js"
import { mascotShell } from "@rent/ui"
import { palette } from "./palette.ts"
import { fitUv, frame, roundedRect, slab } from "./shapes.ts"

type GroupProps = ThreeElements["group"]

const Plastic = ({ color, rough = 0.34 }: { readonly color: string; readonly rough?: number }) => (
  <meshPhysicalMaterial color={color} roughness={rough} clearcoat={0.35} clearcoatRoughness={0.4} />
)
const Metal = ({ color = palette.metal }: { readonly color?: string }) => <meshStandardMaterial color={color} metalness={1} roughness={0.24} />
const Rubber = () => <meshStandardMaterial color={palette.rubber} roughness={0.82} />

const cast = { castShadow: true, receiveShadow: true } as const

export function Modem({ screen, color = palette.sky, strap = true, ...props }: GroupProps & { readonly screen: Texture; readonly color?: string; readonly strap?: boolean }) {
  const g = useMemo(() => {
    const display = new ShapeGeometry(roundedRect(new Shape(), 1.74, 2.44, 0.1), 16)
    fitUv(display, 1.74, 2.44)
    const cord = new CatmullRomCurve3([
      new Vector3(1.0, 1.86, 0),
      new Vector3(1.34, 2.16, 0.16),
      new Vector3(1.86, 1.7, 0.42),
      new Vector3(1.92, 0.5, 0.52),
      new Vector3(1.68, -0.5, 0.36),
      new Vector3(1.44, -0.2, 0.2),
      new Vector3(1.5, 0.9, 0.1),
      new Vector3(1.26, 1.74, -0.02),
      new Vector3(1.0, 1.86, 0),
    ])
    return {
      front: slab(2.3, 4.2, 0.36, 0.44, 0.13),
      back: slab(2.24, 4.14, 0.42, 0.42, 0.15),
      seam: slab(2.26, 4.16, 0.06, 0.42, 0.012),
      glass: slab(1.94, 2.66, 0.07, 0.2, 0.028),
      display,
      ring: frame(0.86, 0.86, 0.05, 0.43, 0.07, 0.014),
      port: slab(0.42, 0.13, 0.08, 0.064, 0.012),
      key: slab(0.1, 0.52, 0.12, 0.05, 0.02),
      cord: new TubeGeometry(cord, 90, 0.034, 12),
    }
  }, [])
  return (
    <group {...props}>
      <mesh geometry={g.front} position={[0, 0, 0.2]} {...cast}>
        <Plastic color={color} />
      </mesh>
      <mesh geometry={g.seam}>
        <Rubber />
      </mesh>
      <mesh geometry={g.back} position={[0, 0, -0.22]} {...cast}>
        <Plastic color={palette.white} rough={0.42} />
      </mesh>
      <mesh geometry={g.glass} position={[0, 0.5, 0.375]}>
        <meshPhysicalMaterial color={palette.glass} roughness={0.07} clearcoat={1} clearcoatRoughness={0.03} />
      </mesh>
      <mesh geometry={g.display} position={[0, 0.5, 0.413]}>
        <meshBasicMaterial map={screen} toneMapped={false} transparent opacity={0.96} />
      </mesh>
      <mesh position={[0, -1.42, 0.375]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.36, 0.38, 0.09, 64]} />
        <Plastic color={palette.white} />
      </mesh>
      <mesh geometry={g.ring} position={[0, -1.42, 0.392]}>
        <Metal />
      </mesh>
      {[-0.12, 0, 0.12].map((x, i) => (
        <mesh key={x} position={[x, -1.9, 0.384]}>
          <circleGeometry args={[0.022, 16]} />
          <meshBasicMaterial color={i === 0 ? "#3ee07a" : "#0b6d96"} />
        </mesh>
      ))}
      <mesh geometry={g.key} position={[1.15, 0.9, 0.12]} rotation={[0, Math.PI / 2, 0]}>
        <Metal />
      </mesh>
      <mesh geometry={g.port} position={[0, -2.085, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color="#05080f" roughness={0.5} />
      </mesh>
      {strap ? (
        <mesh geometry={g.cord} castShadow>
          <meshStandardMaterial color="#e9eef3" roughness={0.7} />
        </mesh>
      ) : null}
    </group>
  )
}

export function Phone({ screen, ...props }: GroupProps & { readonly screen: Texture }) {
  const g = useMemo(() => {
    const display = new ShapeGeometry(roundedRect(new Shape(), 1.98, 4.16, 0.24), 18)
    fitUv(display, 1.98, 4.16)
    return { body: slab(2.14, 4.32, 0.28, 0.34, 0.07), glass: slab(2.06, 4.24, 0.06, 0.29, 0.024), display, bump: slab(0.86, 0.9, 0.1, 0.2, 0.04), key: slab(0.06, 0.6, 0.1, 0.03, 0.014) }
  }, [])
  return (
    <group {...props}>
      <mesh geometry={g.body} {...cast}>
        <Metal color="#2a3446" />
      </mesh>
      <mesh geometry={g.glass} position={[0, 0, 0.125]}>
        <meshPhysicalMaterial color={palette.glass} roughness={0.06} clearcoat={1} />
      </mesh>
      <mesh geometry={g.display} position={[0, 0, 0.158]}>
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.88, 0.162]}>
        <planeGeometry args={[0.5, 0.13]} />
        <meshBasicMaterial color="#05080f" />
      </mesh>
      <mesh geometry={g.bump} position={[0.5, 1.5, -0.17]}>
        <meshPhysicalMaterial color="#1a2333" roughness={0.2} clearcoat={1} />
      </mesh>
      <mesh geometry={g.key} position={[1.075, 0.6, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Metal />
      </mesh>
    </group>
  )
}

export function SimCard({ color = palette.sun, ...props }: GroupProps & { readonly color?: string }) {
  const g = useMemo(() => {
    const s = new Shape()
    const [w, h, r, cut] = [2.9, 3.9, 0.26, 0.86]
    s.moveTo(-w / 2 + r, -h / 2)
    s.lineTo(w / 2 - r, -h / 2)
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
    s.lineTo(w / 2, h / 2 - cut)
    s.lineTo(w / 2 - cut, h / 2)
    s.lineTo(-w / 2 + r, h / 2)
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r)
    s.lineTo(-w / 2, -h / 2 + r)
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
    const card = new ExtrudeGeometry(s, { depth: 0.1, curveSegments: 16, bevelEnabled: true, bevelSegments: 6, bevelSize: 0.035, bevelThickness: 0.035 })
    card.translate(0, 0, -0.05)
    return { card, chip: slab(1.36, 1.56, 0.05, 0.2, 0.018), pad: slab(0.36, 0.42, 0.03, 0.07, 0.01), core: slab(0.42, 0.66, 0.03, 0.1, 0.01) }
  }, [])
  return (
    <group {...props}>
      <mesh geometry={g.card} {...cast}>
        <Plastic color={color} rough={0.4} />
      </mesh>
      <group position={[-0.3, -0.44, 0.1]}>
        <mesh geometry={g.chip}>
          <Metal color="#8f6420" />
        </mesh>
        {[-0.44, 0.44].flatMap((x) =>
          [-0.5, 0, 0.5].map((y) => (
            <mesh key={`${x}${y}`} geometry={g.pad} position={[x, y, 0.03]}>
              <Metal color={palette.gold} />
            </mesh>
          )),
        )}
        <mesh geometry={g.core} position={[0, 0, 0.032]}>
          <Metal color={palette.gold} />
        </mesh>
      </group>
    </group>
  )
}

export function Suitcase({ color = palette.white, handle = 1.5, ...props }: GroupProps & { readonly color?: string; readonly handle?: number }) {
  const g = useMemo(
    () => ({
      shell: slab(2.9, 3.9, 0.74, 0.46, 0.24),
      rib: slab(0.13, 3.3, 0.16, 0.06, 0.055),
      frame: frame(2.98, 3.98, 0.1, 0.5, 0.16, 0.025),
      corner: slab(0.62, 0.62, 0.12, 0.2, 0.04),
      grip: slab(1.36, 0.26, 0.26, 0.12, 0.07),
      latch: slab(0.24, 0.44, 0.12, 0.05, 0.025),
      tag: slab(0.62, 1.02, 0.05, 0.1, 0.018),
      loop: new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.16, 0.28, 0.12), new Vector3(0, 0.46, 0), new Vector3(-0.12, 0.26, -0.1)], true), 40, 0.024, 8),
    }),
    [],
  )
  return (
    <group {...props}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * 0.36]} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
          <mesh geometry={g.shell} {...cast}>
            <Plastic color={color} rough={0.46} />
          </mesh>
          {[-1.02, -0.68, -0.34, 0, 0.34, 0.68, 1.02].map((x) => (
            <mesh key={x} geometry={g.rib} position={[x, 0, 0.35]} castShadow>
              <Plastic color={color} rough={0.46} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh geometry={g.frame} castShadow>
        <Metal />
      </mesh>
      {[-0.75, 0.75].map((y) => (
        <mesh key={y} geometry={g.latch} position={[1.52, y, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Metal />
        </mesh>
      ))}
      {[-0.52, 0.52].map((x) => (
        <mesh key={x} position={[x, 1.98 + handle / 2, -0.3]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, handle, 20]} />
          <Metal />
        </mesh>
      ))}
      <mesh geometry={g.grip} position={[0, 2.0 + handle, -0.3]} castShadow>
        <Rubber />
      </mesh>
      {[-1.12, 1.12].flatMap((x) =>
        [-0.42, 0.42].map((z) => (
          <group key={`${x}${z}`} position={[x, -2.16, z]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.21, 0.21, 0.17, 32]} />
              <Rubber />
            </mesh>
            <mesh position={[0, 0.17, 0]}>
              <boxGeometry args={[0.3, 0.16, 0.2]} />
              <Rubber />
            </mesh>
          </group>
        )),
      )}
      <group position={[0.42, 2.18, 0.02]} rotation={[0, 0, -0.16]}>
        <mesh geometry={g.loop} position={[0, -0.36, 0.2]}>
          <Rubber />
        </mesh>
        <mesh geometry={g.tag} position={[0.03, -0.92, 0.52]} castShadow>
          <Plastic color={palette.sun} rough={0.5} />
        </mesh>
      </group>
    </group>
  )
}

const cardboard = "#cfa878"

export function Parcel({ shut, ...props }: GroupProps & { readonly shut: number }) {
  const [w, h, d, wall] = [3.5, 1.35, 3.1, 0.07]
  const g = useMemo(
    () => ({
      long: slab(w, h, wall, 0.02, 0.012),
      short: slab(d - wall, h, wall, 0.02, 0.012),
      base: slab(w - wall, d - wall, wall, 0.02, 0.012),
      flap: slab(w - 0.04, d / 2 - 0.02, wall * 0.8, 0.03, 0.012),
      label: slab(1.15, 0.62, 0.012, 0.05, 0.004),
      tape: slab(0.34, d + 0.01, 0.012, 0.01, 0.004),
    }),
    [w, h, d, wall],
  )
  const card = <meshStandardMaterial color={cardboard} roughness={0.86} />
  return (
    <group {...props}>
      <mesh geometry={g.base} position={[0, wall / 2, 0]} rotation={[-Math.PI / 2, 0, 0]} {...cast}>
        {card}
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={g.long} position={[0, h / 2, (side * d) / 2]} {...cast}>
          {card}
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={g.short} position={[(side * (w - wall)) / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]} {...cast}>
          {card}
        </mesh>
      ))}
      {[1, -1].map((side) => (
        <group key={side} position={[0, h + wall / 2, (side * d) / 2]} rotation={[side * 2.35 * (1 - shut), 0, 0]}>
          <mesh geometry={g.flap} position={[0, 0, (-side * d) / 4]} rotation={[-Math.PI / 2, 0, 0]} {...cast}>
            {card}
          </mesh>
        </group>
      ))}
      <mesh geometry={g.tape} position={[0, h + wall + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={shut === 1}>
        <meshStandardMaterial color={palette.sky} roughness={0.4} />
      </mesh>
      <mesh geometry={g.label} position={[-0.85, h * 0.55, d / 2 + wall / 2 + 0.006]}>
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      <mesh geometry={g.label} scale={[0.72, 0.3, 1]} position={[-0.85, h * 0.6, d / 2 + wall / 2 + 0.018]}>
        <meshStandardMaterial color={palette.sky} roughness={0.5} />
      </mesh>
    </group>
  )
}

function dayTexture(day: number): CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 400
  const c = canvas.getContext("2d")
  if (c) {
    c.fillStyle = palette.ink
    c.font = `780 330px ${getComputedStyle(document.documentElement).getPropertyValue("--font-head") || "sans-serif"}`
    c.fontStretch = "expanded"
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText(`${day}`, 256, 218, 480)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function DeskCalendar({ day, ...props }: GroupProps & { readonly day: number }) {
  const g = useMemo(
    () => ({
      body: slab(3.9, 4.0, 0.8, 0.56, 0.2),
      page: slab(3.36, 2.62, 0.16, 0.34, 0.06),
      cell: slab(0.56, 0.44, 0.1, 0.12, 0.035),
    }),
    [],
  )
  const texture = useMemo(() => (day > 0 ? dayTexture(day) : null), [day])
  return (
    <group {...props}>
      <mesh geometry={g.body} {...cast}>
        <Plastic color={palette.sky} />
      </mesh>
      <mesh geometry={g.page} position={[0, -0.46, 0.44]} {...cast}>
        <Plastic color={palette.white} rough={0.5} />
      </mesh>
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 1.86, 0.12]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.46, 0.13, 20, 48]} />
          <Metal />
        </mesh>
      ))}
      {texture ? (
        <mesh position={[0, -0.46, 0.53]}>
          <planeGeometry args={[3.07, 2.4]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} />
        </mesh>
      ) : (
        [0.72, 0, -0.72].flatMap((y) =>
          [-0.95, 0, 0.95].map((x) => (
            <mesh key={`${x}${y}`} geometry={g.cell} position={[x, y - 0.46, 0.55]}>
              <Plastic color={x === 0 && y === 0 ? palette.sun : "#c5d5e2"} rough={0.5} />
            </mesh>
          )),
        )
      )}
    </group>
  )
}

const ink = "#0e1829"
const travelers = [
  { body: palette.sky, turn: -0.42, lean: -0.03, smile: false },
  { body: palette.sun, turn: 0.34, lean: 0.05, smile: true },
  { body: ink, turn: -0.3, lean: 0.02, smile: false },
  { body: palette.sky, turn: 0.42, lean: 0.04, smile: true },
  { body: palette.sun, turn: -0.36, lean: -0.05, smile: false },
] as const

export function Traveler({ look, ...props }: GroupProps & { readonly look: number }) {
  const { body, turn, lean, smile } = travelers[look % travelers.length] ?? travelers[0]
  const shell = useMemo(() => {
    const scale = 0.108
    const outline = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${mascotShell}"/></svg>`).paths.flatMap((path) => SVGLoader.createShapes(path))
    const shapes = outline.map((shape) => new Shape(shape.getPoints(20).map(({ x, y }) => new Vector2((x - 32) * scale, (32.5 - y) * scale))))
    const geometry = new ExtrudeGeometry(shapes, { depth: 1.3, bevelEnabled: true, bevelSize: 0.2, bevelOffset: -0.2, bevelThickness: 0.3, bevelSegments: 10 })
    geometry.translate(0, 0, -0.65)
    return geometry
  }, [])
  const mark = body === palette.sun ? ink : palette.white
  return (
    <group {...props} rotation={[0.04, turn, 0.12 + lean, "ZYX"]}>
      <mesh geometry={shell} {...cast}>
        <Plastic color={body} />
      </mesh>
      {[-0.594, 0.594].map((x) =>
        smile ? (
          <mesh key={x} position={[x, 0.08, 0.96]}>
            <torusGeometry args={[0.27, 0.085, 16, 32, Math.PI]} />
            <Plastic color={mark} rough={0.5} />
          </mesh>
        ) : (
          <mesh key={x} position={[x, 0.2, 0.94]} scale={[1, 1.12, 0.35]}>
            <sphereGeometry args={[0.31, 32, 24]} />
            <Plastic color={mark} rough={0.5} />
          </mesh>
        ),
      )}
    </group>
  )
}
