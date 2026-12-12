import type { GridValue } from "@/lib/schemas/report";
import { GRID_LABELS } from "./labels";

/** Drawn icons for the comparison table, so every symbol looks the same on every device. */
export function GridIcon({ value, size = 18 }: { value: GridValue; size?: number }) {
  const color = GRID_LABELS[value].color;
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden className="inline-block align-[-3px]">
      {value === "strong" && <circle cx="9" cy="9" r="7" fill={color} />}
      {value === "partial" && (
        <>
          <circle cx="9" cy="9" r="6.25" fill="none" stroke={color} strokeWidth="1.5" />
          <path d="M9 2.75 A6.25 6.25 0 0 0 9 15.25 Z" fill={color} />
        </>
      )}
      {value === "weak" && <circle cx="9" cy="9" r="6.25" fill="none" stroke={color} strokeWidth="1.5" />}
      {value === "missing" && <path d="M4.5 4.5 L13.5 13.5 M13.5 4.5 L4.5 13.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />}
      {value === "unknown" && (
        <text x="9" y="13.5" textAnchor="middle" fontSize="13" fontWeight="700" fill={color} fontFamily="var(--font-sans)">
          ?
        </text>
      )}
    </svg>
  );
}
