import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { DashboardGallery } from "./gallery"

export const metadata: Metadata = { title: "Komponen layar kerja", robots: { index: false } }

export default function SystemPage() {
  if (process.env.NODE_ENV === "production") notFound()
  return <DashboardGallery />
}
