import type { Competitor } from "@/lib/schemas/report";
import { BAND_COLORS, BAND_LABELS } from "./labels";
import { formatMoney, parseOwnPrice } from "./format";

interface Props {
  competitors: Competitor[];
  ownName: string;
  ownPricing: string;
  compact?: boolean;
}

const W = 720;
const H = 380;
const M = { left: 58, right: 150, top: 22, bottom: 56 };
const PLOT_W = W - M.left - M.right;
const PLOT_H = H - M.top - M.bottom;
const LANE_X = W - M.right + 34;

interface Plotted {
  c: Competitor;
  x: number;
  y: number;
  labelY: number;
  inLane: boolean;
}

/**
 * Where each competitor sits: how close it is to you (up) against what it charges (right).
 * Competitors without a public price sit in their own column on the right.
 */
export function MarketMap({ competitors, ownName, ownPricing, compact = false }: Props) {
  const currency = majorityCurrency(competitors);
  const priceOf = (c: Competitor): number | null => {
    if (c.pricing.monthlyPrice !== null && c.pricing.currency === currency) return c.pricing.monthlyPrice;
    if (c.pricing.monthlyPrice === null && c.pricing.entryPrice === null && c.pricing.hasFreePlan) return 0;
    return null;
  };
  const own = parseOwnPrice(ownPricing);
  const ownPrice = own && own.currency === currency ? own.amount : null;

  const prices = competitors.map(priceOf).filter((p): p is number => p !== null);
  const maxPrice = niceCeil(Math.max(1, ...prices, ownPrice ?? 0) * 1.12);
  const xFor = (price: number) => M.left + (price / maxPrice) * PLOT_W;
  const yFor = (score: number) => M.top + PLOT_H - (score / 10) * PLOT_H;

  const points: Plotted[] = competitors.map((c) => {
    const price = priceOf(c);
    const y = yFor(c.similarity.total);
    return { c, x: price === null ? LANE_X : xFor(price), y, labelY: y, inLane: price === null };
  });
  spreadLabels(points);

  const ticks = [0, maxPrice / 2, maxPrice];
  const pricedCount = points.filter((p) => !p.inLane).length;
  const summary = competitors
    .map((c) => `${c.name}: ${c.similarity.total} out of 10, ${priceOf(c) === null ? "price not public" : formatMoney(priceOf(c)!, currency)}`)
    .join("; ");

  return (
    <figure className={compact ? "" : "avoid-break"}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Market map. ${summary}`} className="h-auto w-full">
        {/* The "very close" zone, so the threats stand out without reading numbers. */}
        <rect x={M.left} y={yFor(10)} width={PLOT_W} height={yFor(8) - yFor(10)} fill="var(--risk)" opacity="0.06" />
        <text x={M.left + 8} y={yFor(10) + 16} fontSize="12" fill="var(--risk)" fontWeight="600">
          Very close to you
        </text>

        {[0, 5, 10].map((score) => (
          <g key={score}>
            <line x1={M.left} x2={M.left + PLOT_W} y1={yFor(score)} y2={yFor(score)} stroke="var(--rule)" />
            <text x={M.left - 10} y={yFor(score) + 4} fontSize="12" textAnchor="end" fill="var(--ink-2)">
              {score}
            </text>
          </g>
        ))}

        {pricedCount > 0 &&
          ticks.map((t, i) => (
            <text key={t} x={xFor(t)} y={H - M.bottom + 20} fontSize="12" textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"} fill="var(--ink-2)">
              {formatMoney(t, currency)}
            </text>
          ))}

        <text x={M.left} y={H - 10} fontSize="12.5" fill="var(--ink)" fontWeight="600">
          Lowest paid price, per month
        </text>
        <text transform={`translate(16 ${M.top + PLOT_H / 2}) rotate(-90)`} fontSize="12.5" textAnchor="middle" fill="var(--ink)" fontWeight="600">
          How close to you (out of 10)
        </text>

        <line x1={LANE_X - 24} x2={LANE_X - 24} y1={M.top} y2={M.top + PLOT_H} stroke="var(--rule)" strokeDasharray="3 4" />
        <text x={LANE_X - 14} y={H - M.bottom + 20} fontSize="12" fill="var(--ink-2)">
          Price not public
        </text>

        {ownPrice !== null && (
          <g>
            <line x1={xFor(ownPrice)} x2={xFor(ownPrice)} y1={M.top} y2={M.top + PLOT_H} stroke="var(--cobalt)" strokeWidth="1.5" strokeDasharray="5 4" />
            <rect x={xFor(ownPrice) - 4} y={M.top + PLOT_H - 26} width={ownLabel(ownName, ownPrice, currency).length * 6.6 + 14} height="20" rx="4" fill="var(--cobalt)" />
            <text x={xFor(ownPrice) + 3} y={M.top + PLOT_H - 12} fontSize="12" fill="#fff" fontWeight="600">
              {ownLabel(ownName, ownPrice, currency)}
            </text>
          </g>
        )}

        {points.map((p, i) => {
          const flip = !p.inLane && p.x > M.left + PLOT_W - 110;
          return (
            <g key={p.c.id}>
              {Math.abs(p.labelY - p.y) > 2 && (
                <line x1={p.x + (flip ? -9 : 9)} x2={p.x + (flip ? -14 : 14)} y1={p.y} y2={p.labelY - 4} stroke="var(--ink-2)" strokeWidth="1" />
              )}
              <circle
                className="plot-point"
                style={{ animationDelay: `${120 + i * 90}ms` }}
                cx={p.x}
                cy={p.y}
                r={p.c.similarity.band === "direct_threat" ? 8 : 6.5}
                fill={BAND_COLORS[p.c.similarity.band]}
                stroke="#fff"
                strokeWidth="2"
              >
                <title>{`${p.c.name}: ${BAND_LABELS[p.c.similarity.band]} (${p.c.similarity.total}/10)`}</title>
              </circle>
              <text
                x={p.x + (flip ? -16 : 16)}
                y={p.labelY + 4}
                fontSize="13.5"
                fontWeight="600"
                textAnchor={flip ? "end" : "start"}
                fill="var(--ink)"
                stroke="var(--card)"
                strokeWidth="4"
                paintOrder="stroke"
              >
                {p.c.name}
              </text>
            </g>
          );
        })}
      </svg>
      {!compact && (
        <figcaption className="mt-3 max-w-[62ch] text-[0.95rem] text-ink-2">
          Higher up means closer to what you do. Further right means they charge more.
          {ownPrice !== null ? " The blue line is your price." : ""}
          {currency && prices.length < competitors.length ? ` Prices in currencies other than ${currency} are shown under "Price not public".` : ""}
        </figcaption>
      )}
    </figure>
  );
}

function ownLabel(name: string, price: number, currency: string | null) {
  return `${name.length > 14 ? "You" : name} ${formatMoney(price, currency)}`;
}

function majorityCurrency(competitors: Competitor[]): string | null {
  const counts = new Map<string, number>();
  for (const c of competitors) {
    if (c.pricing.currency && c.pricing.monthlyPrice !== null) counts.set(c.pricing.currency, (counts.get(c.pricing.currency) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function niceCeil(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value) ?? 10;
  return step * magnitude;
}

/** Nudges labels apart when two competitors sit close together. */
function spreadLabels(points: Plotted[]) {
  const sorted = [...points].sort((a, b) => a.y - b.y);
  for (let i = 1; i < sorted.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = sorted[j];
      const b = sorted[i];
      if (Math.abs(a.x - b.x) < 150 && Math.abs(a.labelY - b.labelY) < 17) b.labelY = a.labelY + 17;
    }
  }
}
