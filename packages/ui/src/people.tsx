import { useUiWords } from "./language.tsx"
import { Stepper } from "./stepper.tsx"

export interface CrewProps {
  readonly value: number
  readonly share?: { readonly size: number; readonly name: string } | undefined
  readonly mini?: boolean
}

const LOOKS = 5

function Party({ from, count, row }: { readonly from: number; readonly count: number; readonly row: number }) {
  const back = count > row ? Math.ceil(count / 2) : 0
  const people = Array.from({ length: count }, (_, i) => from + i)
  return (
    <span className="crew-party" data-rows={back > 0 ? 2 : 1}>
      {[people.slice(0, back), people.slice(back)].map((line, i) =>
        line.length > 0 ? (
          <span key={i} className="crew-line">
            {line.map((n) => (
              <span key={n} className="crew-one" style={{ "--look": n % LOOKS } as React.CSSProperties} />
            ))}
          </span>
        ) : null,
      )}
    </span>
  )
}

export function Crew({ value, share, mini = false }: CrewProps) {
  if (mini) {
    const count = Math.min(value, LOOKS)
    return (
      <span aria-hidden="true" className="crew-mini" data-count={count}>
        <Party from={0} count={count} row={2} />
      </span>
    )
  }
  const size = share?.size ?? value
  const groups = Array.from({ length: Math.ceil(value / size) }, (_, i) => Math.min(size, value - i * size))
  return (
    <div aria-hidden="true" className="crew" data-many={groups.length > 1 || value > 5 || undefined} data-groups={Math.min(groups.length, 3)}>
      {groups.map((count, i) => (
        <div key={i} className="crew-group">
          <Party from={i * size} count={count} row={8} />
          {share ? (
            <span className="crew-share">
              {share.name} {i + 1}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export interface PeoplePickerProps extends Omit<CrewProps, "mini"> {
  readonly onValueChange: (value: number) => void
  readonly max: number
  readonly label: string
}

export const PeoplePicker = ({ value, onValueChange, max, label, share }: PeoplePickerProps) => {
  const { people } = useUiWords()
  return (
    <div className="@container">
      <div className="grid items-center gap-x-8 gap-y-4 @md:grid-cols-[minmax(0,1fr)_13rem]">
        <Crew value={value} share={share} />
        <Stepper label={label} unit={people(value)} value={value} max={max} onValueChange={onValueChange} />
      </div>
    </div>
  )
}
