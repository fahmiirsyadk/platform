import type { SupportCase } from "@rent/domain"
import { formatClock, topicLabel } from "@/lib/labels"

export const Conversation = ({ notes, customer }: Pick<SupportCase, "notes" | "customer">) => (
  <ol aria-label="Percakapan" className="grid gap-3">
    {notes.map((note) => (
      <li key={note.id} className={note.from === "staff" ? "ms-8 rounded-lg bg-brand-tint p-3" : "me-8 rounded-lg border border-line p-3"}>
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-caption text-ink-soft">
          <span className="font-semibold text-ink">{note.from === "staff" ? (note.by ?? "Staf") : customer}</span>
          <time dateTime={new Date(note.at).toISOString()} className="tnum">
            {formatClock(note.at)}
          </time>
        </p>
        {note.topic ? <p className="mt-1 text-caption text-ink-soft">{topicLabel[note.topic]}</p> : null}
        <p className="mt-1 whitespace-pre-line wrap-anywhere text-small">{note.text}</p>
      </li>
    ))}
  </ol>
)
