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
    dot: "bg-[#12B76A]",
  },
  positive: {
    box: "border-danger-line bg-danger-soft text-danger",
    dot: "bg-[#E5484D]",
  },
  inconclusive: {
    box: "border-warning-line bg-warning-soft text-warning",
    dot: "bg-[#F5A524]",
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
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-medium",
        style.box,
        className
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", style.dot)} />
      {kind === "unknown" ? result || RESULT_LABEL.unknown : RESULT_LABEL[kind]}
    </span>
  );
}

/*
 * Integrity badge: combines the stored verification status
 * with whether the record carries a signed payload.
 */
export function IntegrityBadge({ record }: { record: TestRecord }) {
  const stored = record.verification_status?.toLowerCase();

  if (stored === "verified") {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border border-success-line bg-success-soft px-2 text-[11px] font-medium text-success">
        <ShieldCheck size={12} />
        Verified
      </span>
    );
  }

  if (isSigned(record)) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border border-primary-line bg-primary-soft px-2 text-[11px] font-medium text-primary">
        <ShieldCheck size={12} />
        Signed
      </span>
    );
  }

  return (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-surface-2 px-2 text-[11px] font-medium text-muted">
      <ShieldAlert size={12} />
      Unsigned
    </span>
  );
}
