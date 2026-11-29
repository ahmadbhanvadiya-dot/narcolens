"use client";

import { useState } from "react";

import { cx } from "@/app/components/ui";
import {
  RESULT_COLOR,
  RESULT_KINDS,
  RESULT_LABEL,
  type ResultKind,
} from "@/lib/records";

const STACK_ORDER: ResultKind[] = ["negative", "inconclusive", "positive", "unknown"];

/* ==========================================================
   Activity chart — stacked daily columns + 7-day average
   ========================================================== */

export type ActivityDay = {
  key: string;
  label: string;
  longLabel: string;
  counts: Record<ResultKind, number>;
  total: number;
};

function niceMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value / 4)!;
  return Math.ceil(value / (step * magnitude)) * step * magnitude;
}

const PLOT_HEIGHT = 220;

export function ActivityChart({
  days,
  average,
}: {
  days: ActivityDay[];
  /* Trailing 7-day mean per day, same length as days */
  average: number[];
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  const max = niceMax(Math.max(0, ...days.map((d) => d.total), ...average));
  const ticks = [max, (max * 3) / 4, max / 2, max / 4, 0];
  const n = days.length;
  const gap = n > 30 ? 1 : n > 14 ? 3 : 8;
  const labelEvery = n > 30 ? 14 : n > 14 ? 5 : n > 7 ? 2 : 1;

  /* Average line in a 0–100 viewBox, stretched to the plot */
  const linePoints = average
    .map((value, i) => `${((i + 0.5) / n) * 100},${100 - (value / max) * 100}`)
    .join(" ");

  return (
    <div className="flex gap-3">
      {/* Y axis */}
      <div
        className="relative w-7 shrink-0 text-right text-xs tabular text-muted"
        style={{ height: PLOT_HEIGHT }}
      >
        {ticks.map((tick, i) => (
          <span
            key={tick}
            className="absolute right-0 -translate-y-1/2 leading-none"
            style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
          >
            {Number.isInteger(tick) ? tick : tick.toFixed(1)}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative" style={{ height: PLOT_HEIGHT }}>
          {/* Gridlines */}
          {ticks.map((tick, i) => (
            <span
              key={tick}
              aria-hidden="true"
              className={cx(
                "absolute inset-x-0 border-t",
                i === ticks.length - 1 ? "border-line-strong" : "border-line-soft"
              )}
              style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
            />
          ))}

          {/* Columns */}
          <div
            className="relative flex h-full items-end"
            style={{ gap }}
            onMouseLeave={() => setHovered(null)}
          >
            {days.map((day, index) => (
              <div
                key={day.key}
                role="img"
                aria-label={`${day.longLabel}: ${day.total} tests`}
                className="relative flex h-full flex-1 items-end"
                onMouseEnter={() => setHovered(index)}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "absolute inset-y-0 -inset-x-px bg-navy-900/[0.04] transition-opacity duration-150",
                    hovered === index ? "opacity-100" : "opacity-0"
                  )}
                />

                <div
                  className="relative flex w-full origin-bottom animate-bar-grow flex-col-reverse overflow-hidden rounded-t-[2px]"
                  style={{
                    height: `${max ? (day.total / max) * 100 : 0}%`,
                    animationDelay: `${Math.min(index * 16, 360)}ms`,
                    opacity: hovered === null || hovered === index ? 1 : 0.55,
                    transition: "opacity 150ms ease",
                  }}
                >
                  {STACK_ORDER.map((kind) =>
                    day.counts[kind] ? (
                      <span
                        key={kind}
                        className="block w-full border-t border-white first:border-t-0"
                        style={{
                          height: `${(day.counts[kind] / day.total) * 100}%`,
                          background: RESULT_COLOR[kind],
                        }}
                      />
                    ) : null
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 7-day average */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={linePoints}
              fill="none"
              stroke="#101C30"
              strokeWidth="1.75"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              className="draw-line"
            />
          </svg>

          {/* Tooltip */}
          {hovered !== null && (
            <ChartTooltip
              day={days[hovered]}
              average={average[hovered]}
              align={hovered < n / 3 ? "left" : hovered > (n * 2) / 3 ? "right" : "center"}
              x={((hovered + 0.5) / n) * 100}
            />
          )}
        </div>

        {/* X axis */}
        <div className="relative mt-2 h-4 text-xs tabular text-muted">
          {days.map((day, index) =>
            (n - 1 - index) % labelEvery === 0 ? (
              <span
                key={day.key}
                className="absolute top-0 whitespace-nowrap"
                style={{
                  left: `${((index + 0.5) / n) * 100}%`,
                  transform:
                    index === 0
                      ? "translateX(-20%)"
                      : index === n - 1
                        ? "translateX(-80%)"
                        : "translateX(-50%)",
                }}
              >
                {day.label}
              </span>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
}

function ChartTooltip({
  day,
  average,
  align,
  x,
}: {
  day: ActivityDay;
  average: number;
  align: "left" | "center" | "right";
  x: number;
}) {
  return (
    <div
      className="pointer-events-none absolute top-2 z-10 w-[184px] animate-fade-in rounded-md bg-navy-900 px-3.5 py-3 text-[13px] text-white shadow-overlay"
      style={{
        left: `${x}%`,
        transform:
          align === "left"
            ? "translateX(12px)"
            : align === "right"
              ? "translateX(calc(-100% - 12px))"
              : "translateX(-50%)",
      }}
    >
      <p className="font-semibold">{day.longLabel}</p>
      <dl className="mt-2 space-y-1">
        {RESULT_KINDS.map((kind) => (
          <div key={kind} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-navy-200">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: RESULT_COLOR[kind] }} />
              {RESULT_LABEL[kind]}
            </dt>
            <dd className="tabular">{day.counts[kind]}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 flex justify-between border-t border-white/15 pt-2 font-semibold">
        <span>Total</span>
        <span className="tabular">{day.total}</span>
      </div>
      <div className="mt-1 flex justify-between text-navy-200">
        <span>7-day average</span>
        <span className="tabular">{average.toFixed(1)}</span>
      </div>
    </div>
  );
}

/* ==========================================================
   Sparkline — daily counts for one outcome
   ========================================================== */

export function Sparkline({
  values,
  color,
  className,
}: {
  values: number[];
  color: string;
  className?: string;
}) {
  const max = Math.max(1, ...values);
  const n = values.length;
  const points = values.map(
    (value, i) => [n === 1 ? 50 : (i / (n - 1)) * 100, 28 - (value / max) * 24] as const
  );
  const line = points.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `0,30 ${line} 100,30`;

  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      className={cx("h-8 w-full overflow-visible", className)}
      aria-hidden="true"
    >
      <polygon points={area} fill={color} opacity={0.1} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        className="draw-line"
      />
    </svg>
  );
}

/* ==========================================================
   Composition bar — share of each outcome
   ========================================================== */

export function CompositionBar({
  counts,
  total,
}: {
  counts: Record<ResultKind, number>;
  total: number;
}) {
  const kinds = STACK_ORDER.filter((kind) => counts[kind] > 0);

  return (
    <div
      role="img"
      aria-label={kinds.map((k) => `${RESULT_LABEL[k]} ${counts[k]}`).join(", ")}
      className="flex h-3 gap-[3px] overflow-hidden rounded-[3px] bg-surface-3"
    >
      {total > 0 &&
        kinds.map((kind) => (
          <span
            key={kind}
            className="h-full transition-[width] duration-700 ease-out first:rounded-l-[3px] last:rounded-r-[3px]"
            style={{
              width: `${(counts[kind] / total) * 100}%`,
              background: RESULT_COLOR[kind],
            }}
          />
        ))}
    </div>
  );
}

/* ==========================================================
   Outcome by method matrix
   ========================================================== */

export type MethodRow = {
  method: string;
  profile: string;
  counts: Record<ResultKind, number>;
  total: number;
};

export function MethodMatrix({ rows }: { rows: MethodRow[] }) {
  const maxCell = Math.max(
    1,
    ...rows.flatMap((row) => RESULT_KINDS.map((kind) => row.counts[kind]))
  );

  return (
    <table className="w-full table-fixed text-left">
      <thead>
        <tr className="text-xs text-muted">
          <th scope="col" className="pb-2 font-medium">Method</th>
          {RESULT_KINDS.map((kind) => (
            <th key={kind} scope="col" className="w-[19%] pb-2 text-center font-medium">
              <span className="sr-only">{RESULT_LABEL[kind]}</span>
              <span aria-hidden="true" className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: RESULT_COLOR[kind] }} />
                {RESULT_LABEL[kind].slice(0, 3)}
              </span>
            </th>
          ))}
          <th scope="col" className="w-[12%] pb-2 text-right font-medium">Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.profile} className="border-t border-line-soft">
            <th scope="row" className="py-2 pr-2 text-left font-normal">
              <span className="line-clamp-2 text-[13px] font-semibold leading-[18px] text-ink">{row.method}</span>
              <span className="block truncate font-mono text-xs text-muted">{row.profile}</span>
            </th>
            {RESULT_KINDS.map((kind) => {
              const value = row.counts[kind];
              const intensity = value / maxCell;

              return (
                <td key={kind} className="p-1">
                  <span
                    className={cx(
                      "flex h-9 items-center justify-center rounded-[3px] text-[13px] font-semibold tabular",
                      value === 0 ? "text-subtle" : intensity > 0.55 ? "text-white" : "text-ink"
                    )}
                    style={{
                      background:
                        value === 0
                          ? "var(--color-surface-2)"
                          : `color-mix(in srgb, ${RESULT_COLOR[kind]} ${Math.round(18 + intensity * 72)}%, white)`,
                    }}
                  >
                    {value}
                  </span>
                </td>
              );
            })}
            <td className="py-2 text-right text-[13px] font-semibold tabular text-ink">{row.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
