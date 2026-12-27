import { askConsultant } from "@rent/catalog"
import { Inked, Mascot, keyClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { PersonPhoto } from "@/components/person-photo"

interface AskCardProps {
  readonly place: string
  readonly message: string
}

export const AskCard = ({ place, message }: AskCardProps) => {
  const t = useTranslations("destination.ask")
  return (
    <Inked tone="brand" shape="belok" className="grid content-start justify-items-start overflow-clip rounded-dock p-7 md:p-9">
      <Mascot mood="chat" size={64} />
      <h3 className="display mt-5 text-heading">{t("title")}</h3>
      <p className="mt-2 max-w-[36ch]">{t("text", { place })}</p>
      <p className="chat-bubble tone-plain mt-6">{message}</p>
      <a href={askConsultant(message)} target="_blank" rel="noreferrer" className={keyClass("sun", "lg", "group mt-6")}>
        {t("send")}
        <ArrowRightIcon aria-hidden="true" className="size-5 transition-[translate] duration-250 ease-stop group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
      </a>
      <PersonPhoto shot="4-konsultan" alt={t("photoAlt")} duotone sizes="(width < 1024px) 100vw, 35vw" className="-mx-7 -mb-7 mt-4 aspect-4/3 w-[calc(100%+3.5rem)] md:-mx-9 md:-mb-9 md:w-[calc(100%+4.5rem)]" />
    </Inked>
  )
}
