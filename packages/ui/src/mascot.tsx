import { cn } from "./cn.ts"

export type MascotMood = "cycle" | "focus" | "split" | "chat" | "sleep" | "happy" | "calm" | "deliver" | "support"

export const mascotShell =
  "M17.5 16.5A3.5 3.5 0 0 1 21 13h7.5a3 3 0 0 1 3 3v.5h7a3 3 0 0 1 3 3v1.5h2.5a5 5 0 0 1 5 5v21.5a4.5 4.5 0 0 1-4.5 4.5h-5.2a2.5 2.5 0 0 1-2.5-2.5V47H27.2v2.5a2.5 2.5 0 0 1-2.5 2.5h-5.2a4.5 4.5 0 0 1-4.5-4.5V23.5a7 7 0 0 1 2.5-5.35V16.5Z"

export interface MascotProps {
  readonly mood?: MascotMood
  readonly size?: number
  readonly className?: string
  readonly label?: string
}

export function Mascot({ mood = "cycle", size = 48, className, label }: MascotProps) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-mood={mood}
      style={{ width: size, height: size }}
      className={cn("mascot", className)}
    >
      <svg viewBox="0 0 64 64" fill="none" className="mascot-svg">
        {mood === "chat" ? (
          <g className="mascot-bubble">
            <rect x="36" y="3" width="24" height="15" rx="7.5" fill="currentColor" />
            <path d="M40 16.5L37.5 22l6.5-3.4z" fill="currentColor" />
            <circle cx="43" cy="10.5" r="1.7" fill="#fff" className="mascot-dot-1" />
            <circle cx="48" cy="10.5" r="1.7" fill="#fff" className="mascot-dot-2" />
            <circle cx="53" cy="10.5" r="1.7" fill="#fff" className="mascot-dot-3" />
          </g>
        ) : null}

        {mood === "sleep" ? (
          <g className="mascot-zzz" fill="currentColor" fontFamily="system-ui, sans-serif">
            <text x="41" y="21" fontSize="7" fontWeight="900" className="mascot-z1">
              z
            </text>
            <text x="47" y="15" fontSize="9.5" fontWeight="900" className="mascot-z2">
              z
            </text>
            <text x="53" y="9" fontSize="11.5" fontWeight="900" className="mascot-z3">
              Z
            </text>
          </g>
        ) : null}

        {mood === "split" ? (
          <g className="mascot-split-layer">
            <rect x="3" y="27" width="15" height="15" rx="3.5" fill="currentColor" className="mascot-p1" />
            <g className="mascot-p2">
              <rect x="24.5" y="27" width="15" height="15" rx="3.5" fill="currentColor" />
              <g className="mascot-p2-eyes">
                <circle cx="29.4" cy="34" r="1.8" className="mascot-eye-fill" />
                <circle cx="34.6" cy="34" r="1.8" className="mascot-eye-fill" />
              </g>
            </g>
            <rect x="46" y="27" width="15" height="15" rx="3.5" fill="currentColor" className="mascot-p3" />
          </g>
        ) : null}

        {mood === "support" ? (
          <g className="mascot-support-bubble">
            <rect x="4" y="0.5" width="21" height="12.5" rx="6.25" className="mascot-bubble-fill" />
            <path d="M19.5 12 L23 16.5 L15.5 12.8 Z" className="mascot-bubble-fill" />
            <rect x="8.8" y="4.8" width="2" height="4" rx="1" fill="#fff" className="mascot-eq-1" />
            <rect x="12.1" y="3.5" width="2" height="6.6" rx="1" fill="#fff" className="mascot-eq-2" />
            <rect x="15.4" y="4.3" width="2" height="5" rx="1" fill="#fff" className="mascot-eq-3" />
            <rect x="18.7" y="5.2" width="2" height="3.2" rx="1" fill="#fff" className="mascot-eq-4" />
          </g>
        ) : null}

        {mood === "deliver" ? (
          <g className="mascot-deliver-wind" stroke="currentColor" strokeLinecap="round" fill="none">
            <line x1="1.5" y1="36.5" x2="7.5" y2="36.5" strokeWidth="2.2" className="mascot-wind-1" />
            <line x1="3" y1="43.5" x2="8.5" y2="43.5" strokeWidth="2" className="mascot-wind-2" />
          </g>
        ) : null}

        <g className="mascot-body">
          {mood === "deliver" ? (
            <>
              <g transform="translate(5.5 14) scale(0.83)">
                <path className="mascot-shell" fill="currentColor" d={mascotShell} />
                <g className="mascot-m8-eyes">
                  <circle cx="28" cy="30.5" r="2.9" className="mascot-eye-fill" />
                  <circle cx="39" cy="30.5" r="2.9" className="mascot-eye-fill" />
                </g>
              </g>
              <g className="mascot-parcel">
                <rect x="19" y="4" width="27" height="17.5" rx="2.5" fill="currentColor" />
                <path d="M21.5 4h22a2.5 2.5 0 0 1 2.5 2.5V9.5H19V6.5A2.5 2.5 0 0 1 21.5 4Z" fill="rgb(14 24 41 / 0.14)" />
                <rect x="30.2" y="4" width="4.6" height="7" rx="0.8" fill="rgb(14 24 41 / 0.22)" />
              </g>
            </>
          ) : (
            <path className="mascot-shell" fill="currentColor" d={mascotShell} />
          )}

          {mood === "cycle" ? (
            <g className="mascot-eyes">
              <g className="mascot-m1-open">
                <circle cx="26.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
                <circle cx="37.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
              </g>
              <g className="mascot-m1-dome">
                <path d="M23.6 31.8a3 3 0 0 1 5.8 0Z" className="mascot-eye-fill" />
                <path d="M34.6 31.8a3 3 0 0 1 5.8 0Z" className="mascot-eye-fill" />
              </g>
            </g>
          ) : null}

          {mood === "focus" ? (
            <g className="mascot-eyes">
              <g className="mascot-m2-eyes">
                <circle cx="26.5" cy="30.5" r="2.8" className="mascot-eye-fill" />
                <circle cx="37.5" cy="30.5" r="2.8" className="mascot-eye-fill" />
              </g>
              <g className="mascot-m2-brows" fill="currentColor">
                <polygon points="22,25.5 31.5,28.8 31,31.4 21.8,29" />
                <polygon points="42,25.5 32.5,28.8 33,31.4 42.2,29" />
              </g>
            </g>
          ) : null}

          {mood === "split" ? (
            <g className="mascot-m3-eyes">
              <circle cx="26.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
              <circle cx="37.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
            </g>
          ) : null}

          {mood === "chat" ? (
            <g className="mascot-m4-eyes">
              <circle cx="26.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
              <circle cx="37.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
            </g>
          ) : null}

          {mood === "calm" ? (
            <g className="mascot-m7-eyes">
              <circle cx="26.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
              <circle cx="37.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
            </g>
          ) : null}

          {mood === "support" ? (
            <>
              <g className="mascot-m9-eyes">
                <circle cx="26.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
                <circle cx="37.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
              </g>
              <g className="mascot-headset">
                <path
                  d="M12.5 31 V24.5 C12.5 12 21 7.5 32.5 7.5 C44 7.5 52.5 12 52.5 24.5 V31"
                  fill="none"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  className="mascot-gear-stroke"
                />
                <rect x="9.5" y="26.5" width="6" height="12.5" rx="3" className="mascot-gear-fill" />
                <rect x="49.5" y="26.5" width="6" height="12.5" rx="3" className="mascot-gear-fill" />
                <circle cx="52.5" cy="30.2" r="1.35" fill="var(--color-sun)" className="mascot-headset-led" />
                <path
                  d="M50.5 36.5 Q47 43 35.5 41.5"
                  fill="none"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  className="mascot-gear-stroke"
                />
                <rect x="30.5" y="39.8" width="6" height="3.4" rx="1.7" className="mascot-gear-fill" />
              </g>
            </>
          ) : null}

          {mood === "sleep" ? (
            <g className="mascot-eyes">
              <g className="mascot-m5-open">
                <circle cx="26.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
                <circle cx="37.5" cy="30.5" r="2.7" className="mascot-eye-fill" />
                <rect x="22.5" y="25.5" width="19" height="4.8" fill="currentColor" className="mascot-m5-lid" />
              </g>
              <g className="mascot-m5-closed" strokeWidth="2.4" strokeLinecap="round" fill="none">
                <path d="M23.8 30.8c1.1 1.9 4.3 1.9 5.4 0" className="mascot-eye-stroke" />
                <path d="M34.8 30.8c1.1 1.9 4.3 1.9 5.4 0" className="mascot-eye-stroke" />
              </g>
            </g>
          ) : null}

          {mood === "happy" ? (
            <g className="mascot-eyes">
              <g className="mascot-m6-arc" strokeWidth="2.5" strokeLinecap="round" fill="none">
                <path d="M23.8 31.4c1.2-2.4 4.2-2.4 5.4 0" className="mascot-eye-stroke" />
                <path d="M34.8 31.4c1.2-2.4 4.2-2.4 5.4 0" className="mascot-eye-stroke" />
              </g>
              <g className="mascot-m6-dash" strokeWidth="2.4" strokeLinecap="round">
                <line x1="24" y1="30.8" x2="29" y2="30.8" className="mascot-eye-stroke" />
                <line x1="35" y1="30.8" x2="40" y2="30.8" className="mascot-eye-stroke" />
              </g>
              <g className="mascot-m6-open">
                <circle cx="26.5" cy="30.5" r="2.8" className="mascot-eye-fill" />
                <circle cx="37.5" cy="30.5" r="2.8" className="mascot-eye-fill" />
              </g>
            </g>
          ) : null}
        </g>
      </svg>
    </span>
  )
}
