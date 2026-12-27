import { cn } from "@rent/ui"
import Image from "next/image"
import { type PersonShot, personShot } from "@/content/people"

interface PersonPhotoProps {
  readonly shot: PersonShot
  readonly alt: string
  readonly sizes: string
  readonly duotone?: boolean
  readonly className?: string
}

export function PersonPhoto({ shot, alt, sizes, duotone, className }: PersonPhotoProps) {
  const file = personShot(shot)
  if (!file) return null
  return (
    <div className={cn("relative overflow-clip", duotone ? "person-duotone" : "photo-edge", className)}>
      <Image src={file.src} alt={alt} fill sizes={sizes} quality={90} className="object-cover" />
    </div>
  )
}
