"use client"

import { cn } from "cn"
import { Search } from "lucide-react"
import { type ComponentProps, type KeyboardEvent, type ReactNode, useId, useState } from "react"
import { spaced, useDigits } from "../use-digits.ts"
import { Line, Shell, type Shared, wiring } from "./field-shell.tsx"
import { NumberField as NumberRoot, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from "./vendor/reui/number-field.tsx"
import { Checkbox } from "./vendor/ui/checkbox.tsx"
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "./vendor/ui/combobox.tsx"
import { Field, FieldContent, FieldGroup, FieldLabel } from "./vendor/ui/field.tsx"
import { Input } from "./vendor/ui/input.tsx"
import { InputGroup, InputGroupAddon, InputGroupInput } from "./vendor/ui/input-group.tsx"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./vendor/ui/select.tsx"
import { Switch } from "./vendor/ui/switch.tsx"
import { Textarea } from "./vendor/ui/textarea.tsx"

export interface Option {
  readonly value: string
  readonly label: string
}

const box = "h-11 bg-white md:h-10"
const labelIn = (options: ReadonlyArray<Option>) => (value: string) => options.find((option) => option.value === value)?.label ?? value

export const Fields = ({ children }: { readonly children: ReactNode }) => <FieldGroup className="grid items-start gap-5 sm:grid-cols-2">{children}</FieldGroup>

export interface TextFieldProps extends Shared, Omit<ComponentProps<typeof Input>, "className" | "id"> {
  readonly action?: ReactNode
}

export function TextField({ label, hint, error, full = false, action, ...input }: TextFieldProps) {
  const id = useId()
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full} action={action}>
      <Input {...input} {...wiring(id, { hint, error })} className={box} />
    </Shell>
  )
}

export interface LongFieldProps extends Shared, Omit<ComponentProps<typeof Textarea>, "className" | "id"> {}

export function LongField({ label, hint, error, full = false, ...input }: LongFieldProps) {
  const id = useId()
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      <Textarea {...input} {...wiring(id, { hint, error })} className="bg-white" />
    </Shell>
  )
}

interface Digits extends Omit<TextFieldProps, "value" | "onChange" | "defaultValue" | "ref"> {
  readonly value: string
  readonly onValueChange: (digits: string) => void
}

export interface DigitsFieldProps extends Digits {
  readonly groups: ReadonlyArray<number>
  readonly clean?: (digits: string) => string
}

export function DigitsField({ value, onValueChange, groups, clean, ...field }: DigitsFieldProps) {
  return <TextField {...field} {...useDigits({ value, onValueChange, clean, format: (digits) => spaced(digits, groups) })} />
}

const thousands = new Intl.NumberFormat("id-ID")

export function MoneyField({ value, onValueChange, label, hint, error, full = false, action, ...input }: Digits) {
  const id = useId()
  const digits = useDigits({ value, onValueChange, format: (plain) => (plain === "" ? "" : /^\d+$/.test(plain) ? thousands.format(Number(plain)) : plain) })
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full} action={action}>
      <InputGroup className={box}>
        <InputGroupAddon>Rp</InputGroupAddon>
        <InputGroupInput autoComplete="off" {...input} {...digits} {...wiring(id, { hint, error })} className="tnum h-full" />
      </InputGroup>
    </Shell>
  )
}

export interface NumberFieldProps extends Shared {
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly decimals?: number
  readonly signed?: boolean
}

export function NumberField({ label, hint, error, full = false, value, onValueChange, decimals = 0, signed = false }: NumberFieldProps) {
  const id = useId()
  const { id: _, ...described } = wiring(id, { hint, error })
  const steps = decimals === 0
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      <NumberRoot
        id={id}
        locale="id-ID"
        value={value === "" ? null : Number(value)}
        onValueChange={(next) => onValueChange(next === null ? "" : String(next))}
        step={10 ** -decimals}
        format={{ maximumFractionDigits: decimals }}
        {...(signed ? {} : { min: 0 })}
      >
        <NumberFieldGroup className={cn("h-11 bg-white md:h-10", error && "border-destructive ring-3 ring-destructive/20")}>
          {steps ? <NumberFieldDecrement aria-label={`Kurangi ${label}`} /> : null}
          <NumberFieldInput {...described} aria-roledescription={undefined} autoComplete="off" className={cn("text-base md:text-sm", !steps && "text-start")} />
          {steps ? <NumberFieldIncrement aria-label={`Tambah ${label}`} /> : null}
        </NumberFieldGroup>
      </NumberRoot>
    </Shell>
  )
}

export interface SearchFieldProps {
  readonly label: string
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly className?: string
}

export const SearchField = ({ label, value, onValueChange, className }: SearchFieldProps) => (
  <InputGroup className={cn(box, className)}>
    <InputGroupAddon>
      <Search aria-hidden absoluteStrokeWidth strokeWidth={1.5} />
    </InputGroupAddon>
    <InputGroupInput type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onValueChange(event.currentTarget.value)} className="h-full" />
  </InputGroup>
)

export interface WordsFieldProps extends Shared {
  readonly value: ReadonlyArray<string>
  readonly onValueChange: (value: ReadonlyArray<string>) => void
}

export function WordsField({ label, hint, error, full = true, value, onValueChange }: WordsFieldProps) {
  const id = useId()
  const [typed, setTyped] = useState("")
  const add = (text: string) => {
    const fresh = [...new Set([...value, ...text.split(",").map((word) => word.trim()).filter(Boolean)])]
    if (fresh.length > value.length) onValueChange(fresh)
    setTyped("")
  }
  const onEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return
    event.preventDefault()
    add(typed)
  }
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      <Combobox
        multiple
        allowCustomValue
        open={false}
        value={[...value]}
        onValueChange={(next: ReadonlyArray<string>) => onValueChange(next)}
        query={typed}
        onQueryChange={(text) => (text.includes(",") ? add(text) : setTyped(text))}
      >
        <ComboboxChips className="min-h-11 bg-white md:min-h-10">
          {value.map((word) => (
            <ComboboxChip key={word} value={word} className="h-7 pl-2">
              {word}
            </ComboboxChip>
          ))}
          <ComboboxChipsInput {...wiring(id, { hint, error })} autoComplete="off" onBlur={() => add(typed)} onKeyDown={onEnter} placeholder={value.length > 0 ? "Tambah lagi" : ""} className="h-7 pl-1.5 text-base md:text-sm" />
        </ComboboxChips>
      </Combobox>
    </Shell>
  )
}

export interface SelectFieldProps extends Shared {
  readonly options: ReadonlyArray<Option>
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly placeholder?: string
  readonly optional?: boolean
  readonly compact?: boolean
}

export function SelectField({ label, hint, error, full = false, options, value, onValueChange, placeholder = "Pilih", optional = false, compact = false }: SelectFieldProps) {
  const id = useId()
  const chosen = value === "" ? null : value
  const pick = (next: unknown) => onValueChange(typeof next === "string" ? next : "")
  const control =
    options.length > 8 || optional ? (
      <Combobox value={chosen} onValueChange={pick} itemToLabel={labelIn(options)} autoHighlight="always">
        <ComboboxInput {...wiring(id, { hint, error })} aria-label={compact ? label : undefined} placeholder={placeholder} showClear={optional && chosen !== null} onFocus={(event) => event.currentTarget.select()} className={cn(box, compact ? "w-full sm:w-52" : "w-full")} />
        <ComboboxContent>
          <ComboboxEmpty>Tidak ketemu. Coba kata lain.</ComboboxEmpty>
          <ComboboxList aria-label={label}>
            {options.map((option) => (
              <ComboboxItem key={option.value} value={option.value} label={option.label} className="min-h-10 md:min-h-8">
                {option.label}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    ) : (
      <Select items={[...options]} value={chosen} onValueChange={pick}>
        <SelectTrigger {...wiring(id, { hint, error })} aria-label={compact ? label : undefined} className={cn("h-11! bg-white md:h-10!", compact ? "w-full sm:w-52" : "w-full")}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false} className="p-1">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} className="min-h-10 md:min-h-8">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  return compact ? (
    control
  ) : (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      {control}
    </Shell>
  )
}

export interface ManyFieldProps extends Shared {
  readonly options: ReadonlyArray<Option>
  readonly value: ReadonlyArray<string>
  readonly onValueChange: (value: ReadonlyArray<string>) => void
}

export function ManyField({ label, hint, error, full = true, options, value, onValueChange }: ManyFieldProps) {
  const id = useId()
  const anchor = useComboboxAnchor()
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      <Combobox multiple value={[...value]} onValueChange={(next: ReadonlyArray<string>) => onValueChange(next)} itemToLabel={labelIn(options)} autoHighlight="always">
        <ComboboxChips ref={anchor} className="min-h-11 bg-white md:min-h-10">
          <ComboboxValue>
            {(chosen: ReadonlyArray<string>) =>
              chosen.map((one) => (
                <ComboboxChip key={one} value={one} className="h-7 pl-2">
                  {labelIn(options)(one)}
                </ComboboxChip>
              ))
            }
          </ComboboxValue>
          <ComboboxChipsInput {...wiring(id, { hint, error })} placeholder={value.length > 0 ? "Tambah lagi" : "Pilih"} className="h-7 pl-1.5 text-base md:text-sm" />
        </ComboboxChips>
        <ComboboxContent anchor={anchor}>
          <ComboboxEmpty>Tidak ketemu. Coba kata lain.</ComboboxEmpty>
          <ComboboxList aria-label={label}>
            {options.map((option) => (
              <ComboboxItem key={option.value} value={option.value} label={option.label} className="min-h-10 md:min-h-8">
                {option.label}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Shell>
  )
}

interface OnOff extends Shared {
  readonly checked: boolean
  readonly onCheckedChange: (checked: boolean) => void
}

const Beside = ({ id, label, hint, error, full, control }: Shared & { readonly id: string; readonly control: ReactNode }) => (
  <Field orientation="horizontal" data-invalid={error ? true : undefined} className={cn("min-h-10", full && "sm:col-span-2")}>
    {control}
    <FieldContent>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Line id={id} hint={hint} error={error} />
    </FieldContent>
  </Field>
)

export function CheckField({ checked, onCheckedChange, full = true, ...shared }: OnOff) {
  const id = useId()
  return <Beside {...shared} id={id} full={full} control={<Checkbox {...wiring(id, shared)} checked={checked} onCheckedChange={(next) => onCheckedChange(next === true)} className="bg-white" />} />
}

export function SwitchField({ checked, onCheckedChange, full = true, ...shared }: OnOff) {
  const id = useId()
  return <Beside {...shared} id={id} full={full} control={<Switch {...wiring(id, shared)} checked={checked} onCheckedChange={(next) => onCheckedChange(next)} />} />
}

export interface QuickSwitchProps {
  readonly label: string
  readonly checked: boolean
  readonly disabled?: boolean
  readonly onCheckedChange: (checked: boolean) => void
  readonly children: ReactNode
}

export const QuickSwitch = ({ label, checked, disabled = false, onCheckedChange, children }: QuickSwitchProps) => (
  <span className="inline-flex items-center gap-2.5">
    <Switch aria-label={label} checked={checked} disabled={disabled} onCheckedChange={(next) => onCheckedChange(next)} />
    <span>{children}</span>
  </span>
)
