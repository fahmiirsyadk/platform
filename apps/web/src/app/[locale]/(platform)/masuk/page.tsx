import { Inked } from "@rent/ui"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import Image from "next/image"
import { photos } from "@/content/photos"
import { safePath } from "@/features/account/safe-path"
import { SignInSide } from "@/features/account/sign-in-side"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("signIn") })

export default async function Page({ searchParams }: PageProps<"/[locale]/masuk">) {
  const { lanjut } = await searchParams
  return (
    <Inked tone="brand" shape="beranda" className="entry mb-20 md:mb-28">
      <div className="entry-photo">
        <Image src={photos.masuk} alt="" fill sizes="(width < 1024px) 100vw, 50vw" quality={90} loading="eager" fetchPriority="high" className="object-cover object-[50%_24%]" />
      </div>
      <SignInSide next={safePath(typeof lanjut === "string" ? lanjut : null)} />
    </Inked>
  )
}
