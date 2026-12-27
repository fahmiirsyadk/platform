import { type Contact, type Order, readContact } from "@rent/domain"

export const matches = ({ customer }: Order, contact: Contact | null): boolean =>
  contact !== null && [customer.email, customer.whatsapp].some((typed) => readContact(typed)?.value === contact.value)

const tail = (text: string, keep = 4): string => (text.length > keep ? `••••${text.slice(-keep)}` : "••••")
const email = (text: string): string => text.replace(/^(.).*(@.*)$/, "$1•••$2")

export function seenBy(order: Order, contact: Contact | null, creator = false): Order {
  if (matches(order, contact)) return order
  const { delivery, customer, refund } = order
  return {
    ...order,
    customer: { ...customer, email: email(customer.email), whatsapp: tail(customer.whatsapp) },
    delivery:
      delivery.method === "courier"
        ? { ...delivery, address: { ...delivery.address, phone: tail(delivery.address.phone), street: "••••", note: "" } }
        : delivery,
    ...(refund ? { refund: { ...refund, number: tail(refund.number), owner: `${refund.owner.slice(0, 1)}•••` } } : {}),
    esims: creator ? order.esims : [],
  }
}
