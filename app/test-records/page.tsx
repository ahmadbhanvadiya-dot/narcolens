"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowDown,
  ArrowUp,
    CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  ScanLine,
  Search,
  SearchX,
  ShieldCheck,
  X,
} from "lucide-react";

import { IntegrityBadge, ResultBadge } from "@/app/components/badges";
import {
  Alert,
  Button,
  EmptyState,
  Notice,
  PageHeader,
  Skeleton,
  buttonClass,
  cx,
} from "@/app/components/ui";
import {
  RESULT_COLOR,
  RESULT_KINDS,
  RESULT_LABEL,
  dayKey,
  fetchTestRecords,
  formatDate,
  formatLocation,
  formatTime,
  isSigned,
  recordDate,
  resultKind,
  type ResultKind,
  type TestRecord,
} from "@/lib/records";

type ResultFilter = "all" | Exclude<ResultKind, "unknown">;
type IntegrityFilter = "all" | "signed" | "unsigned";

const PAGE_SIZES = [10, 25, 50];

const noopSubscribe = () => () => {};

export default function TestRecordsPage() {
  const [records, setRecords] = useState<TestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [search, setSearch] = useState("");
  /* ?result=… from dashboard links sets the initial result filter */
  const urlResult = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get("result")?.toLowerCase() ?? null,
    () => null
  );
  const [chosenResult, setResultFilter] = useState<ResultFilter | null>(null);
  const resultFilter: ResultFilter =
    chosenResult ??
    (urlResult && (RESULT_KINDS as string[]).includes(urlResult)
      ? (urlResult as ResultFilter)
      : "all");
  const [integrityFilter, setIntegrityFilter] = useState<IntegrityFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    void loadRecords();
  }, []);

  async function loadRecords() {
    try {
      setRefreshing(true);
      setError("");

      setRecords(await fetchTestRecords());
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Unable to load test records:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load test records. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  /* Filter changes always return to the first page */
  function update<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  const counts = useMemo(() => {
    const result: Record<ResultKind, number> = {
      negative: 0,
      positive: 0,
      inconclusive: 0,
      unknown: 0,
    };

    for (const record of records) result[resultKind(record.result)] += 1;

    return result;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = records.filter((record) => {
      if (resultFilter !== "all" && resultKind(record.result) !== resultFilter) {
        return false;
      }

      if (integrityFilter === "signed" && !isSigned(record)) return false;
      if (integrityFilter === "unsigned" && isSigned(record)) return false;

      if (dateFrom || dateTo) {
        const date = recordDate(record);
        if (!date) return false;

        const key = dayKey(new Date(date));
        if (dateFrom && key < dateFrom) return false;
        if (dateTo && key > dateTo) return false;
      }

      if (!query) return true;

      return [
        record.record_id,
        record.case_id,
        record.reagent,
        record.profile_id,
        record.profile_version,
        record.operator_id,
        record.test_kit,
      ].some((field) => field?.toLowerCase().includes(query));
    });

    return sortAsc ? [...filtered].reverse() : filtered;
  }, [records, search, resultFilter, integrityFilter, dateFrom, dateTo, sortAsc]);

  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const pageRecords = filteredRecords.slice(pageStart, pageStart + pageSize);

  const hasFilters =
    Boolean(search) ||
    resultFilter !== "all" ||
    integrityFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  function clearFilters() {
    setSearch("");
    setResultFilter("all");
    setIntegrityFilter("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const tabs: { value: ResultFilter; label: string; count: number }[] = [
    { value: "all", label: "All records", count: records.length },
    ...RESULT_KINDS.map((kind) => ({
      value: kind,
      label: RESULT_LABEL[kind],
      count: counts[kind],
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Record management"
        title="Test Records"
        description="Search, filter and review digitally recorded presumptive field-test results."
        actions={
          <>
            <Button onClick={() => void loadRecords()} disabled={refreshing}>
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing" : "Refresh"}
            </Button>
            <Link href="/test" className={buttonClass({ variant: "primary" })}>
              <ScanLine size={15} />
              New test
            </Link>
          </>
        }
      />

      {error && (
        <Alert
          tone="danger"
          title="Could not load records"
          action={
            <Button size="sm" onClick={() => void loadRecords()} disabled={refreshing}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
        {/* Result tabs */}
        <div className="overflow-x-auto border-b border-line scrollbar-thin">
          <div role="tablist" aria-label="Filter by result" className="flex min-w-max px-2">
            {tabs.map((tab) => {
              const active = resultFilter === tab.value;

              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => update(setResultFilter)(tab.value)}
                  className={cx(
                    "relative flex h-11 items-center gap-2 px-3 text-[13px] font-medium transition-colors",
                    active ? "text-ink" : "text-muted hover:text-ink"
                  )}
                >
                  {tab.value !== "all" && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: RESULT_COLOR[tab.value] }}
                    />
                  )}
                  {tab.label}
                  <span
                    className={cx(
                      "rounded px-1.5 py-0.5 text-[11px] tabular-nums",
                      active ? "bg-navy-900 text-white" : "bg-surface-2 text-muted"
                    )}
                  >
                    {loading ? "–" : tab.count}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cx(
                      "absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary transition-opacity duration-200",
                      active ? "opacity-100" : "opacity-0"
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
            />
            <input
              type="search"
              aria-label="Search records"
              value={search}
              onChange={(event) => update(setSearch)(event.target.value)}
              placeholder="Search record ID, case, reagent, profile or operator"
              className="h-9 w-full rounded-md border border-line bg-white pl-9 pr-3 text-[13px] text-ink outline-none transition placeholder:text-subtle focus:border-primary focus:ring-3 focus:ring-primary/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-md border border-line bg-white pl-2.5 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/10">
              <CalendarDays size={14} className="shrink-0 text-subtle" />
              <label className="sr-only" htmlFor="date-from">From date</label>
              <input
                id="date-from"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => update(setDateFrom)(event.target.value)}
                className="h-9 w-[118px] bg-transparent text-xs text-ink outline-none"
              />
              <span className="text-xs text-subtle">–</span>
              <label className="sr-only" htmlFor="date-to">To date</label>
              <input
                id="date-to"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => update(setDateTo)(event.target.value)}
                className="h-9 w-[118px] bg-transparent pr-2 text-xs text-ink outline-none"
              />
            </div>

            <label className="sr-only" htmlFor="integrity-filter">Integrity</label>
            <select
              id="integrity-filter"
              value={integrityFilter}
              onChange={(event) =>
                update(setIntegrityFilter)(event.target.value as IntegrityFilter)
              }
              className="h-9 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-ink-2 outline-none focus:border-primary focus:ring-3 focus:ring-primary/10"
            >
              <option value="all">All integrity states</option>
              <option value="signed">Signed records</option>
              <option value="unsigned">Unsigned / legacy</option>
            </select>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X size={13} />
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-6 px-5 py-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="hidden h-4 w-32 md:block" />
                <Skeleton className="hidden h-6 w-20 md:block" />
                <Skeleton className="hidden h-4 w-16 lg:block" />
                <Skeleton className="ml-auto h-4 w-28" />
              </div>
            ))}
          </div>
        ) : error && records.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Records are unavailable"
            description="Resolve the connection issue and try refreshing."
          />
        ) : filteredRecords.length === 0 ? (
          records.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No test records yet"
              description="Completed records will appear here once saved."
              action={
                <Link href="/test" className={buttonClass({ variant: "primary", size: "sm" })}>
                  Start new test
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title="No matching records"
              description="Try a different search term, date range or result filter."
              action={
                <Button size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          )
        ) : (
          <>
            {/* Desktop table */}
            <div className="relative hidden overflow-x-auto scrollbar-thin md:block">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-2">
                    <Th>Record</Th>
                    <Th>Reagent / profile</Th>
                    <Th>Result</Th>
                    <Th>Confidence</Th>
                    <Th>Operator</Th>
                    <Th>
                      <button
                        type="button"
                        onClick={() => setSortAsc((value) => !value)}
                        className="inline-flex items-center gap-1 hover:text-ink"
                        aria-label={`Sort by date ${sortAsc ? "descending" : "ascending"}`}
                      >
                        Date & time
                        {sortAsc ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                      </button>
                    </Th>
                    <Th>Integrity</Th>
                    <Th>
                      <span className="sr-only">Action</span>
                    </Th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-line">
                  {pageRecords.map((record) => {
                    const date = recordDate(record);
                    const href = `/verify?record=${encodeURIComponent(record.record_id)}`;

                    return (
                      <tr key={record.id} className="transition-colors hover:bg-surface-2">
                        <td className="px-4 py-3">
                          <Link
                            href={href}
                            className="whitespace-nowrap font-mono text-xs font-medium text-ink hover:text-primary"
                          >
                            {record.record_id}
                          </Link>
                          <p className="mt-0.5 max-w-[200px] truncate text-[11px] text-muted">
                            {record.case_id || "No case reference"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-[180px] truncate text-xs text-ink">
                            {record.reagent || record.test_kit || "—"}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {record.profile_id
                              ? `${record.profile_id} v${record.profile_version || "—"}`
                              : "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <ResultBadge result={record.result} />
                        </td>
                        <td className="px-4 py-3">
                          <Confidence value={record.confidence} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-2">
                          {record.operator_id || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="text-xs text-ink">{formatDate(date)}</p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                            {formatTime(date)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <IntegrityBadge record={record} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={href}
                            aria-label={`Verify record ${record.record_id}`}
                            title="Verify record"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-primary-soft hover:text-primary"
                          >
                            <ShieldCheck size={15} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {pageRecords.map((record) => {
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
                            {record.case_id || "No case reference"} ·{" "}
                            {record.reagent || record.test_kit || "—"}
                          </p>
                        </div>
                        <ResultBadge result={record.result} />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                        <span>
                          {formatDate(date)} · {formatTime(date)}
                          {location && <> · {location}</>}
                        </span>
                        <IntegrityBadge record={record} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Pagination */}
            <div className="flex flex-col gap-3 border-t border-line bg-surface-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex items-center gap-3 text-xs text-muted">
                <span>
                  <span className="font-medium tabular-nums text-ink">
                    {pageStart + 1}–{Math.min(pageStart + pageSize, filteredRecords.length)}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium tabular-nums text-ink">
                    {filteredRecords.length}
                  </span>
                  {filteredRecords.length !== records.length && (
                    <> (filtered from {records.length})</>
                  )}
                </span>

                <label className="sr-only" htmlFor="page-size">Rows per page</label>
                <select
                  id="page-size"
                  value={pageSize}
                  onChange={(event) => update(setPageSize)(Number(event.target.value))}
                  className="h-7 rounded border border-line bg-white px-1.5 text-xs text-ink-2 outline-none focus:border-primary"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  className="w-8 px-0"
                >
                  <ChevronLeft size={14} />
                </Button>

                {pageNumbers(currentPage, pageCount).map((value, index) =>
                  value === null ? (
                    <span key={`gap-${index}`} className="w-6 text-center text-xs text-subtle">
                      …
                    </span>
                  ) : (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPage(value)}
                      aria-current={value === currentPage ? "page" : undefined}
                      className={cx(
                        "h-8 min-w-8 rounded-md px-2 text-xs font-medium tabular-nums transition-colors",
                        value === currentPage
                          ? "bg-navy-900 text-white"
                          : "text-ink-2 hover:bg-white"
                      )}
                    >
                      {value}
                    </button>
                  )
                )}

                <Button
                  size="sm"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === pageCount}
                  aria-label="Next page"
                  className="w-8 px-0"
                >
                  <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      <p className="text-[11px] text-subtle">
        Source: Supabase · test_records
        {lastUpdated && (
          <>
            {" "}· Last synced{" "}
            {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </>
        )}
      </p>

      <Notice title="Important notice.">
        NarcoLens supports digital documentation and prototype interpretation
        of presumptive field-test results. A stored record or successful
        integrity check does not establish the accuracy of the underlying test
        result. Confirmatory laboratory testing remains necessary where
        applicable.
      </Notice>
    </div>
  );
}

/* ==========================================================
   Local components
   ========================================================== */

function pageNumbers(current: number, count: number): (number | null)[] {
  if (count <= 7) {
    return Array.from({ length: count }, (_, i) => i + 1);
  }

  const pages = new Set([1, count, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b);
  const result: (number | null)[] = [];

  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) result.push(null);
    result.push(value);
  });

  return result;
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th
      scope="col"
      className="whitespace-nowrap px-4 py-2.5 text-[11px] font-medium text-muted first:pl-5 last:pr-5"
    >
      {children}
    </th>
  );
}

function Confidence({ value }: { value: number | null }) {
  if (value == null) {
    return <span className="text-xs text-subtle">—</span>;
  }

  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className="flex items-center gap-2">
      <span className="hidden h-1 w-10 overflow-hidden rounded-full bg-[#EEF2F6] xl:block">
        <span
          className="block h-full rounded-full bg-navy-600"
          style={{ width: `${clamped}%` }}
        />
      </span>
      <span className="text-xs tabular-nums text-ink-2">{value.toFixed(1)}%</span>
    </div>
  );
}
