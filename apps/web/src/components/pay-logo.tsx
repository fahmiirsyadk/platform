import Image from "next/image"
import { cn } from "@rent/ui"

const files = {
  Visa: [99, 32],
  Mastercard: [53, 32],
  JCB: [42, 32],
  QRIS: [87, 32],
  BCA: [102, 32],
  Mandiri: [110, 32],
  BNI: [110, 32],
  Permata: [129, 32],
} as const

export const hasLogo = (name: string): name is keyof typeof files => name in files

export const PayLogo = ({ name, className }: { readonly name: string; readonly className?: string }) => (
  <span className={cn("pay-logo", className)}>
    {hasLogo(name) ? <Image src={`/bayar/${name.toLowerCase()}.webp`} alt={name} width={files[name][0]} height={files[name][1]} unoptimized /> : name}
  </span>
)

export const PayLogos = ({ names }: { readonly names: ReadonlyArray<string> }) => (
  <span className="mt-2 flex flex-wrap gap-1.5">
    {names.map((name) => (
      <PayLogo key={name} name={name} />
    ))}
  </span>
)
