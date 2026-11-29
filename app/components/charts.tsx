"use client";

import { useEffect, useState } from "react";

import { cx } from "@/app/components/ui";
import {
  RESULT_COLOR,
  RESULT_LABEL,
  type ResultKind,
} from "@/lib/records";

const STACK_ORDER: ResultKind[] = [
  "negative",
  "inconclusive",
  "positive",
  "unknown",
];

/* ==========================================================
   Activity column chart (stacked by result)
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

export function ActivityChart({ days }: { days: ActivityDay[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const max = niceMax(Math.max(0, ...days.map((day) => day.total)));
  const ticks = [max, (max * 3) / 4, max / 2, max / 4, 0];
  const labelEvery = days.length > 30 ? 14 : days.length > 14 ? 5 : days.length > 7 ? 2 : 1;
  const gap = days.length > 30 ? 1 : days.length > 14 ? 3 : 8;

  return (
    <div className="flex gap-3">
      {/* Y axis */}
      <div className="flex h-[188px] shrink-0 flex-col justify-between pb-0 text-right text-[10px] tabular-nums text-subtle">
        {ticks.map((tick) => (
          <span key={tick} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
            {Number.isInteger(tick) ? tick : tick.toFixed(1)}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        {/* Plot */}
        <div className="relative h-[188px]">
          {/* Grid lines */}
          {ticks.map((tick, index) => (
            <span
              key={tick}
              aria-hidden="true"
              className={cx(
                "absolute inset-x-0 border-t",
                index === ticks.length - 1 ? "border-line-strong" : "border-dashed border-line"
              )}
              style={{ top: `${(index / (ticks.length - 1)) * 100}%` }}
            />
          ))}

          <div
            className="relative flex h-full items-end"
            style={{ gap }}
            onMouseLeave={() => setHovered(null)}
          >
            {days.map((day, index) => {
              const height = max ? (day.total / max) * 100 : 0;

              return (
                <div
                  key={day.key}
                  className="group relative flex h-full flex-1 items-end"
                  onMouseEnter={() => setHovered(index)}
                  aria-label={`${day.longLabel}: ${day.total} tests`}
                  role="img"
                >
                  {/* Hover column background */}
                  <span
                    aria-hidden="true"
                    className={cx(
                      "absolute inset-x-[-2px] inset-y-0 rounded-sm bg-primary/[0.05] transition-opacity duration-150",
                      hovered === index ? "opacity-100" : "opacity-0"
                    )}
                  />

                  <div
                    className="relative flex w-full origin-bottom animate-bar-grow flex-col-reverse overflow-hidden rounded-t-[3px]"
                    style={{
                      height: `${height}%`,
                      animationDelay: `${Math.min(index * 18, 400)}ms`,
                    }}
                  >
                    {STACK_ORDER.map((kind) =>
                      day.counts[kind] ? (
                        <span
                          key={kind}
                          className="block w-full border-t border-white/70 first:border-t-0"
                          style={{
                            height: `${(day.counts[kind] / day.total) * 100}%`,
                            background: RESULT_COLOR[kind],
                          }}
                        />
                      ) : null
                    )}
                  </div>

                  {/* Tooltip */}
                  {hovered === index && (
                    <div
                      className={cx(
                        "pointer-events-none absolute z-10 w-max min-w-[148px] animate-pop-in rounded-md bg-navy-900 px-3 py-2.5 text-[11px] text-white shadow-overlay",
                        index < days.length / 3
                          ? "left-0"
                          : index > (days.length * 2) / 3
                            ? "right-0"
                            : "left-1/2 -translate-x-1/2"
                      )}
                      style={{ bottom: `calc(${height}% + 8px)` }}
                    >
                      <p className="font-medium">{day.longLabel}</p>
                      <div className="mt-1.5 space-y-1">
                        {STACK_ORDER.filter((kind) => kind !== "unknown" || day.counts.unknown).map((kind) => (
                          <div key={kind} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-[#CBD5E1]">
                              <span
                                className="h-2 w-2 rounded-[2px]"
                                style={{ background: RESULT_COLOR[kind] }}
                              />
                              {RESULT_LABEL[kind]}
                            </span>
                            <span className="tabular-nums">{day.counts[kind]}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-1.5 flex justify-between border-t border-white/10 pt-1.5 font-medium">
                        <span>Total</span>
                        <span className="tabular-nums">{day.total}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* X axis */}
        <div className="relative mt-2 h-4 text-[10px] text-subtle">
          {days.map((day, index) =>
            (days.length - 1 - index) % labelEvery === 0 ? (
              <span
                key={day.key}
                className="absolute top-0 whitespace-nowrap tabular-nums"
                style={{
                  left: `${((index + 0.5) / days.length) * 100}%`,
                  transform:
                    index === 0
                      ? "translateX(-25%)"
                      : index === days.length - 1
                        ? "translateX(-75%)"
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

/* ==========================================================
   Outcome donut
   ========================================================== */

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function OutcomeDonut({
  counts,
  total,
}: {
  counts: Record<ResultKind, number>;
  total: number;
}) {
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const segments = STACK_ORDER.filter((kind) => counts[kind] > 0);
  const gap = segments.length > 1 ? 2 : 0;

  let offset = 0;

  return (
    <div className="relative mx-auto h-[148px] w-[148px] shrink-0">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle
          cx="64"
          cy="64"
          r={RADIUS}
          fill="none"
          stroke="#EEF2F6"
          strokeWidth="12"
        />

        {total > 0 &&
          segments.map((kind) => {
            const length = (counts[kind] / total) * CIRCUMFERENCE;
            const visible = Math.max(length - gap, 0.5);
            const dashOffset = -offset;
            offset += length;

            return (
              <circle
                key={kind}
                cx="64"
                cy="64"
                r={RADIUS}
                fill="none"
                stroke={RESULT_COLOR[kind]}
                strokeWidth="12"
                strokeDasharray={
                  drawn
                    ? `${visible} ${CIRCUMFERENCE - visible}`
                    : `0 ${CIRCUMFERENCE}`
                }
                strokeDashoffset={dashOffset}
                style={{
                  transition: "stroke-dasharray 800ms cubic-bezier(0.25, 1, 0.5, 1)",
                }}
              />
            );
          })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums tracking-tight text-ink">
          {total.toLocaleString()}
        </span>
        <span className="text-[11px] text-muted">records</span>
      </div>
    </div>
  );
}
