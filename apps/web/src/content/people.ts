import ready from "./people.json" with { type: "json" }

export type PersonShot = "3-rombongan" | "4-konsultan" | "5-booth"

type PlaceShot = `tujuan-${string}`

const files = ready as Partial<Record<PersonShot | PlaceShot, { readonly src: string; readonly ratio: number }>>

export const personShot = (name: PersonShot | PlaceShot) => files[name]
