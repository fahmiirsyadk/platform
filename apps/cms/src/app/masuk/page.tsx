import { Wordmark } from "@rent/art/brand"
import type { Metadata } from "next"
import { SignInForm } from "@/features/sign-in/form"

export const metadata: Metadata = { title: "Masuk" }

export default function Page() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-md content-center gap-6 p-6">
      <div>
        <Wordmark className="h-auto w-44 text-brand" />
        <h1 className="mt-5 text-heading font-semibold">Masuk untuk staf</h1>
      </div>
      <SignInForm />
    </div>
  )
}
