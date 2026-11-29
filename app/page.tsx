"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  ClipboardList,
  Database,
  FileSignature,
  RefreshCw,
  ScanLine,
  Server,
  ShieldCheck,
  Timer,
  type LucideIcon,
} from "lucide-react";

import { IntegrityBadge, RESULT_RAIL, ResultBadge } from "@/app/components/badges";
import {
  ActivityChart,
  CompositionBar,
  MethodMatrix,
  Sparkline,
  type ActivityDay,
  type MethodRow,
} from "@/app/components/charts";
import {
  Alert,
  Button,
  EmptyState,
  Meter,
  Notice,
  PageHeader,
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
  formatConfidence,
  formatLocation,
  formatRelative,
  formatTime,
  isSigned,
  recordDate,
  resultKind,
  type ResultKind,
  type TestRecord,
} from "@/lib/records";
import { useServiceStatus } from "@/lib/service-status";

type Range = 7 | 14 | 30 | 90;

const RANGES: Range[] = [7, 14, 30, 90];
const DAY_MS = 24 * 60 * 60 * 1000;

function emptyCounts(): Record<ResultKind, number> {
  return { negative: 0, positive: 0, inconclusive: 0, unknown: 0 };
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function share(part: number, whole: number) {
  if (!whole) return "0%";
  const value = (part / whole) * 100;
  return `${value > 0 && value < 10 ? value.toFixed(1) : Math.round(value)}%`;
}

export default function Home() {
  const [records, setRecords] = useState<TestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [range, setRange] = useState<Range>(30);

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

  /* ---------------- Daily index ---------------- */

  /* Count of records per local calendar day and outcome */
  const byDay = useMemo(() => {
    const map = new Map<string, Record<ResultKind, number>>();

    for (const record of records) {
      const date = recordDate(record);
      if (!date) continue;

      const key = dayKey(new Date(date));
      const counts = map.get(key) ?? emptyCounts();
      counts[resultKind(record.result)] += 1;
      map.set(key, counts);
    }

    return map;
  }, [records]);

  /* Daily series ending today, oldest first */
  const series = useCallback(
    (length: number) => {
      if (!now) return [];

      const today = startOfDay(now);

      return Array.from({ length }, (_, i) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (length - 1 - i));
        const counts = byDay.get(dayKey(date)) ?? emptyCounts();

        return {
          date,
          counts,
          total: counts.negative + counts.positive + counts.inconclusive + counts.unknown,
        };
      });
    },
    [byDay, now]
  );

  /* ---------------- Overview statistics ---------------- */

  const stats = useMemo(() => {
    const counts = emptyCounts();
    let signed = 0;
    let storedVerified = 0;

    for (const record of records) {
      counts[resultKind(record.result)] += 1;
      if (isSigned(record)) signed += 1;
      if (record.verification_status?.toLowerCase() === "verified") storedVerified += 1;
    }

    const last14 = series(14);
    const thisWeek = last14.slice(7);
    const previousWeek = last14.slice(0, 7);

    const weekCounts = emptyCounts();
    for (const day of thisWeek) {
      for (const kind of RESULT_KINDS) weekCounts[kind] += day.counts[kind];
    }

    return {
      total: records.length,
      counts,
      signed,
      storedVerified,
      weekTotal: thisWeek.reduce((sum, d) => sum + d.total, 0),
      previousWeekTotal: previousWeek.reduce((sum, d) => sum + d.total, 0),
      weekCounts,
      sparks: Object.fromEntries(
        RESULT_KINDS.map((kind) => [kind, last14.map((d) => d.counts[kind])])
      ) as Record<(typeof RESULT_KINDS)[number], number[]>,
    };
  }, [records, series]);

  /* ---------------- Activity ---------------- */

  const activity = useMemo(() => {
    /* Six extra leading days so the first average is a full window */
    const extended = series(range + 6);
    const days: ActivityDay[] = extended.slice(6).map((day) => ({
      key: dayKey(day.date),
      label: day.date.toLocaleDateString([], { day: "numeric", month: "short" }),
      longLabel: day.date.toLocaleDateString([], {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
      counts: day.counts,
      total: day.total,
    }));

    const average = days.map((_, i) => {
      const window = extended.slice(i, i + 7);
      return window.reduce((sum, d) => sum + d.total, 0) / 7;
    });

    const total = days.reduce((sum, d) => sum + d.total, 0);
    const positives = days.reduce((sum, d) => sum + d.counts.positive, 0);
    const peak = days.reduce<ActivityDay | null>(
      (best, day) => (day.total > (best?.total ?? 0) ? day : best),
      null
    );

    return { days, average, total, positives, peak };
  }, [series, range]);

  /* ---------------- Outcomes by method ---------------- */

  const methodRows = useMemo<MethodRow[]>(() => {
    const map = new Map<string, MethodRow>();

    for (const record of records) {
      const profile = record.profile_id || "UNSPECIFIED";
      const row =
        map.get(profile) ??
        {
          method: record.reagent || record.test_kit || "Unspecified method",
          profile: record.profile_id ? `${record.profile_id}` : "No profile",
          counts: emptyCounts(),
          total: 0,
        };

      row.counts[resultKind(record.result)] += 1;
      row.total += 1;
      map.set(profile, row);
    }

    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [records]);

  /* ---------------- Evidence log ---------------- */

  const logGroups = useMemo(() => {
    const groups: { label: string; records: TestRecord[] }[] = [];
    const today = now ? dayKey(now) : "";
    const yesterday = now ? dayKey(new Date(now.getTime() - DAY_MS)) : "";

    for (const record of records.slice(0, 8)) {
      const date = recordDate(record);
      const key = date ? dayKey(new Date(date)) : "unknown";
      const label =
        key === today
          ? "Today"
          : key === yesterday
            ? "Yesterday"
            : date
              ? new Date(date).toLocaleDateString([], {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })
              : "Date unavailable";

      const last = groups[groups.length - 1];
      if (last?.label === label) {
        last.records.push(record);
      } else {
        groups.push({ label, records: [record] });
      }
    }

    return groups;
  }, [records, now]);

  const weekDelta = stats.weekTotal - stats.previousWeekTotal;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Operations overview"
        description={`Presumptive field-test activity, outcomes and record integrity for ${OPERATOR.unit}.`}
        meta={
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            <span>
            {now
              ? now.toLocaleDateString([], {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : " "}
            </span>
            {lastUpdated && !error && (
              <span className="sm:border-l sm:border-line-strong sm:pl-4">
                Records synced at {formatTime(lastUpdated.toISOString())}
              </span>
            )}
          </p>
        }
        actions={
          <>
            <Button
              onClick={() => void loadDashboard(true)}
              disabled={refreshing || loading}
              aria-label="Refresh dashboard data"
              title="Refresh data"
              className="w-9 px-0"
            >
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            </Button>
            <Link href="/verify" className={buttonClass()}>
              <ShieldCheck size={16} />
              Verify record
            </Link>
            <Link href="/test" className={buttonClass({ variant: "primary" })}>
              <ScanLine size={16} />
              Start new test
            </Link>
          </>
        }
      />

      {error && (
        <Alert
          tone="danger"
          title="Dashboard data could not be loaded"
          action={
            <Button size="sm" onClick={() => void loadDashboard(true)} disabled={refreshing}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* ===== Overview + operational status ===== */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section
          aria-label="Records overview"
          className="overflow-hidden rounded-md border border-line bg-white shadow-card xl:col-span-8"
        >
          <div className="grid gap-6 p-6 md:grid-cols-[minmax(0,240px)_1fr] md:items-end">
            <div>
              <p className="text-[13px] font-medium text-muted">Recorded tests</p>
              {loading ? (
                <Skeleton className="mt-2 h-14 w-28" />
              ) : (
                <p className="mt-1 text-[56px] font-bold leading-none tracking-[-0.04em] tabular text-ink">
                  {stats.total.toLocaleString()}
                </p>
              )}
              <p className="mt-3 text-[13px] text-muted">
                {loading ? (
                  " "
                ) : (
                  <>
                    <span className="font-semibold text-ink">+{stats.weekTotal}</span> in the last
                    7 days
                    <span
                      className={cx(
                        "ml-2 font-semibold",
                        weekDelta > 0 ? "text-success" : weekDelta < 0 ? "text-danger" : "text-muted"
                      )}
                    >
                      {weekDelta > 0 ? "▲" : weekDelta < 0 ? "▼" : "–"} {Math.abs(weekDelta)} vs prior week
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="min-w-0">
              <div className="mb-2.5 flex items-baseline justify-between text-[13px]">
                <span className="font-medium text-ink-2">Outcome composition</span>
                <span className="text-muted">All records</span>
              </div>
              {loading ? <Skeleton className="h-3 w-full" /> : <CompositionBar counts={stats.counts} total={stats.total} />}
            </div>
          </div>

          <div className="grid grid-cols-1 border-t border-line-soft sm:grid-cols-3">
            {RESULT_KINDS.map((kind, i) => (
              <div
                key={kind}
                className={cx(
                  "px-6 py-5",
                  i > 0 && "border-t border-line-soft sm:border-l sm:border-t-0"
                )}
              >
                <Link
                  href={`/test-records?result=${kind}`}
                  className="group flex items-center justify-between gap-2 text-[13px] font-semibold text-ink-2 hover:text-primary"
                >
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: RESULT_COLOR[kind] }} />
                    {RESULT_LABEL[kind]}
                  </span>
                  <ArrowUpRight size={15} className="text-subtle transition-colors group-hover:text-primary" />
                </Link>

                {loading ? (
                  <>
                    <Skeleton className="mt-3 h-7 w-16" />
                    <Skeleton className="mt-3 h-8 w-full" />
                  </>
                ) : (
                  <>
                    <p className="mt-2 flex items-baseline gap-2">
                      <span className="text-[28px] font-bold leading-none tracking-[-0.02em] tabular text-ink">
                        {stats.counts[kind]}
                      </span>
                      <span className="text-[13px] font-medium tabular text-muted">
                        {share(stats.counts[kind], stats.total)}
                      </span>
                    </p>
                    <Sparkline values={stats.sparks[kind]} color={RESULT_COLOR[kind]} className="mt-3" />
                    <p className="mt-1.5 flex justify-between text-xs text-muted">
                      <span>Last 14 days</span>
                      <span className="tabular">+{stats.weekCounts[kind]} this week</span>
                    </p>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        <OperationalStatus
          className="xl:col-span-4"
          loading={loading}
          error={Boolean(error)}
          lastUpdated={lastUpdated}
          total={stats.total}
          signed={stats.signed}
          storedVerified={stats.storedVerified}
          latest={records[0] ?? null}
        />
      </div>

      {/* ===== Analytics ===== */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          className="xl:col-span-7"
          title="Test activity"
          description="Daily tests by outcome, with trailing 7-day average"
          actions={
            <div role="group" aria-label="Activity range" className="flex rounded-[5px] border border-line bg-surface-2 p-0.5">
              {RANGES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={range === value}
                  onClick={() => setRange(value)}
                  className={cx(
                    "h-7 rounded-[4px] px-2.5 text-[13px] font-semibold transition-colors",
                    range === value ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink"
                  )}
                >
                  {value}d
                </button>
              ))}
            </div>
          }
        >
          <dl className="grid grid-cols-2 border-b border-line-soft sm:grid-cols-4">
            <PeriodStat label={`Tests, last ${range} days`} value={loading ? null : activity.total.toLocaleString()} />
            <PeriodStat label="Daily average" value={loading ? null : (activity.total / range).toFixed(1)} />
            <PeriodStat
              label="Busiest day"
              value={loading ? null : activity.peak ? `${activity.peak.total} on ${activity.peak.label}` : "None"}
            />
            <PeriodStat
              label="Positive share"
              value={loading ? null : share(activity.positives, activity.total)}
            />
          </dl>

          <div className="px-5 pb-4 pt-5">
            {loading ? (
              <div className="flex h-[236px] items-end gap-2">
                {Array.from({ length: 18 }, (_, i) => (
                  <div key={i} className="flex-1" style={{ height: `${25 + ((i * 37) % 65)}%` }}>
                    <Skeleton className="h-full w-full" />
                  </div>
                ))}
              </div>
            ) : stats.total === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No activity recorded yet"
                description="Daily test activity is charted here once records are created."
                className="py-16"
              />
            ) : (
              <div className="relative">
                <ActivityChart key={range} days={activity.days} average={activity.average} />
                {activity.total === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6">
                    <p className="rounded-md border border-line bg-white px-3 py-2 text-[13px] text-muted shadow-card">
                      No tests recorded in the last {range} days
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line-soft pt-3 text-xs text-muted">
              {RESULT_KINDS.map((kind) => (
                <span key={kind} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: RESULT_COLOR[kind] }} />
                  {RESULT_LABEL[kind]}
                </span>
              ))}
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-navy-900" />
                7-day average
              </span>
            </div>
          </div>
        </Panel>

        <Panel
          className="xl:col-span-5"
          title="Outcomes by test method"
          description="Record count per reagent profile"
          bodyClassName="px-5 py-4"
        >
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : methodRows.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No methods recorded" className="py-10" />
          ) : (
            <MethodMatrix rows={methodRows} />
          )}
        </Panel>
      </div>

      {/* ===== Evidence log ===== */}
      <Panel
        title="Evidence log"
        description="Most recent records, newest first"
        actions={
          <Link href="/test-records" className={buttonClass({ size: "sm" })}>
            Open test records
          </Link>
        }
      >
        {loading ? (
          <div className="divide-y divide-line-soft">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-5 px-5 py-4">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="hidden h-4 w-32 md:block" />
                <Skeleton className="ml-auto h-6 w-24" />
              </div>
            ))}
          </div>
        ) : logGroups.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No test records yet"
            description="Saved field-test records appear here."
            action={
              !error && (
                <Link href="/test" className={buttonClass({ variant: "primary", size: "sm" })}>
                  Start new test
                </Link>
              )
            }
          />
        ) : (
          <div>
            {logGroups.map((group) => (
              <div key={group.label}>
                <p className="border-b border-line-soft bg-surface-2 px-5 py-2 text-xs font-semibold text-ink-2">
                  {group.label}
                </p>
                <ul className="divide-y divide-line-soft">
                  {group.records.map((record) => (
                    <LogRow key={record.id} record={record} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Notice title="Presumptive results.">
        NarcoLens supports digital documentation and prototype interpretation
        of field-test results. An integrity check confirms that a record is
        unaltered, not the scientific accuracy of its result. Confirmatory
        laboratory testing remains necessary where applicable.
      </Notice>
    </div>
  );
}

/* ==========================================================
   Local components
   ========================================================== */

function PeriodStat({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="border-line-soft px-5 py-3.5 [&:nth-child(n+2)]:border-l max-sm:[&:nth-child(3)]:border-l-0 max-sm:[&:nth-child(n+3)]:border-t">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-bold tabular text-ink">
        {value === null ? <Skeleton className="mt-1 h-4 w-16" /> : value}
      </dd>
    </div>
  );
}

function OperationalStatus({
  className,
  loading,
  error,
  lastUpdated,
  total,
  signed,
  storedVerified,
  latest,
}: {
  className?: string;
  loading: boolean;
  error: boolean;
  lastUpdated: Date | null;
  total: number;
  signed: number;
  storedVerified: number;
  latest: TestRecord | null;
}) {
  const service = useServiceStatus();

  return (
    <Panel className={className} title="Operational status" bodyClassName="divide-y divide-line-soft">
      <StatusRow
        icon={Server}
        label="Analysis service"
        state={service.state === "online" ? "ok" : service.state === "offline" ? "fail" : "pending"}
        value={
          service.state === "online"
            ? "Online"
            : service.state === "offline"
              ? "Unreachable"
              : "Checking"
        }
        detail={
          service.state === "online" && service.latencyMs !== null
            ? `Responded in ${service.latencyMs} ms`
            : service.state === "offline"
              ? "Analysis and signing are unavailable"
              : "Contacting service"
        }
      />
      <StatusRow
        icon={Database}
        label="Records database"
        state={loading ? "pending" : error ? "fail" : "ok"}
        value={loading ? "Connecting" : error ? "Error" : "Connected"}
        detail={
          lastUpdated && !error
            ? `Synced at ${formatTime(lastUpdated.toISOString())}`
            : error
              ? "Records could not be retrieved"
              : "Loading records"
        }
      />
      <div className="px-5 py-3.5">
        <div className="flex items-center gap-3">
          <FileSignature size={18} className="shrink-0 text-subtle" />
          <span className="flex-1 text-[13px] font-medium text-ink-2">Signed records</span>
          <span className="text-[13px] font-bold tabular text-ink">
            {loading ? "–" : `${signed} of ${total}`}
          </span>
        </div>
        <Meter value={total ? (signed / total) * 100 : 0} className="ml-[30px] mt-2" />
        <p className="ml-[30px] mt-1.5 text-xs text-muted">
          {loading ? " " : `${storedVerified} marked verified, ${total - signed} unsigned or legacy`}
        </p>
      </div>
      <div className="flex items-start gap-3 px-5 py-3.5">
        <Timer size={18} className="mt-0.5 shrink-0 text-subtle" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] font-medium text-ink-2">Latest record</span>
            <span className="text-[13px] font-bold text-ink">
              {loading ? "–" : latest ? formatRelative(recordDate(latest)) : "None"}
            </span>
          </div>
          {latest && (
            <Link
              href={`/verify?record=${encodeURIComponent(latest.record_id)}`}
              className="mt-0.5 block truncate font-mono text-xs text-muted hover:text-primary"
            >
              {latest.record_id}
            </Link>
          )}
        </div>
      </div>
    </Panel>
  );
}

function StatusRow({
  icon: Icon,
  label,
  state,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  state: "ok" | "fail" | "pending";
  value: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 px-5 py-3.5">
      <Icon size={18} className="mt-0.5 shrink-0 text-subtle" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-medium text-ink-2">{label}</span>
          <span
            className={cx(
              "inline-flex items-center gap-1.5 text-[13px] font-bold transition-colors",
              state === "ok" && "text-success",
              state === "fail" && "text-danger",
              state === "pending" && "text-muted"
            )}
          >
            <span
              className={cx(
                "h-2 w-2 rounded-full",
                state === "ok" && "bg-success-mark",
                state === "fail" && "bg-danger-mark",
                state === "pending" && "bg-subtle"
              )}
            />
            {value}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted">{detail}</p>
      </div>
    </div>
  );
}

function LogRow({ record }: { record: TestRecord }) {
  const date = recordDate(record);
  const location = formatLocation(record.latitude, record.longitude, 3);
  const href = `/verify?record=${encodeURIComponent(record.record_id)}`;

  return (
    <li className="group relative">
      <span
        aria-hidden="true"
        className={cx("absolute inset-y-0 left-0 w-[3px]", RESULT_RAIL[resultKind(record.result)])}
      />
      <Link
        href={href}
        className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3.5 transition-colors hover:bg-surface-2 md:grid-cols-[56px_minmax(0,1.3fr)_minmax(0,1.2fr)_120px_96px_110px_20px]"
      >
        <span className="text-[13px] font-semibold tabular text-ink-2">{formatTime(date)}</span>

        <span className="min-w-0">
          <span className="block truncate font-mono text-[13px] font-medium text-ink group-hover:text-primary">
            {record.record_id}
          </span>
          <span className="block truncate text-xs text-muted">
            {record.case_id || "No case reference"}
          </span>
        </span>

        <span className="hidden min-w-0 md:block">
          <span className="block truncate text-[13px] text-ink">
            {record.reagent || record.test_kit || "—"}
          </span>
          <span className="block truncate font-mono text-xs text-muted">
            {location ?? "No location"}
          </span>
        </span>

        <span className="justify-self-end md:justify-self-start">
          <ResultBadge result={record.result} />
        </span>

        <span className="hidden text-[13px] font-semibold tabular text-ink-2 md:block">
          {formatConfidence(record.confidence)}
        </span>

        <span className="col-start-2 md:col-start-auto">
          <IntegrityBadge record={record} />
        </span>

        <ArrowUpRight
          size={16}
          className="hidden text-subtle transition-colors group-hover:text-primary md:block"
        />
      </Link>
    </li>
  );
}
