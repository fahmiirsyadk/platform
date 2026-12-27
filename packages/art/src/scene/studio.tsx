"use client"

import { useThree } from "@react-three/fiber"
import { useEffect } from "react"
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene } from "three"

function softboxes(): Scene {
  const scene = new Scene()
  const add = (color: string, power: number, size: readonly [number, number, number], at: readonly [number, number, number]) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }))
    mesh.position.set(...at)
    mesh.lookAt(0, 0, 0)
    scene.add(mesh)
  }
  scene.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: "#8fa3b5", side: BackSide })))
  add("#ffffff", 9, [14, 7, 0.1], [0, 15, 5])
  add("#ffffff", 7, [3, 16, 0.1], [-15, 4, 6])
  add("#dff3ff", 3.2, [7, 12, 0.1], [15, 3, 7])
  add("#ffffff", 5, [2, 12, 0.1], [9, 6, -12])
  add("#0e1829", 1, [30, 10, 0.1], [0, -12, 4])
  return scene
}

interface StudioProps {
  readonly shadows?: boolean
  readonly reach?: number
}

export function Studio({ shadows = false, reach = 7 }: StudioProps) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const target = pmrem.fromScene(softboxes(), 0.025)
    scene.environment = target.texture
    scene.environmentIntensity = 0.72
    return () => {
      scene.environment = null
      target.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return (
    <directionalLight
      position={[-6, 11, 8]}
      intensity={1.9}
      castShadow={shadows}
      shadow-mapSize={[2048, 2048]}
      shadow-radius={9}
      shadow-blurSamples={18}
      shadow-bias={-0.0006}
    >
      <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 1, 34]} />
    </directionalLight>
  )
}
