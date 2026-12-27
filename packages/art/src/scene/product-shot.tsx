"use client"

import { Canvas, useThree } from "@react-three/fiber"
import { useEffect, useMemo } from "react"
import { NeutralToneMapping } from "three"
import { DeskCalendar, Modem, Phone, SimCard, Suitcase, Traveler } from "./models.tsx"
import { palette } from "./palette.ts"
import { drawModem, drawPhone, screenTexture } from "./screens.ts"
import { Studio } from "./studio.tsx"

const sample = { time: "18:55", city: "TOKYO", price: "RP40.000" }
const ultra = { ...sample, price: "RP150.000", network: "5G" }

function Model({ name, day }: { readonly name: string; readonly day: number }) {
  const screens = useMemo(() => {
    const modem = screenTexture(drawModem)
    const phone = screenTexture(drawPhone)
    modem.update(name === "modem-5g" ? ultra : sample)
    phone.update(sample)
    return { modem: modem.texture, phone: phone.texture }
  }, [name])
  switch (name) {
    case "modem":
      return <Modem screen={screens.modem} strap={false} />
    case "modem-5g":
      return <Modem screen={screens.modem} strap={false} color={palette.ink} />
    case "phone":
      return <Phone screen={screens.phone} />
    case "sim":
      return <SimCard />
    case "suitcase":
      return <Suitcase scale={0.8} position={[0, -0.5, 0]} />
    case "calendar":
      return <DeskCalendar day={day} />
    case "mascot":
      return <Traveler look={day} />
    default:
      return null
  }
}

const Aim = () => {
  const camera = useThree((s) => s.camera)
  useEffect(() => camera.lookAt(0, 0, 0), [camera])
  return null
}

export function ProductShot({ model, turn, day = 0 }: { readonly model: string; readonly turn: number; readonly day?: number }) {
  return (
    <Canvas dpr={2} camera={{ fov: 24, position: [0, 2.6, 13] }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, toneMapping: NeutralToneMapping }}>
      <Aim />
      <Studio />
      <group rotation={[0, turn, -0.12]}>
        <Model name={model} day={day} />
      </group>
    </Canvas>
  )
}
