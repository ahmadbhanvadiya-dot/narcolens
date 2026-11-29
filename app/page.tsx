"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Fingerprint,
  MapPin,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { IntegrityBadge, ResultBadge } from "@/app/components/badges";
import {
  ActivityChart,
  OutcomeDonut,
  type ActivityDay,
} from "@/app/components/charts";
import {
  Alert,
  Button,
  EmptyState,
  Notice,
  Panel,
  Skeleton,
  buttonClass,
  cx,
} from "@/app/components/ui";
import { OPERATOR } from "@/lib/config";
import {
  RESULT_COLOR,
  RESULT_KINDS,
  RESULT_LABEL,
  dayKey,
  fetchTestRecords,
  formatDate,
  formatLocation,
  formatRelative,
  formatTime,
  isSigned,
  recordDate,
  resultKind,
  type ResultKind,
  type TestRecord,
} from "@/lib/records";

type Range = 7 | 14 | 30 | 90;

const RANGES: Range[] = [7, 14, 30, 90];

function emptyCounts(): Record<ResultKind, number> {
  return { negative: 0, positive: 0, inconclusive: 0, unknown: 0 };
}

export default function Home() {
  const [records, setRecords] = useState<TestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [range, setRange] = useState<Range>(14);

  const loadDashboard = useCallback(async (manualRefresh = false) => {
    try {
      if (manualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      setRecords(await fetchTestRecords());
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard records."
      );
    } finally {
      setNow(new Date());
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  /* ---------------- Derived statistics ---------------- */

  const stats = useMemo(() => {
    const counts = emptyCounts();
    const lastWeek = emptyCounts();
    const weekAgo = (now?.getTime() ?? 0) - 7 * 24 * 60 * 60 * 1000;

    let signed = 0;
    let hashed = 0;
    let storedVerified = 0;
    let weekTotal = 0;

    for (const record of records) {
      const kind = resultKind(record.result);
      counts[kind] += 1;

      const date = recordDate(record);
      if (date && new Date(date).getTime() >= weekAgo) {
        lastWeek[kind] += 1;
        weekTotal += 1;
      }

      if (isSigned(record)) signed += 1;
      if (record.image_hash) hashed += 1;
      if (record.verification_status?.toLowerCase() === "verified") {
        storedVerified += 1;
      }
    }

    return {
      total: records.length,
      counts,
      lastWeek,
      weekTotal,
      signed,
      hashed,
      storedVerified,
    };
  }, [records, now]);

  const activity = useMemo<ActivityDay[]>(() => {
    const days: ActivityDay[] = [];
    if (!now) return days;

    const today = now;
    const index = new Map<string, ActivityDay>();

    for (let offset = range - 1; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);

      const day: ActivityDay = {
        key: dayKey(date),
        label: date.toLocaleDateString([], { day: "numeric", month: "short" }),
        longLabel: date.toLocaleDateString([], {
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
        counts: emptyCounts(),
        total: 0,
      };

      days.push(day);
      index.set(day.key, day);
    }

    for (const record of records) {
      const date = recordDate(record);
      if (!date) continue;

      const day = index.get(dayKey(new Date(date)));
      if (!day) continue;

      day.counts[resultKind(record.result)] += 1;
      day.total += 1;
    }

    return days;
  }, [records, range, now]);

  const rangeTotal = activity.reduce((sum, day) => sum + day.total, 0);
  const recentRecords = records.slice(0, 6);
  const timeline = records.slice(0, 6);

  /* ---------------- Greeting ---------------- */

  const greeting = now
    ? now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 17
        ? "Good afternoon"
        : "Good evening"
    : "Welcome";

  return (
    <div className="space-y-6">
      {/* ===== A. Welcome ===== */}
      <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="mb-1.5 text-xs font-medium text-primary">
            {now
              ? now.toLocaleDateString([], {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : " "}
          </p>

          <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-2xl">
            {greeting}, Operator {OPERATOR.id}
          </h1>

          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
            Overview of presumptive field-test activity, recorded outcomes and
            record integrity for {OPERATOR.unit}.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            onClick={() => void loadDashboard(true)}
            disabled={refreshing || loading}
            aria-label="Refresh dashboard data"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            <span className="hidden sm:inline">
              {refreshing ? "Refreshing" : "Refresh"}
            </span>
          </Button>

          <Link href="/verify" className={buttonClass()}>
            <ShieldCheck size={15} />
            Verify record
          </Link>

          <Link href="/test" className={buttonClass({ variant: "primary" })}>
            <ScanLine size={15} />
            Start new test
          </Link>
        </div>
      </section>

      {error && (
        <Alert
          tone="danger"
          title="Unable to load dashboard data"
          action={
            <Button
              size="sm"
              onClick={() => void loadDashboard(true)}
              disabled={refreshing}
            >
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* ===== B. Statistics ===== */}
      <section
        aria-label="Summary statistics"
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        <StatCard
          label="Total tests"
          value={stats.total}
          share={null}
          weekCount={stats.weekTotal}
          icon={ClipboardList}
          tone="neutral"
          href="/test-records"
          loading={loading}
        />
        <StatCard
          label="Negative results"
          value={stats.counts.negative}
          share={stats.total ? stats.counts.negative / stats.total : 0}
          weekCount={stats.lastWeek.negative}
          icon={CheckCircle2}
          tone="negative"
          href="/test-records?result=negative"
          loading={loading}
        />
        <StatCard
          label="Positive results"
          value={stats.counts.positive}
          share={stats.total ? stats.counts.positive / stats.total : 0}
          weekCount={stats.lastWeek.positive}
          icon={XCircle}
          tone="positive"
          href="/test-records?result=positive"
          loading={loading}
        />
        <StatCard
          label="Inconclusive results"
          value={stats.counts.inconclusive}
          share={stats.total ? stats.counts.inconclusive / stats.total : 0}
          weekCount={stats.lastWeek.inconclusive}
          icon={AlertTriangle}
          tone="inconclusive"
          href="/test-records?result=inconclusive"
          loading={loading}
        />
      </section>

      {/* ===== C. Analytics ===== */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel
          className="xl:col-span-8"
          title="Test activity"
          description={
            loading
              ? "Daily tests recorded"
              : `${rangeTotal} ${rangeTotal === 1 ? "test" : "tests"} in the last ${range} days`
          }
          actions={
            <div
              role="group"
              aria-label="Activity range"
              className="flex rounded-md border border-line bg-surface-2 p-0.5"
            >
              {RANGES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={range === value}
                  onClick={() => setRange(value)}
                  className={cx(
                    "h-7 rounded-[5px] px-2.5 text-xs font-medium transition-colors",
                    range === value
                      ? "bg-white text-ink shadow-card"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {value}D
                </button>
              ))}
            </div>
          }
          bodyClassName="px-5 pb-4 pt-5"
        >
          {loading ? (
            <div className="flex h-[210px] items-end gap-2">
              {Array.from({ length: 14 }, (_, i) => (
                <div
                  key={i}
                  className="flex-1"
                  style={{ height: `${30 + ((i * 37) % 60)}%` }}
                >
                  <Skeleton className="h-full w-full" />
                </div>
              ))}
            </div>
          ) : stats.total === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No activity recorded yet"
              description="Daily test activity will be charted here once records are created."
              className="py-14"
            />
          ) : (
            <>
              <div className="relative">
                <ActivityChart key={range} days={activity} />
                {rangeTotal === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6">
                    <p className="rounded-md border border-line bg-white/95 px-3 py-2 text-xs text-muted shadow-card">
                      No tests recorded in the last {range} days
                    </p>
                  </div>
                )}
              </div>
              <ChartLegend />
            </>
          )}
        </Panel>

        <Panel
          className="xl:col-span-4"
          title="Outcome distribution"
          description="All recorded presumptive results"
          bodyClassName="p-5"
        >
          {loading ? (
            <div className="flex flex-col items-center gap-5">
              <Skeleton className="h-[148px] w-[148px] rounded-full" />
              <div className="w-full space-y-2.5">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ) : stats.total === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No outcomes yet"
              description="Result distribution appears after the first record."
              className="py-10"
            />
          ) : (
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center xl:flex-col xl:items-stretch">
              <OutcomeDonut counts={stats.counts} total={stats.total} />

              <ul className="min-w-0 flex-1 divide-y divide-line">
                {(stats.counts.unknown
                  ? [...RESULT_KINDS, "unknown" as const]
                  : RESULT_KINDS
                ).map((kind) => {
                  const share = stats.counts[kind] / stats.total;

                  return (
                    <li key={kind} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="flex items-center gap-2 font-medium text-ink-2">
                          <span
                            className="h-2.5 w-2.5 rounded-[3px]"
                            style={{ background: RESULT_COLOR[kind] }}
                          />
                          {RESULT_LABEL[kind]}
                        </span>
                        <span className="tabular-nums text-muted">
                          <span className="font-semibold text-ink">
                            {stats.counts[kind]}
                          </span>
                          <span className="ml-2 inline-block w-10 text-right">
                            {(share * 100).toFixed(share > 0 && share < 0.1 ? 1 : 0)}%
                          </span>
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      {/* ===== D. Recent activity ===== */}
      <Panel
        className="overflow-hidden"
        title="Recent test records"
        description="Latest records stored in the evidence database"
        actions={
          <Link
            href="/test-records"
            className={buttonClass({ variant: "ghost", size: "sm" })}
          >
            View all
            <ArrowRight size={13} />
          </Link>
        }
      >
        {loading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="hidden h-4 w-28 sm:block" />
                <Skeleton className="hidden h-4 w-24 md:block" />
                <Skeleton className="ml-auto h-6 w-20" />
              </div>
            ))}
          </div>
        ) : recentRecords.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No test records yet"
            description="Saved field-test records will appear here."
            action={
              !error && (
                <Link href="/test" className={buttonClass({ variant: "primary", size: "sm" })}>
                  Start new test
                </Link>
              )
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="relative hidden overflow-x-auto scrollbar-thin lg:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-2">
                    <Th>Record ID</Th>
                    <Th>Date & time</Th>
                    <Th>Location</Th>
                    <Th>Result</Th>
                    <Th>Verification</Th>
                    <Th className="text-right">
                      <span className="sr-only">Action</span>
                    </Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentRecords.map((record) => {
                    const date = recordDate(record);
                    const location = formatLocation(record.latitude, record.longitude, 3);

                    return (
                      <tr key={record.id} className="group transition-colors hover:bg-surface-2">
                        <td className="px-4 py-3">
                          <Link
                            href={`/verify?record=${encodeURIComponent(record.record_id)}`}
                            className="whitespace-nowrap font-mono text-xs font-medium text-ink hover:text-primary"
                          >
                            {record.record_id}
                          </Link>
                          <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-muted">
                            {record.case_id || "No case reference"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="text-xs text-ink">{formatDate(date)}</p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                            {formatTime(date)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ink-2">
                          {location ?? <span className="text-subtle">Unavailable</span>}
                        </td>
                        <td className="px-4 py-3">
                          <ResultBadge result={record.result} />
                        </td>
                        <td className="px-4 py-3">
                          <IntegrityBadge record={record} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/verify?record=${encodeURIComponent(record.record_id)}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-primary-soft hover:text-primary"
                          >
                            View
                            <ArrowUpRight size={13} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile list */}
            <ul className="divide-y divide-line lg:hidden">
              {recentRecords.map((record) => {
                const date = recordDate(record);
                const location = formatLocation(record.latitude, record.longitude, 3);

                return (
                  <li key={record.id}>
                    <Link
                      href={`/verify?record=${encodeURIComponent(record.record_id)}`}
                      className="block px-4 py-3.5 transition-colors active:bg-surface-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-medium text-ink">
                            {record.record_id}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {formatDate(date)} · {formatTime(date)}
                          </p>
                        </div>
                        <ResultBadge result={record.result} />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-1 truncate text-[11px] text-muted">
                          <MapPin size={11} className="shrink-0" />
                          {location ?? "Location unavailable"}
                        </span>
                        <IntegrityBadge record={record} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>

      {/* ===== E. Integrity overview, timeline, quick access ===== */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
        <Panel
          className="md:col-span-1 xl:col-span-4"
          title="Activity timeline"
          description="Most recent record events"
          bodyClassName="px-5 py-4"
        >
          {loading ? (
            <div className="space-y-5">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : timeline.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No events yet"
              description="Record creation events will be listed here."
              className="py-8"
            />
          ) : (
            <ol className="relative">
              {timeline.map((record, index) => {
                const kind = resultKind(record.result);

                return (
                  <li key={record.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < timeline.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-[5px] top-4 h-[calc(100%-12px)] w-px bg-line"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className="relative mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white ring-1 ring-line"
                      style={{ background: RESULT_COLOR[kind] }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-xs font-medium text-ink">
                          {RESULT_LABEL[kind]} result recorded
                        </p>
                        <span className="shrink-0 text-[11px] tabular-nums text-subtle">
                          {formatRelative(recordDate(record))}
                        </span>
                      </div>
                      <Link
                        href={`/verify?record=${encodeURIComponent(record.record_id)}`}
                        className="mt-0.5 block truncate font-mono text-[11px] text-muted hover:text-primary"
                      >
                        {record.record_id}
                      </Link>
                      {(record.reagent || record.case_id) && (
                        <p className="mt-0.5 truncate text-[11px] text-subtle">
                          {[record.case_id, record.reagent].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel
          className="md:col-span-2 md:row-start-1 xl:col-span-5"
          title="Record integrity overview"
          description="Cryptographic data stored with each record"
          actions={
            <Link href="/verify" className={buttonClass({ variant: "ghost", size: "sm" })}>
              Verify a record
              <ArrowRight size={13} />
            </Link>
          }
          bodyClassName="p-5"
        >
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-2 w-full" />
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-muted">
                  <span className="text-lg font-semibold tabular-nums text-ink">
                    {stats.total ? Math.round((stats.signed / stats.total) * 100) : 0}%
                  </span>{" "}
                  of records carry an Ed25519 signed payload
                </p>
              </div>

              <div
                className="mt-3 flex h-2 overflow-hidden rounded-full bg-[#EEF2F6]"
                role="img"
                aria-label={`${stats.signed} of ${stats.total} records signed`}
              >
                <span
                  className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
                  style={{
                    width: `${stats.total ? (stats.signed / stats.total) * 100 : 0}%`,
                  }}
                />
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-4 xl:grid-cols-2">
                <IntegrityMetric
                  icon={ShieldCheck}
                  label="Signed records"
                  value={stats.signed}
                  hint="Signature + payload hash"
                />
                <IntegrityMetric
                  icon={Fingerprint}
                  label="Image hash stored"
                  value={stats.hashed}
                  hint="SHA-256 of evidence image"
                />
                <IntegrityMetric
                  icon={AlertTriangle}
                  label="Unsigned / legacy"
                  value={stats.total - stats.signed}
                  hint="Cannot be fully verified"
                />
                <IntegrityMetric
                  icon={CheckCircle2}
                  label="Marked verified"
                  value={stats.storedVerified}
                  hint="Stored status"
                />
              </dl>
            </>
          )}
        </Panel>

        <Panel
          className="md:col-span-1 xl:col-span-3"
          title="Quick access"
          bodyClassName="p-2"
        >
          <QuickLink
            href="/test"
            icon={ScanLine}
            title="Start a field test"
            description="Select reagent, capture image, analyse"
          />
          <QuickLink
            href="/test-records"
            icon={ClipboardList}
            title="Browse test records"
            description="Search, filter and review all records"
          />
          <QuickLink
            href="/verify"
            icon={ShieldCheck}
            title="Verify record integrity"
            description="Check image hash and digital signature"
          />
        </Panel>
      </div>

      <div className="flex flex-col gap-2 text-[11px] text-subtle sm:flex-row sm:items-center sm:justify-between">
        <span>
          Source: Supabase · test_records
          {lastUpdated && !error && (
            <>
              {" "}· Last synced{" "}
              {lastUpdated.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </>
          )}
        </span>
      </div>

      <Notice title="Presumptive result.">
        NarcoLens supports digital documentation and prototype interpretation
        of field-test results. An integrity check confirms record integrity,
        not the scientific accuracy of the underlying result. Confirmatory
        laboratory testing remains necessary where applicable.
      </Notice>
    </div>
  );
}

/* ==========================================================
   Local components
   ========================================================== */

const STAT_TONES = {
  neutral: { icon: "bg-navy-900 text-white", bar: "#101B2D" },
  negative: { icon: "bg-success-soft text-success", bar: RESULT_COLOR.negative },
  positive: { icon: "bg-danger-soft text-danger", bar: RESULT_COLOR.positive },
  inconclusive: { icon: "bg-warning-soft text-warning", bar: RESULT_COLOR.inconclusive },
} as const;

function StatCard({
  label,
  value,
  share,
  weekCount,
  icon: Icon,
  tone,
  href,
  loading,
}: {
  label: string;
  value: number;
  share: number | null;
  weekCount: number;
  icon: LucideIcon;
  tone: keyof typeof STAT_TONES;
  href: string;
  loading: boolean;
}) {
  const style = STAT_TONES[tone];

  return (
    <Link
      href={href}
      className="group relative min-w-0 rounded-lg border border-line bg-white p-4 shadow-card sm:p-5 transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-raised"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-md sm:h-8 sm:w-8", style.icon)}>
          <Icon size={16} />
        </span>
      </div>

      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-20" />
          <Skeleton className="mt-4 h-1.5 w-full" />
          <Skeleton className="mt-3 h-3 w-32" />
        </>
      ) : (
        <>
          <p className="mt-2 text-2xl font-semibold leading-8 tracking-[-0.02em] tabular-nums text-ink sm:text-[28px] sm:leading-9">
            {value.toLocaleString()}
          </p>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEF2F6]">
            <span
              className="block h-full rounded-full transition-[width] duration-700 ease-out"
              style={{
                width: `${share === null ? (value ? 100 : 0) : share * 100}%`,
                background: style.bar,
              }}
            />
          </div>

          <div className="mt-2.5 flex flex-col gap-0.5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
            <span>
              {share === null
                ? "All recorded tests"
                : `${(share * 100).toFixed(share > 0 && share < 0.1 ? 1 : 0)}% of all tests`}
            </span>
            <span className="tabular-nums">
              <span className="font-medium text-ink-2">+{weekCount}</span> 7d
            </span>
          </div>
        </>
      )}

      <ArrowUpRight
        size={14}
        className="absolute right-5 top-[52px] hidden text-subtle opacity-0 sm:block transition-opacity duration-200 group-hover:opacity-100"
      />
    </Link>
  );
}

function ChartLegend() {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3">
      {RESULT_KINDS.map((kind) => (
        <span key={kind} className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: RESULT_COLOR[kind] }} />
          {RESULT_LABEL[kind]}
        </span>
      ))}
    </div>
  );
}

function Th({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cx(
        "whitespace-nowrap px-4 py-2.5 text-[11px] font-medium text-muted first:pl-5 last:pr-5",
        className
      )}
    >
      {children}
    </th>
  );
}

function IntegrityMetric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <div className="bg-white p-3.5">
      <dt className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
        <Icon size={13} className="text-subtle" />
        {label}
      </dt>
      <dd className="mt-1.5 text-lg font-semibold tabular-nums text-ink">
        {value.toLocaleString()}
      </dd>
      <dd className="text-[11px] text-subtle">{hint}</dd>
    </div>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-md px-3 py-3 transition-colors hover:bg-surface-2"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-white text-ink-2 transition-colors group-hover:border-primary-line group-hover:text-primary">
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-ink">{title}</span>
        <span className="block truncate text-[11px] text-muted">{description}</span>
      </span>
      <ArrowRight
        size={14}
        className="shrink-0 text-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
      />
    </Link>
  );
}
