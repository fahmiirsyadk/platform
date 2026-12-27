"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

const ProductShot = dynamic(() => import("@rent/art/scene").then((m) => m.ProductShot), { ssr: false })
const JourneyShot = dynamic(() => import("@rent/art/scene").then((m) => m.JourneyShot), { ssr: false })

export function StudioShot({ model }: { readonly model: string }) {
  const [turn, setTurn] = useState(-0.45)
  const [day, setDay] = useState(0)
  useEffect(() => {
    Object.assign(window, { setTurn, setDay })
  }, [])
  const scene = model.startsWith("adegan-") ? model.slice("adegan-".length) : null
  return (
    <div id="shot" className="fixed inset-0 z-50">
      <style>{"html,body{background:transparent!important}body>:not(main,script,style),nextjs-portal{display:none!important}"}</style>
      {scene ? <JourneyShot scene={scene} /> : <ProductShot model={model} turn={turn} day={day} />}
    </div>
  )
}
