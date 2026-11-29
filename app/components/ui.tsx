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
    "bg-primary text-white shadow-[0_1px_2px_rgb(37_99_235/0.25)] hover:bg-primary-hover",
  dark: "bg-navy-900 text-white hover:bg-navy-800",
  secondary:
    "border border-line bg-white text-ink shadow-card hover:border-line-strong hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-ink",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-3.5 text-[13px]",
  lg: "h-11 px-5 text-sm",
};

export function buttonClass({
  variant = "secondary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cx(
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-45",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, className })}
      {...props}
    />
  );
}

/* ==========================================================
   Panel (card container)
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
        "min-w-0 rounded-lg border border-line bg-white shadow-card",
        className
      )}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-xs text-muted">{description}</p>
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
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 text-xs font-medium text-primary">{eyebrow}</p>
        )}

        <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-2xl">
          {title}
        </h1>

        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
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
    title: "text-[#912018]",
  },
  warning: {
    box: "border-warning-line bg-warning-soft",
    icon: AlertTriangle,
    iconClass: "text-warning",
    title: "text-[#93370D]",
  },
  info: {
    box: "border-primary-line bg-primary-soft",
    icon: Info,
    iconClass: "text-primary",
    title: "text-[#1E3A8A]",
  },
  success: {
    box: "border-success-line bg-success-soft",
    icon: CheckCircle2,
    iconClass: "text-success",
    title: "text-[#05603A]",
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
        "flex animate-fade-in flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        style.box,
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon size={16} className={cx("mt-0.5 shrink-0", style.iconClass)} />

        <div className="min-w-0">
          {title && (
            <p className={cx("text-[13px] font-semibold", style.title)}>
              {title}
            </p>
          )}
          {children && (
            <div className="mt-0.5 break-words text-xs leading-5 text-ink-2">
              {children}
            </div>
          )}
        </div>
      </div>

      {action && <div className="shrink-0 pl-6 sm:pl-0">{action}</div>}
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
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-2 text-subtle">
        <Icon size={18} />
      </div>

      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>

      {description && (
        <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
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
   Data field (label / value)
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
      <dt className="text-[11px] font-medium text-muted">{label}</dt>
      <dd
        className={cx(
          "mt-1 break-words text-[13px] font-medium text-ink",
          mono && "font-mono text-xs"
        )}
      >
        {value ?? "—"}
      </dd>
    </div>
  );
}

/* Compact horizontal label/value row */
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
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-xs text-muted">{label}</dt>
      <dd
        className={cx(
          "min-w-0 break-words text-right text-xs font-medium text-ink",
          mono && "font-mono text-[11px]"
        )}
      >
        {value ?? "—"}
      </dd>
    </div>
  );
}

/* ==========================================================
   Hash / signature block with copy
   ========================================================== */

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
        <p className="text-[11px] font-medium text-muted">{label}</p>

        {state && (
          <span
            className={cx(
              "text-[11px] font-medium",
              state === "match" ? "text-success" : "text-danger"
            )}
          >
            {state === "match" ? "Match" : "Mismatch"}
          </span>
        )}
      </div>

      <div
        className={cx(
          "group relative rounded-md border bg-surface-2 py-2.5 pl-3 pr-10",
          state === "match"
            ? "border-success-line"
            : state === "mismatch"
              ? "border-danger-line"
              : "border-line"
        )}
      >
        <p
          className={cx(
            "break-all font-mono text-[11px] leading-5",
            value ? "text-ink" : "text-subtle"
          )}
        >
          {value || placeholder}
        </p>

        {value && (
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${label}`}
            className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded text-subtle transition hover:bg-white hover:text-ink"
          >
            {copied ? (
              <Check size={13} className="text-success" />
            ) : (
              <Copy size={13} />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/* ==========================================================
   Notice (presumptive-result disclaimers)
   ========================================================== */

export function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-line bg-white/60 px-4 py-3">
      <Info size={15} className="mt-0.5 shrink-0 text-subtle" />
      <p className="text-xs leading-5 text-muted">
        <span className="font-semibold text-ink-2">{title}</span> {children}
      </p>
    </div>
  );
}
