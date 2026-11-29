import { Check } from "lucide-react";

import { cx } from "@/app/components/ui";

const STEPS = ["Test details", "Capture", "Analysis", "Digital record"];

/*
 * Four-step progress rail for the field-test workflow.
 * `current` is 1-based; `complete` marks the final step done.
 */
export default function WorkflowSteps({
  current,
  complete = false,
}: {
  current: 1 | 2 | 3 | 4;
  complete?: boolean;
}) {
  return (
    <nav aria-label="Test workflow progress">
      <p className="mb-3 text-[13px] text-muted sm:hidden">
        Step {current} of {STEPS.length}:{" "}
        <span className="font-semibold text-ink">{STEPS[current - 1]}</span>
      </p>

      <ol className="grid grid-cols-4 gap-2 sm:gap-4">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const done = number < current || (complete && number === current);
          const active = number === current && !complete;

          return (
            <li
              key={label}
              aria-current={active ? "step" : undefined}
              className="min-w-0"
            >
              {/* Track */}
              <span className="relative block h-1 overflow-hidden rounded-full bg-line">
                <span
                  className={cx(
                    "absolute inset-0 origin-left rounded-full transition-[transform,background-color] duration-500 ease-out",
                    done && "scale-x-100 bg-primary",
                    active && "scale-x-100 bg-navy-900",
                    !done && !active && "scale-x-0 bg-line"
                  )}
                />
              </span>

              <span className="mt-3 hidden items-start gap-2.5 sm:flex">
                <span
                  className={cx(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-300",
                    done && "bg-primary text-white",
                    active && "bg-navy-900 text-white",
                    !done && !active && "border border-line-strong bg-white text-subtle"
                  )}
                >
                  {done ? <Check size={13} strokeWidth={3} /> : number}
                </span>

                <span className="min-w-0 leading-tight">
                  <span
                    className={cx(
                      "block truncate text-sm font-semibold",
                      active || done ? "text-ink" : "text-muted"
                    )}
                  >
                    {label}
                  </span>
                  <span
                    className={cx(
                      "mt-0.5 block text-xs",
                      active ? "text-primary" : "text-muted"
                    )}
                  >
                    {done ? "Completed" : active ? "In progress" : "Pending"}
                  </span>
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/*
 * Case context bar shown on capture and analysis steps.
 */
export function CaseContextBar({
  fields,
}: {
  fields: { label: string; value: string; mono?: boolean }[];
}) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-md border border-line bg-white shadow-card lg:grid-cols-4">
      {fields.map((field, index) => (
        <div
          key={field.label}
          className={cx(
            "min-w-0 px-5 py-3.5",
            index % 2 === 1 && "border-l border-line-soft",
            index >= 2 && "border-t border-line-soft lg:border-t-0",
            index === 2 && "lg:border-l"
          )}
        >
          <dt className="text-xs text-muted">{field.label}</dt>
          <dd
            className={cx(
              "mt-0.5 truncate text-sm font-semibold text-ink",
              field.mono && "font-mono text-[13px] font-medium"
            )}
          >
            {field.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
