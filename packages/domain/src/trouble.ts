import { Schema } from "effect"

export const Trouble = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  note: Schema.String,
  href: Schema.NullOr(Schema.String),
  since: Schema.Number,
})
export type Trouble = typeof Trouble.Type
