import { Archivo, Damion, Geist } from "next/font/google"

const geist = Geist({ variable: "--font-geist", preload: false })
const archivo = Archivo({ variable: "--font-archivo", axes: ["wdth"], preload: false })
const damion = Damion({ variable: "--font-damion", weight: "400", preload: false })

export const fonts = `${geist.variable} ${archivo.variable} ${damion.variable}`
