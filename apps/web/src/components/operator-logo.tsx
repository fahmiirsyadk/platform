import { RadioTowerIcon } from "lucide-react"
import Image from "next/image"

const files: Readonly<Record<string, string>> = {
  KDDI: "kddi",
  SoftBank: "soft-bank",
  "SK Telecom": "sk-telecom",
  "T-Mobile": "t-mobile",
  "U Mobile": "u-mobile",
  DTAC: "dtac",
  Vinaphone: "vinaphone",
}

export const OperatorLogo = ({ name }: { readonly name: string }) => (
  <span aria-hidden="true" className="operator-logo">
    {files[name] ? <Image src={`/operator/${files[name]}.png`} alt="" width={203} height={61} unoptimized /> : <RadioTowerIcon className="size-6" strokeWidth={2} absoluteStrokeWidth />}
  </span>
)
