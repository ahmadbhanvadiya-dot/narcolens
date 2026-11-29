import { ShieldAlert, ShieldCheck } from "lucide-react";

import { cx } from "@/app/components/ui";
import {
  RESULT_LABEL,
  isSigned,
  resultKind,
  type ResultKind,
  type TestRecord,
} from "@/lib/records";

const RESULT_STYLES: Record<ResultKind, { box: string; dot: string }> = {
  negative: {
    box: "border-success-line bg-success-soft text-success",
    dot: "bg-success-mark",
  },
  positive: {
    box: "border-danger-line bg-danger-soft text-danger",
    dot: "bg-danger-mark",
  },
  inconclusive: {
    box: "border-warning-line bg-warning-soft text-warning",
    dot: "bg-warning-mark",
  },
  unknown: {
    box: "border-line bg-surface-2 text-muted",
    dot: "bg-subtle",
  },
};

export function ResultBadge({
  result,
  className,
}: {
  result: string | null | undefined;
  className?: string;
}) {
  const kind = resultKind(result);
  const style = RESULT_STYLES[kind];

  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[4px] border px-2 text-xs font-semibold",
        style.box,
        className
      )}
    >
      <span className={cx("h-2 w-2 rounded-full", style.dot)} />
      {kind === "unknown" ? result || RESULT_LABEL.unknown : RESULT_LABEL[kind]}
    </span>
  );
}

/* Left rule colour for result-coded rows */
export const RESULT_RAIL: Record<ResultKind, string> = {
  negative: "bg-success-mark",
  positive: "bg-danger-mark",
  inconclusive: "bg-warning-mark",
  unknown: "bg-subtle",
};

/*
 * Integrity: combines the stored verification status with
 * whether the record carries a signed payload.
 */
export function IntegrityBadge({ record }: { record: TestRecord }) {
  const stored = record.verification_status?.toLowerCase();

  if (stored === "verified") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-success">
        <ShieldCheck size={15} />
        Verified
      </span>
    );
  }

  if (isSigned(record)) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-navy-700">
        <ShieldCheck size={15} className="text-primary" />
        Signed
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-muted">
      <ShieldAlert size={15} />
      Unsigned
    </span>
  );
}
