const gap = 5_000

export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return
  const check = () => fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/katalog`, { method: "POST" }).catch(() => undefined)
  setInterval(check, gap).unref()
  setTimeout(check, 500).unref()
}
