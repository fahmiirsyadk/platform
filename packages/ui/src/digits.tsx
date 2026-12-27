export function Digits({ text, className = "" }: { readonly text: string; readonly className?: string }) {
  const chars = Array.from(text)
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="digits tnum">
        {chars.map((char, i) => {
          const fromRight = chars.length - i
          return /\d/.test(char) ? (
            <span key={fromRight} data-digit="" style={{ "--digit": Number(char), "--i": i } as React.CSSProperties}>
              {Array.from({ length: 10 }, (_, d) => (
                <b key={d}>{d}</b>
              ))}
            </span>
          ) : (
            <span key={fromRight}>{char}</span>
          )
        })}
      </span>
    </span>
  )
}
