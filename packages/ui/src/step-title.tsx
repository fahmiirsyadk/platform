export const StepMark = ({ n }: { readonly n: number }) => (
  <span aria-hidden="true" className="step-mark-script">
    {n}
  </span>
)

export interface StepTitleProps {
  readonly n: number
  readonly title: string
  readonly id?: string
}

export const StepTitle = ({ n, title, id }: StepTitleProps) => (
  <div className="flex items-baseline gap-4">
    <StepMark n={n} />
    <h2 id={id} className="display text-heading">
      {title}
    </h2>
  </div>
)
