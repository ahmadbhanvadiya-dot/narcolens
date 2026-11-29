import { Check } from "lucide-react";

import { cx } from "@/app/components/ui";

const STEPS = [
  { label: "Test details", hint: "Method & case" },
  { label: "Capture", hint: "Image & location" },
  { label: "Analysis", hint: "Colour profile" },
  { label: "Record", hint: "Sign & store" },
];

/*
 * Four-step progress indicator for the field-test workflow.
 * `current` is 1-based.
 */
export default function WorkflowSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav
      aria-label="Test workflow progress"
      className="rounded-lg border border-line bg-white px-4 py-3 shadow-card sm:px-5"
    >
      <ol className="flex items-center gap-2 sm:gap-3">
        {STEPS.map((step, index) => {
          const number = index + 1;
          const done = number < current;
          const active = number === current;

          return (
            <li
              key={step.label}
              aria-current={active ? "step" : undefined}
              className={cx(
                "flex min-w-0 items-center gap-2 sm:gap-3",
                index < STEPS.length - 1 && "flex-1"
              )}
            >
              <span
                className={cx(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-200",
                  done && "bg-primary text-white",
                  active && "bg-navy-900 text-white ring-4 ring-primary-soft",
                  !done && !active && "border border-line bg-white text-subtle"
                )}
              >
                {done ? <Check size={13} strokeWidth={2.75} /> : number}
              </span>

              <span
                className={cx(
                  "min-w-0",
                  active ? "block" : "hidden md:block"
                )}
              >
                <span
                  className={cx(
                    "block truncate text-xs font-medium",
                    active ? "text-ink" : done ? "text-ink-2" : "text-subtle"
                  )}
                >
                  {step.label}
                </span>
                <span className="hidden truncate text-[11px] text-subtle lg:block">
                  {step.hint}
                </span>
              </span>

              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cx(
                    "h-px min-w-3 flex-1 transition-colors duration-300",
                    done ? "bg-primary" : "bg-line"
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
