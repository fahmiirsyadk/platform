import { type Contact, type ContactChannel, type Language, type MessageTemplate, type Order, type Trouble, accountRules, readContact, rentalRules, spoken } from "@rent/domain"
import { booths, office } from "@rent/catalog"
import { english } from "./letters-en.ts"
import { indonesian } from "./letters-id.ts"
import type { Facts, Letters } from "./letters.ts"

export interface ComposeOptions {
  readonly publicUrl: string
  readonly cmsUrl: string
  readonly staffEmail: string
}

export interface Composed {
  readonly to: string
  readonly subject: string
  readonly text: string
  readonly html: string
}

const BRAND = "#00b0f0"

const letters: Readonly<Record<Language, Letters>> = { id: indonesian, en: english }

const rupiah = (amount: number, { amount: written }: Letters = indonesian): string => written(amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."))

const longDate = (iso: string, { months }: Letters): string => {
  const [year, month, day] = iso.split("-").map(Number)
  return `${day} ${months[(month ?? 1) - 1]} ${year}`
}

const wibDate = (ms: number): string => new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10)

const clockWib = (ms: number, { clock }: Letters = indonesian): string => {
  const wib = new Date(ms + 7 * 3_600_000).toISOString()
  return clock(wib.slice(11, 13), wib.slice(14, 16))
}

const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name

const trimSlash = (url: string): string => url.replace(/\/+$/, "")

const escapeHtml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")

interface Body {
  readonly paragraphs: ReadonlyArray<string>
  readonly button?: { readonly label: string; readonly url: string }
}

const render = (subject: string, body: Body, to: string, { footer }: Letters = indonesian): Composed => {
  const textParts = [...body.paragraphs]
  if (body.button) textParts.push(`${body.button.label}: ${body.button.url}`)
  textParts.push(footer)
  const text = textParts.join("\n\n")

  const htmlParts = body.paragraphs.map((p) => `<p style="margin:0 0 16px;">${escapeHtml(p)}</p>`)
  if (body.button) {
    htmlParts.push(
      `<p style="margin:24px 0;"><a href="${escapeHtml(body.button.url)}" style="display:inline-block;background:${BRAND};color:#ffffff;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:12px;">${escapeHtml(body.button.label)}</a></p>`,
    )
  }
  const html = [
    '<!DOCTYPE html><html><body style="margin:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#111111;">',
    '<div style="max-width:560px;margin:0 auto;padding:24px;font-size:16px;line-height:1.5;">',
    ...htmlParts,
    `<p style="margin:32px 0 0;font-size:13px;color:#555555;">${escapeHtml(footer)}</p>`,
    "</div></body></html>",
  ].join("")

  return { to, subject, text, html }
}

const orderLink = ({ publicUrl }: ComposeOptions, { code, language }: Order): string => `${trimSlash(publicUrl)}${language === "en" ? "/en" : ""}/pesanan/${code}`

export const composeCode = ({ value }: Contact, code: string, language: Language = "id"): Composed => {
  const written = letters[language]
  const { subject, paragraphs } = written.code(code, accountRules.codeMinutes)
  return render(subject, { paragraphs }, value, written)
}

export const composeAlert = ({ value }: Contact, cmsUrl: string, now: ReadonlyArray<Trouble>, over: ReadonlyArray<Trouble>): Composed => {
  const [first] = now
  const subject = first ? `Perlu dilihat: ${now.length === 1 ? first.title : `${now.length} gangguan di Reroute`}` : `Sudah pulih: ${over.map(({ title }) => title).join(", ")}`
  return render(
    subject,
    {
      paragraphs: [...now.map(({ title, note, since }) => `${title}, sejak ${clockWib(since)}. ${note}`), ...over.map(({ title }) => `Sudah pulih: ${title}.`)],
      button: { label: "Buka CMS", url: `${trimSlash(cmsUrl)}${first?.href ?? "/"}` },
    },
    value,
  )
}

const recipient = (order: Order, channel: ContactChannel): string => {
  const raw = channel === "email" ? order.customer.email : order.customer.whatsapp
  return readContact(raw)?.value ?? raw.trim()
}

const pickupPlace = ({ delivery, language = "id" }: Order, { anyBooth, chosenPlace }: Letters): string => {
  if (delivery.method === "office") {
    const { name, address, hours } = spoken(office, language)
    return `${name}, ${address}. ${hours}.`
  }
  if (delivery.method !== "booth") return chosenPlace
  const booth = booths.find((b) => b.id === delivery.boothId)
  if (!booth) return anyBooth
  const { name, place, hours } = spoken(booth, language)
  return `${name}. ${place}, ${hours.toLowerCase()}.`
}

const lastSentRefund = (order: Order) =>
  order.refunds
    .filter((r) => r.state === "sent")
    .reduce<(typeof order.refunds)[number] | undefined>((latest, r) => (latest === undefined || (r.sentAt ?? 0) >= (latest.sentAt ?? 0) ? r : latest), undefined)

const factsOf = (order: Order, link: string, written: Letters, answer: string | null): Facts => {
  const refund = lastSentRefund(order)
  const { end } = order.selection
  return {
    code: order.code,
    name: firstName(order.customer.name),
    kind: order.plan.kind,
    invoice: order.invoice,
    invoiceUrl: `${link}/invoice`,
    payClock: clockWib(order.payBefore, written),
    payDate: longDate(wibDate(order.payBefore), written),
    end: end ? longDate(end, written) : written.noEnd,
    lateFee: rupiah(rentalRules.lateFeePerDay, written),
    esims: order.esims.length,
    receipt: order.shipment,
    pickup: pickupPlace(order, written),
    refund: refund ? rupiah(refund.amount, written) : null,
    answer: (answer ?? "").split(/\n+/).map((line) => line.trim()).filter(Boolean),
  }
}

export function compose(template: MessageTemplate, channel: ContactChannel, order: Order, options: ComposeOptions, quote: string | null = null): Composed {
  const { code } = order
  switch (template) {
    case "staff_support":
      return render(
        `Laporan pelanggan: ${code}`,
        { paragraphs: [`Ada laporan masalah untuk pesanan ${code}. Isinya dan kotak jawabannya ada di CMS.`], button: { label: "Buka Bantuan", url: `${trimSlash(options.cmsUrl)}/bantuan` } },
        options.staffEmail,
      )

    case "staff_refund_ready": {
      const ready = order.refunds.filter((r) => r.state === "ready").reduce((sum, r) => sum + r.amount, 0)
      return render(
        `Pengembalian siap ditransfer: ${code}`,
        { paragraphs: [`Pesanan ${code} punya pengembalian siap ditransfer, jumlahnya ${rupiah(ready)}. Isi rekeningnya ada di CMS.`] },
        options.staffEmail,
      )
    }

    case "staff_issue_failed":
      return render(`eSIM gagal terbit: ${code}`, { paragraphs: [`eSIM untuk pesanan ${code} gagal terbit beberapa kali. Perlu dicek manual.`] }, options.staffEmail)

    case "staff_unit_missing":
      return render(`Modem belum kembali: ${code}`, { paragraphs: [`Modem untuk pesanan ${code} belum kembali dan sudah melewati batas. Perlu dicek.`] }, options.staffEmail)

    default: {
      const written = letters[order.language ?? "id"]
      const link = orderLink(options, order)
      const { subject, paragraphs, button } = written.write[template](factsOf(order, link, written, quote))
      return render(subject, { paragraphs, button: { label: button, url: link } }, recipient(order, channel), written)
    }
  }
}
