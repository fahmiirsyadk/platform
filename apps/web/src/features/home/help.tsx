import { homeQuestions, links } from "@rent/catalog"
import { Headline, Inked, Mascot, QuestionList, keyClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { PersonPhoto } from "@/components/person-photo"
import { useLocal } from "@/i18n/local"

export function Help() {
  const t = useTranslations("home.help")
  const { say } = useLocal()
  return (
    <section id="bantuan" aria-labelledby="judul-bantuan" className="shell band grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <Inked tone="brand" shape="belok" className="grid content-end justify-items-start self-start overflow-clip rounded-dock p-8 pt-24 md:p-10 md:pt-32">
          <Mascot mood="chat" size={84} className="mb-5" />
          <Headline id="judul-bantuan" script={t("script")}>
            {t("title")}
          </Headline>
          <p className="mt-6 max-w-[38ch] text-lead">{t("lead")}</p>
          <a href={links.whatsapp} className={keyClass("sun", "lg", "group mt-7")}>
            {t("ask")}
            <ArrowRightIcon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
          </a>
          <PersonPhoto shot="4-konsultan" alt={t("photo")} duotone sizes="(width < 1024px) 100vw, 40vw" className="-mx-8 -mb-8 mt-4 aspect-square w-[calc(100%+4rem)] md:-mx-10 md:-mb-10 md:w-[calc(100%+5rem)]" />
        </Inked>
        <QuestionList items={homeQuestions().map((question) => say(question))} />
    </section>
  )
}
