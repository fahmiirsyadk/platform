import type { MessageTemplate, ProductKind } from "@rent/domain"

export type CustomerTemplate = Exclude<MessageTemplate, `staff_${string}`>

export interface Facts {
  readonly code: string
  readonly name: string
  readonly kind: ProductKind
  readonly invoice: string | null
  readonly invoiceUrl: string
  readonly payClock: string
  readonly payDate: string
  readonly end: string
  readonly lateFee: string
  readonly esims: number
  readonly receipt: string | null
  readonly pickup: string
  readonly refund: string | null
  readonly answer: ReadonlyArray<string>
}

export interface Letter {
  readonly subject: string
  readonly paragraphs: ReadonlyArray<string>
  readonly button: string
}

export interface Letters {
  readonly footer: string
  readonly code: (code: string, minutes: number) => Omit<Letter, "button">
  readonly clock: (hours: string, minutes: string) => string
  readonly months: ReadonlyArray<string>
  readonly amount: (digits: string) => string
  readonly noEnd: string
  readonly anyBooth: string
  readonly chosenPlace: string
  readonly write: { readonly [T in CustomerTemplate]: (facts: Facts) => Letter }
}
