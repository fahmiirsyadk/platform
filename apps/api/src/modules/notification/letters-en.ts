import type { Letters } from "./letters.ts"

const the = { wifi: "the modem", esim: "the eSIM", sim: "the SIM card" } as const
const your = { wifi: "Your modem", esim: "Your eSIM", sim: "Your SIM card" } as const
const thanks = { wifi: "renting a modem from us", esim: "buying an eSIM from us", sim: "buying a SIM card from us" } as const

const hi = (name: string) => `Hi ${name}.`
const see = "View order"

export const english: Letters = {
  footer: "Reroute, internet for your trip.",
  code: (code, minutes) => ({
    subject: `${code} is your Reroute sign-in code`,
    paragraphs: [
      `Your sign-in code: ${code}`,
      `Enter it on the sign-in page within ${minutes} minutes. After that it stops working.`,
      "Don't give this code to anyone, even someone who says they're from Reroute. If you didn't ask for it, you can ignore this message.",
    ],
  }),
  clock: (hours, minutes) => `${hours}:${minutes} Jakarta time`,
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  amount: (digits) => `Rp${digits.replaceAll(".", ",")}`,
  noEnd: "the agreed date",
  anyBooth: "the Reroute booth at the airport.",
  chosenPlace: "the place you chose.",
  write: {
    order_created: ({ code, name, kind, payClock, payDate }) => ({
      subject: `We have your order ${code}`,
      paragraphs: [hi(name), `We have your order ${code}. Pay before ${payClock} on ${payDate} so we can keep ${the[kind]} ready for you.`],
      button: see,
    }),
    pay_soon: ({ code, name, kind, payClock }) => ({
      subject: `Time to pay for order ${code} is almost up`,
      paragraphs: [hi(name), `Order ${code} hasn't been paid yet. Time runs out at ${payClock}. Pay now so we don't release ${the[kind]}.`],
      button: "Pay now",
    }),
    order_paid: ({ code, name, invoice, invoiceUrl }) => ({
      subject: `We received your payment for ${code}`,
      paragraphs: [hi(name), `Thank you, order ${code} is paid. ${invoice ? `Your invoice number is ${invoice}.` : "Your invoice is ready."}`, `You can print the invoice or save it as a PDF: ${invoiceUrl}`],
      button: see,
    }),
    order_expired: ({ code, name }) => ({
      subject: `Order ${code} has expired`,
      paragraphs: [hi(name), `Order ${code} has expired because it wasn't paid. You can order again any time.`],
      button: see,
    }),
    late_payment: ({ code, name, kind }) => ({
      subject: `Your payment for order ${code} came in late`,
      paragraphs: [hi(name), `Your payment for order ${code} arrived after the time ran out. We'll check whether ${the[kind]} is still available and let you know. If we can't go ahead, we'll return your money.`],
      button: see,
    }),
    esim_issued: ({ code, name, esims }) => ({
      subject: esims > 1 ? `The eSIMs for ${code} are ready` : `The eSIM for ${code} is ready`,
      paragraphs: [
        hi(name),
        esims > 1
          ? `${esims} eSIMs for order ${code} are ready. The QR codes are on your order page, one for each phone. Only share them with the people travelling with you.`
          : `The eSIM for order ${code} is ready. The QR code is on your order page. Don't share it with anyone.`,
      ],
      button: "Open the eSIM page",
    }),
    issue_failed: ({ code, name }) => ({
      subject: `We couldn't issue the eSIM for ${code} yet`,
      paragraphs: [hi(name), `We tried several times but couldn't issue the eSIM for order ${code} yet. One of our consultants will contact you.`],
      button: see,
    }),
    shipped: ({ code, name, kind, receipt }) => ({
      subject: `${your[kind]} for ${code} has been sent`,
      paragraphs: [hi(name), `${your[kind]} has been sent.${receipt ? ` The receipt number is ${receipt}.` : ""} Track the delivery on your order page.`],
      button: "Track order",
    }),
    ready_for_pickup: ({ code, name, kind, pickup }) => ({
      subject: `${your[kind]} is ready for pickup`,
      paragraphs: [hi(name), `${your[kind]} for order ${code} is ready to pick up at ${pickup}`, "Bring your order code when you pick it up."],
      button: see,
    }),
    return_soon: ({ code, name, end }) => ({
      subject: "Your modem rental ends tomorrow",
      paragraphs: [hi(name), `Your modem rental for order ${code} ends tomorrow, ${end}. Don't forget to return the modem. Your order page explains how.`],
      button: "How to return it",
    }),
    return_due: ({ code, name, end }) => ({
      subject: "Your modem isn't back yet",
      paragraphs: [hi(name), `Your modem rental for order ${code} ended on ${end}. Please send it back as soon as you can. Your order page explains how.`],
      button: see,
    }),
    overdue: ({ code, name, end, lateFee }) => ({
      subject: `Your modem for ${code} is overdue`,
      paragraphs: [hi(name), `Your modem for order ${code} isn't back yet, and the rental ended on ${end}. The late fee is ${lateFee} a day. Please return it as soon as you can.`],
      button: see,
    }),
    return_received: ({ code, name }) => ({
      subject: "We have your modem",
      paragraphs: [hi(name), `We have the modem from order ${code}. Thank you. We're checking it now, and you'll find the news on your order page.`],
      button: see,
    }),
    damage_found: ({ code, name }) => ({
      subject: "We need to talk about your modem",
      paragraphs: [hi(name), `We checked the modem from order ${code} and need to talk about its condition. One of our consultants will contact you.`],
      button: see,
    }),
    account_needed: ({ code, name }) => ({
      subject: `Add a bank account for your refund, order ${code}`,
      paragraphs: [hi(name), `The money for order ${code} is ready to go back to you, but we don't have a bank account to send it to. Add yours on your order page.`],
      button: "Add bank account",
    }),
    refund_sent: ({ code, name, refund }) => ({
      subject: `We've transferred your refund for ${code}`,
      paragraphs: [hi(name), `We've transferred your refund${refund ? ` of ${refund}` : ""} for order ${code}. It usually arrives within 3 working days.`],
      button: see,
    }),
    order_cancelled: ({ code, name }) => ({
      subject: `Order ${code} is cancelled`,
      paragraphs: [hi(name), `Order ${code} has been cancelled. If we owe you any money, we'll write to you separately.`],
      button: see,
    }),
    review: ({ code, name, kind }) => ({
      subject: "How was your trip with Reroute?",
      paragraphs: [hi(name), `Thank you for ${thanks[kind]}. Tell us how order ${code} went.`],
      button: "Write a review",
    }),
    support_answer: ({ code, answer }) => ({
      subject: `Our answer to your report, order ${code}`,
      paragraphs: [`Here is our answer to your report on order ${code}:`, ...answer, "Still having trouble? Write to us again from your order page."],
      button: "Open order",
    }),
  },
}
