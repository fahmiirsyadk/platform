"use client"

import { Canvas, useThree } from "@react-three/fiber"
import { type ReactNode, useEffect, useMemo } from "react"
import { NeutralToneMapping, PCFSoftShadowMap } from "three"
import { appScreens } from "./apps.ts"
import { Modem, Parcel, Phone, SimCard, Suitcase } from "./models.tsx"
import { palette } from "./palette.ts"
import { type ScreenContent, drawModem, drawPhone, screenTexture } from "./screens.ts"
import { Studio } from "./studio.tsx"

const FLOOR = -2.6

function useScreen({ time, city, price }: ScreenContent) {
  return useMemo(() => {
    const screen = screenTexture(drawModem)
    screen.update({ time, city, price })
    return screen.texture
  }, [time, city, price])
}

function Pickup() {
  const screen = useScreen({ time: "HALO", city: "REROUTE", price: "SIAP PAKAI" })
  return <Modem screen={screen} position={[-0.25, 0.05, 1]} rotation={[0.05, -0.46, -0.1]} scale={1.16} />
}

function Landing() {
  const screen = useScreen({ time: "07:20", city: "TERHUBUNG", price: "5 PERANGKAT" })
  return (
    <>
      <Modem screen={screen} position={[-1.7, -0.92, 2]} rotation={[0, 0.34, 0]} scale={0.8} />
      <Suitcase position={[1.1, FLOOR + 2.05, -0.4]} rotation={[0, -0.5, 0]} scale={0.87} />
      <Suitcase position={[3, FLOOR + 1.4, 1]} rotation={[0, -0.9, 0]} scale={0.59} color="#2b3547" handle={0.9} />
    </>
  )
}

function Sharing({ people }: { readonly people: number }) {
  const screen = useScreen({ time: `${people}`, city: "TERSAMBUNG", price: people > 5 ? "2 MODEM" : "1 MODEM" })
  const apps = useMemo(() => appScreens(["/photos/dest-japan.jpg", "/photos/dest-korea.jpg", "/photos/dest-singapore.jpg"]), [])
  const pair = people > 5
  return (
    <>
      {(pair ? [-0.95, 0.95] : [0]).map((x) => (
        <Modem key={x} screen={screen} strap={false} position={[x, -1, 1]} scale={0.72} rotation={[0, -x * 0.12, 0]} />
      ))}
      {[1.35, 2.1, 2.9].map((radius, i) => (
        <mesh key={radius} position={[0, -0.9, -1.6]}>
          <ringGeometry args={[radius, radius + 0.022, 120]} />
          <meshBasicMaterial color={palette.sky} transparent opacity={0.5 - i * 0.14} />
        </mesh>
      ))}
      {Array.from({ length: people }, (_, i) => {
        const theta = people === 1 ? 0.95 : -1.6 + (3.2 * i) / (people - 1)
        const app = apps[i % apps.length]
        return app ? (
          <Phone key={i} screen={app} position={[Math.sin(theta) * 3.5, -1.05 + Math.cos(theta) * 2.85, -0.7]} rotation={[0, -theta * 0.3, -theta * 0.13]} scale={0.5 - 0.012 * people} />
        ) : null
      })}
    </>
  )
}

function Returning() {
  const screen = useScreen({ time: "SELESAI", city: "SAMPAI JUMPA", price: "DEPOSIT KEMBALI" })
  return (
    <>
      <Modem screen={screen} strap={false} position={[0.15, 0.35, 0.1]} rotation={[-0.42, 0.36, -0.1]} scale={0.72} />
      <Parcel shut={0} position={[0, FLOOR, 0]} rotation={[0, 0.5, 0]} scale={1.12} />
    </>
  )
}

const phoneTilt = [0.06, -0.38, -0.12] as const

function SlideEsim() {
  const qr = useMemo(() => {
    const screen = screenTexture(drawPhone)
    screen.update({ time: "TERPASANG", city: "ONLINE", price: "" })
    return screen.texture
  }, [])
  const apps = useMemo(() => appScreens(["/photos/dest-korea.jpg", "/photos/dest-japan.jpg", "/photos/dest-singapore.jpg"]), [])
  return (
    <>
      {apps[1] ? <Phone screen={apps[1]} position={[1.75, 0.35, -1.6]} rotation={[0.05, -0.62, 0.16]} scale={1.18} /> : null}
      {apps[0] ? <Phone screen={apps[0]} position={[-2.35, 0.1, -1.9]} rotation={[0.04, 0.4, -0.22]} scale={1.1} /> : null}
      <Phone screen={qr} position={[-0.25, -0.35, 1.2]} rotation={[...phoneTilt]} scale={1.3} />
    </>
  )
}

function SlideWifi() {
  const screen = useScreen({ time: "5", city: "TERSAMBUNG", price: "SATU MODEM" })
  const apps = useMemo(() => appScreens(["/photos/dest-japan.jpg", "/photos/dest-korea.jpg", "/photos/dest-europe.jpg"]), [])
  return (
    <>
      {([[-3.5, -0.9, -0.6, 0.45, 0.24], [-2.35, 1.35, -1.6, 0.35, 0.14], [0.1, 2.25, -2.4, 0, 0], [2.6, 1.35, -1.6, -0.35, -0.16], [3.6, -0.9, -0.6, -0.45, -0.26]] as const).map(([x, y, z, ry, rz], i) => {
        const app = apps[i % apps.length]
        return app ? <Phone key={x} screen={app} position={[x, y, z]} rotation={[0, ry, rz]} scale={0.6} /> : null
      })}
      <Modem screen={screen} position={[0, -0.75, 1.4]} rotation={[0.04, -0.3, -0.07]} scale={1.12} />
    </>
  )
}

function SlideSim() {
  const apps = useMemo(() => appScreens(["/photos/dest-europe.jpg", "/photos/dest-malaysia.jpg", "/photos/dest-japan.jpg"]), [])
  return (
    <>
      {apps[0] ? <Phone screen={apps[0]} position={[1.7, 0.45, -1.4]} rotation={[0.05, -0.5, 0.14]} scale={1.2} /> : null}
      <SimCard color={palette.sky} position={[-1.05, -0.45, 1]} rotation={[0.1, 0.42, -0.16]} scale={1.12} />
    </>
  )
}

const Aim = () => {
  const camera = useThree((s) => s.camera)
  useEffect(() => camera.lookAt(0, -0.25, 0), [camera])
  return null
}

const Floor = () => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR, 0]} receiveShadow>
    <planeGeometry args={[60, 40]} />
    <shadowMaterial opacity={0.18} color={palette.ink} />
  </mesh>
)

const floating: Record<string, ReactNode> = { "slide-esim": <SlideEsim />, "slide-wifi": <SlideWifi />, "slide-sim": <SlideSim /> }

const scenes: Record<string, ReactNode> = {
  ambil: <Pickup />,
  mendarat: <Landing />,
  kembali: <Returning />,
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`bagi-${i + 1}`, <Sharing key={i} people={i + 1} />])),
}

export function JourneyShot({ scene }: { readonly scene: string }) {
  return (
    <Canvas
      dpr={1}
      shadows={{ type: PCFSoftShadowMap }}
      camera={{ fov: 28, near: 1, far: 80, position: [0, 1.7, 16.6] }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, toneMapping: NeutralToneMapping }}
    >
      <Aim />
      <Studio shadows />
      {floating[scene] ?? scenes[scene]}
      {scene in floating ? null : <Floor />}
    </Canvas>
  )
}
