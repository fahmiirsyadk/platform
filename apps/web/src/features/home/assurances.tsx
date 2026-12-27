import { Mascot } from "@rent/ui"
import { useTranslations } from "next-intl"

export const Assurances = () => {
  const t = useTranslations("home.assurances")
  const items = [
    { title: t("chatTitle"), text: t("chatText") },
    { title: t("esimTitle"), text: t("esimText") },
    { title: t("modemTitle"), text: t("modemText") },
  ]
  return (
    <section aria-labelledby="judul-jaminan" className="assurances-band">
      <div className="shell assurances">
        <span className="assurances-mascot">
          <Mascot mood="support" size={228} />
        </span>
        <div className="assurances-lead">
          <h2 id="judul-jaminan" className="text-heading">
            {t("title")}
          </h2>
          <p className="mt-2 max-w-[38ch] text-body">{t("lead")}</p>
        </div>
        <ul className="assurances-list">
          {items.map(({ title, text }) => (
            <li key={title}>
              <h3 className="text-body">{title}</h3>
              <p className="mt-1 max-w-[32ch] text-small text-ink-soft">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
