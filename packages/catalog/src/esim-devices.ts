import data from "./data/esim-devices.json" with { type: "json" }

export type DeviceKind = "hp" | "tablet" | "jam"

interface DeviceGroup {
  readonly kind: DeviceKind
  readonly brand: string
  readonly models: ReadonlyArray<string>
}

const esimDevices = data as ReadonlyArray<DeviceGroup>

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9+]/g, "")

const matches = (name: string, word: string) => name.split(/\s+/).some((part) => plain(part).startsWith(word)) || (/[a-z]\d/.test(word) && plain(name).includes(word))

export function searchDevices(query: string, kind: DeviceKind): ReadonlyArray<DeviceGroup> {
  const words = query.split(/\s+/).map(plain).filter(Boolean)
  return esimDevices
    .filter((group) => group.kind === kind)
    .map((group) => ({ ...group, models: group.models.filter((model) => words.every((word) => matches(`${group.brand} ${model}`, word))) }))
    .filter((group) => group.models.length > 0)
}
