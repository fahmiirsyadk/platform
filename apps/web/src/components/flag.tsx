export function Flag({ code, className = "w-8" }: { readonly code: string; readonly className?: string }) {
  return (
    <span className={`flag ${className}`}>
      <span className="flag-cloth">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/flags/${code.toLowerCase()}.svg`} alt="" width={40} height={30} loading="lazy" />
      </span>
    </span>
  )
}
