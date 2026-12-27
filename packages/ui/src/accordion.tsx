import { PlusIcon } from "lucide-react"
import { AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger, Accordion as Root } from "@ui-sdk/react/accordion"

export interface QuestionListProps {
  readonly items: ReadonlyArray<{ readonly question: string; readonly answer: string }>
}

export function QuestionList({ items }: QuestionListProps) {
  return (
    <Root className="questions">
      {items.map(({ question, answer }) => (
        <AccordionItem key={question} value={question} className="question">
          <AccordionHeader>
            <AccordionTrigger className="question-ask">
              {question}
              <span aria-hidden="true" className="question-mark">
                <PlusIcon className="size-5" strokeWidth={2} absoluteStrokeWidth />
              </span>
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <p className="max-w-[60ch] px-5.5 pt-1 pb-6 text-ink-soft">{answer}</p>
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Root>
  )
}
