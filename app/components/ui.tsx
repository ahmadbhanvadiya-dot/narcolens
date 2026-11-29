"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  type LucideIcon,
} from "lucide-react";

/* ==========================================================
   Class helper
   ========================================================== */

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ==========================================================
   Button
   ========================================================== */

type ButtonVariant = "primary" | "dark" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)] hover:bg-primary-hover",
  dark: "bg-navy-900 text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.3)] hover:bg-navy-800",
  secondary:
    "border border-line-strong bg-white text-ink hover:border-navy-300 hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-3 hover:text-ink",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-3.5 text-sm",
  lg: "h-11 px-5 text-sm",
};

/* Square sizes for buttons that contain only an icon */
const ICON_BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

export function buttonClass({
  variant = "secondary",
  size = "md",
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
} = {}) {
  return cx(
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[5px] font-semibold",
    "transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px",
    "disabled:pointer-events-none disabled:opacity-45",
    BUTTON_VARIANTS[variant],
    iconOnly ? ICON_BUTTON_SIZES[size] : BUTTON_SIZES[size],
    className
  );
}

export function Button({
  variant,
  size,
  iconOnly,
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
}) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, iconOnly, className })}
      {...props}
    />
  );
}

/* ==========================================================
   Panel — bordered surface with an optional header bar
   ========================================================== */

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  as: Tag = "section",
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "section" | "div";
}) {
  return (
    <Tag
      className={cx(
        "min-w-0 rounded-md border border-line bg-white shadow-card",
        className
      )}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line-soft px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[15px] font-semibold leading-6 text-ink">{title}</h2>
            )}
            {description && (
              <p className="text-[13px] leading-5 text-muted">{description}</p>
            )}
          </div>

          {actions && (
            <div className="flex shrink-0 items-center gap-2">{actions}</div>
          )}
        </header>
      )}

      <div className={bodyClassName}>{children}</div>
    </Tag>
  );
}

/* ==========================================================
   Page header
   ========================================================== */

export function PageHeader({
  title,
  description,
  meta,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[30px]">
          {title}
        </h1>

        {description && (
          <p className="mt-2 max-w-[62ch] text-[15px] leading-6 text-muted">
            {description}
          </p>
        )}

        {meta && <div className="mt-3">{meta}</div>}
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/* ==========================================================
   Alert
   ========================================================== */

type Tone = "danger" | "warning" | "info" | "success";

const ALERT_TONES: Record<
  Tone,
  { box: string; icon: LucideIcon; iconClass: string; title: string }
> = {
  danger: {
    box: "border-danger-line bg-danger-soft",
    icon: AlertCircle,
    iconClass: "text-danger",
    title: "text-danger",
  },
  warning: {
    box: "border-warning-line bg-warning-soft",
    icon: AlertTriangle,
    iconClass: "text-warning",
    title: "text-warning",
  },
  info: {
    box: "border-primary-line bg-primary-soft",
    icon: Info,
    iconClass: "text-primary",
    title: "text-primary-hover",
  },
  success: {
    box: "border-success-line bg-success-soft",
    icon: CheckCircle2,
    iconClass: "text-success",
    title: "text-success",
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const style = ALERT_TONES[tone];
  const Icon = style.icon;

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cx(
        "flex animate-fade-in flex-col gap-3 rounded-md border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        style.box,
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon size={18} className={cx("mt-px shrink-0", style.iconClass)} />

        <div className="min-w-0">
          {title && (
            <p className={cx("text-sm font-semibold", style.title)}>{title}</p>
          )}
          {children && (
            <div className="break-words text-[13px] leading-5 text-ink-2">
              {children}
            </div>
          )}
        </div>
      </div>

      {action && <div className="shrink-0 pl-7 sm:pl-0">{action}</div>}
    </div>
  );
}

/* ==========================================================
   Empty state
   ========================================================== */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("px-6 py-12 text-center", className)}>
      <Icon size={26} strokeWidth={1.5} className="mx-auto text-subtle" />

      <p className="mt-3 text-[15px] font-semibold text-ink">{title}</p>

      {description && (
        <p className="mx-auto mt-1 max-w-[46ch] text-[13px] leading-5 text-muted">
          {description}
        </p>
      )}

      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/* ==========================================================
   Skeleton
   ========================================================== */

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx("skeleton block", className)} />;
}

/* ==========================================================
   Data presentation
   ========================================================== */

export function DataField({
  label,
  value,
  mono = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("min-w-0", className)}>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd
        className={cx(
          "mt-1 break-words text-sm font-semibold text-ink",
          mono && "font-mono text-[13px] font-medium"
        )}
      >
        {value ?? "—"}
      </dd>
    </div>
  );
}

export function DataRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(96px,40%)_1fr] items-baseline gap-4 py-2.5">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd
        className={cx(
          "min-w-0 break-words text-[13px] font-semibold text-ink",
          mono && "font-mono text-[12.5px] font-medium"
        )}
      >
        {value ?? "—"}
      </dd>
    </div>
  );
}

/* Hash / signature value with copy */
export function HashBlock({
  label,
  value,
  placeholder = "Not available",
  state,
}: {
  label: string;
  value: string | null | undefined;
  placeholder?: string;
  state?: "match" | "mismatch" | null;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable; ignore.
    }
  }

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>

        {state && (
          <span
            className={cx(
              "inline-flex animate-pop-in items-center gap-1 text-xs font-semibold",
              state === "match" ? "text-success" : "text-danger"
            )}
          >
            {state === "match" ? <Check size={13} strokeWidth={2.5} /> : <AlertCircle size={13} />}
            {state === "match" ? "Matches stored value" : "Does not match"}
          </span>
        )}
      </div>

      <div
        className={cx(
          "relative rounded-[5px] border bg-surface-2 py-2.5 pl-3 pr-10",
          state === "match"
            ? "border-success-line"
            : state === "mismatch"
              ? "border-danger-line"
              : "border-line"
        )}
      >
        <p
          className={cx(
            "break-all font-mono text-[12.5px] leading-5",
            value ? "text-ink" : "font-sans text-subtle"
          )}
        >
          {value || placeholder}
        </p>

        {value && (
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${label}`}
            className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded text-subtle transition-colors hover:bg-white hover:text-ink"
          >
            {copied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
          </button>
        )}
      </div>
    </div>
  );
}

/* Confidence meter on a 0–100 scale */
export function Meter({
  value,
  className,
  tone = "navy",
}: {
  value: number;
  className?: string;
  tone?: "navy" | "light";
}) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <span
      className={cx(
        "relative block h-1.5 overflow-hidden rounded-full",
        tone === "light" ? "bg-white/70" : "bg-surface-3",
        className
      )}
    >
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-navy-700 transition-[width] duration-700 ease-out"
        style={{ width: `${clamped}%` }}
      />
    </span>
  );
}

/* ==========================================================
   Footnote notice (presumptive results)
   ========================================================== */

export function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <aside className="border-l-2 border-navy-300 pl-4 text-[13px] leading-5 text-muted">
      <span className="font-semibold text-ink-2">{title}</span> {children}
    </aside>
  );
}
