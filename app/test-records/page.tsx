"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  RefreshCw,
  ScanLine,
  Search,
  SearchX,
  X,
} from "lucide-react";

import { IntegrityBadge, RESULT_RAIL, ResultBadge } from "@/app/components/badges";
import {
  Alert,
  Button,
  EmptyState,
  Meter,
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
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement | null>(null);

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

  /* "/" focuses the search field */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== "/" || target?.closest("input, textarea, select")) return;
      event.preventDefault();
      searchRef.current?.focus();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
    <div className="space-y-8">
      <PageHeader
        title="Test records"
        description="Search and review every digitally recorded presumptive field test. Open a record to verify its integrity."
        meta={
          <p className="text-[13px] text-muted">
            {loading
              ? " "
              : `${records.length.toLocaleString()} records in the database${
                  lastUpdated
                    ? `, synced at ${lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                    : ""
                }`}
          </p>
        }
        actions={
          <>
            <Button onClick={() => void loadRecords()} disabled={refreshing}>
              <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing" : "Refresh"}
            </Button>
            <Link href="/test" className={buttonClass({ variant: "primary" })}>
              <ScanLine size={16} />
              New test
            </Link>
          </>
        }
      />

      {error && (
        <Alert
          tone="danger"
          title="Records could not be loaded"
          action={
            <Button size="sm" onClick={() => void loadRecords()} disabled={refreshing}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      <section className="overflow-hidden rounded-md border border-line bg-white shadow-card">
        {/* Search & filters */}
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle"
            />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search records"
              value={search}
              onChange={(event) => update(setSearch)(event.target.value)}
              placeholder="Search record number, case, method, profile or operator"
              className="h-10 w-full rounded-[5px] border border-line-strong bg-white pl-10 pr-10 text-sm text-ink outline-none transition placeholder:text-subtle hover:border-navy-300 focus:border-primary focus:ring-3 focus:ring-primary/15"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-[3px] border border-line bg-surface-2 px-1.5 font-mono text-xs text-muted sm:block">
              /
            </kbd>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-10 items-center gap-1.5 rounded-[5px] border border-line-strong bg-white pl-3 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
              <CalendarDays size={16} className="shrink-0 text-subtle" />
              <label className="sr-only" htmlFor="date-from">From date</label>
              <input
                id="date-from"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => update(setDateFrom)(event.target.value)}
                className="h-full w-[124px] bg-transparent text-[13px] text-ink outline-none"
              />
              <span className="text-[13px] text-subtle">to</span>
              <label className="sr-only" htmlFor="date-to">To date</label>
              <input
                id="date-to"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => update(setDateTo)(event.target.value)}
                className="h-full w-[124px] bg-transparent pr-2 text-[13px] text-ink outline-none"
              />
            </div>

            <label className="sr-only" htmlFor="integrity-filter">Integrity</label>
            <select
              id="integrity-filter"
              value={integrityFilter}
              onChange={(event) => update(setIntegrityFilter)(event.target.value as IntegrityFilter)}
              className="h-10 rounded-[5px] border border-line-strong bg-white px-3 text-[13px] font-medium text-ink outline-none hover:border-navy-300 focus:border-primary focus:ring-3 focus:ring-primary/15"
            >
              <option value="all">Any integrity state</option>
              <option value="signed">Signed records</option>
              <option value="unsigned">Unsigned or legacy</option>
            </select>
          </div>
        </div>

        {/* Result filter + summary */}
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="overflow-x-auto scrollbar-thin">
            <div role="radiogroup" aria-label="Filter by result" className="flex min-w-max gap-1">
              {tabs.map((tab) => {
                const active = resultFilter === tab.value;

                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => update(setResultFilter)(tab.value)}
                    className={cx(
                      "inline-flex h-8 items-center gap-2 rounded-[4px] px-3 text-[13px] font-semibold transition-colors",
                      active ? "bg-navy-900 text-white" : "text-ink-2 hover:bg-surface-3"
                    )}
                  >
                    {tab.value !== "all" && (
                      <span className="h-2 w-2 rounded-full" style={{ background: RESULT_COLOR[tab.value] }} />
                    )}
                    {tab.label}
                    <span className={cx("tabular", active ? "text-navy-200" : "text-muted")}>
                      {loading ? "–" : tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[13px] text-muted">
            <span>
              {loading ? (
                "Loading records"
              ) : (
                <>
                  Showing <span className="font-semibold tabular text-ink">{filteredRecords.length}</span> of{" "}
                  <span className="tabular">{records.length}</span>
                </>
              )}
            </span>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X size={14} />
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="divide-y divide-line-soft">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-6 px-5 py-4">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="hidden h-4 w-36 md:block" />
                <Skeleton className="hidden h-6 w-24 md:block" />
                <Skeleton className="hidden h-4 w-20 lg:block" />
                <Skeleton className="ml-auto h-4 w-28" />
              </div>
            ))}
          </div>
        ) : error && records.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Records are unavailable"
            description="The records database could not be reached. Check the connection and refresh."
          />
        ) : filteredRecords.length === 0 ? (
          records.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No test records yet"
              description="Completed tests appear here once their digital record is saved."
              action={
                <Link href="/test" className={buttonClass({ variant: "primary", size: "sm" })}>
                  Start new test
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title="No records match these filters"
              description="Change the search term, date range or result filter."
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
              <table className="w-full min-w-[1000px] text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-muted">
                    <Th className="pl-6">Record</Th>
                    <Th>Method</Th>
                    <Th>Result</Th>
                    <Th>Confidence</Th>
                    <Th>
                      <button
                        type="button"
                        onClick={() => setSortAsc((value) => !value)}
                        className="inline-flex items-center gap-1 transition-colors hover:text-ink"
                        aria-label={`Sort by test date, ${sortAsc ? "newest first" : "oldest first"}`}
                      >
                        Tested
                        {sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                      </button>
                    </Th>
                    <Th>Operator</Th>
                    <Th>Integrity</Th>
                    <Th className="pr-5">
                      <span className="sr-only">Open</span>
                    </Th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-line-soft">
                  {pageRecords.map((record) => {
                    const date = recordDate(record);
                    const href = `/verify?record=${encodeURIComponent(record.record_id)}`;
                    const location = formatLocation(record.latitude, record.longitude, 3);

                    return (
                      <tr
                        key={record.id}
                        onClick={() => router.push(href)}
                        className="group cursor-pointer transition-colors hover:bg-surface-2"
                      >
                        <td className="relative py-3.5 pl-6 pr-4">
                          <span
                            aria-hidden="true"
                            className={cx("absolute inset-y-0 left-0 w-[3px]", RESULT_RAIL[resultKind(record.result)])}
                          />
                          <span className="flex items-center gap-1.5">
                            <Link
                              href={href}
                              onClick={(event) => event.stopPropagation()}
                              className="whitespace-nowrap font-mono text-[13.5px] font-medium text-ink hover:text-primary hover:underline"
                            >
                              {record.record_id}
                            </Link>
                            <CopyId value={record.record_id} />
                          </span>
                          <span className="mt-0.5 block max-w-[220px] truncate text-[13px] text-muted">
                            {record.case_id || "No case reference"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="block max-w-[210px] truncate text-[13px] font-medium text-ink">
                            {record.reagent || record.test_kit || "—"}
                          </span>
                          <span className="mt-0.5 block font-mono text-xs text-muted">
                            {record.profile_id ? `${record.profile_id} v${record.profile_version || "—"}` : "No profile"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <ResultBadge result={record.result} />
                        </td>
                        <td className="px-4 py-3.5">
                          <Confidence value={record.confidence} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="block text-[13px] text-ink">
                            {formatDate(date)}, <span className="tabular">{formatTime(date)}</span>
                          </span>
                          <span className="mt-0.5 block font-mono text-xs text-muted">
                            {location ?? "No location"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[13px] text-ink-2">
                          {record.operator_id || "—"}
                        </td>
                        <td className="px-4 py-3.5">
                          <IntegrityBadge record={record} />
                        </td>
                        <td className="py-3.5 pr-5 text-right">
                          <ChevronRight
                            size={18}
                            className="inline text-subtle transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line-soft md:hidden">
              {pageRecords.map((record) => {
                const date = recordDate(record);
                const location = formatLocation(record.latitude, record.longitude, 3);

                return (
                  <li key={record.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={cx("absolute inset-y-0 left-0 w-[3px]", RESULT_RAIL[resultKind(record.result)])}
                    />
                    <Link
                      href={`/verify?record=${encodeURIComponent(record.record_id)}`}
                      className="block px-4 py-4 transition-colors active:bg-surface-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[13.5px] font-medium text-ink">
                            {record.record_id}
                          </p>
                          <p className="mt-0.5 truncate text-[13px] text-muted">
                            {record.case_id || "No case reference"}
                          </p>
                        </div>
                        <ResultBadge result={record.result} />
                      </div>

                      <p className="mt-2 truncate text-[13px] text-ink-2">
                        {record.reagent || record.test_kit || "—"}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span>
                          {formatDate(date)}, {formatTime(date)}
                          {location && <span className="font-mono">  {location}</span>}
                        </span>
                        <IntegrityBadge record={record} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Pagination */}
            <div className="flex flex-col gap-3 border-t border-line bg-surface-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-3 text-[13px] text-muted">
                <span>
                  Rows{" "}
                  <span className="font-semibold tabular text-ink">
                    {pageStart + 1}–{Math.min(pageStart + pageSize, filteredRecords.length)}
                  </span>{" "}
                  of <span className="tabular">{filteredRecords.length}</span>
                </span>

                <label className="sr-only" htmlFor="page-size">Rows per page</label>
                <select
                  id="page-size"
                  value={pageSize}
                  onChange={(event) => update(setPageSize)(Number(event.target.value))}
                  className="h-8 rounded-[4px] border border-line-strong bg-white px-2 text-[13px] text-ink-2 outline-none focus:border-primary"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size} per page
                    </option>
                  ))}
                </select>
              </div>

              <nav aria-label="Pagination" className="flex items-center gap-1">
                <Button
                  size="sm"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  className="w-8 px-0"
                >
                  <ChevronLeft size={16} />
                </Button>

                {pageNumbers(currentPage, pageCount).map((value, index) =>
                  value === null ? (
                    <span key={`gap-${index}`} className="w-7 text-center text-[13px] text-subtle">
                      …
                    </span>
                  ) : (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPage(value)}
                      aria-current={value === currentPage ? "page" : undefined}
                      className={cx(
                        "h-8 min-w-8 rounded-[4px] px-2 text-[13px] font-semibold tabular transition-colors",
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
                  <ChevronRight size={16} />
                </Button>
              </nav>
            </div>
          </>
        )}
      </section>

      <Notice title="Important.">
        A stored record or a successful integrity check does not establish the
        accuracy of the underlying presumptive result. Confirmatory laboratory
        testing remains necessary where applicable.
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

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th scope="col" className={cx("whitespace-nowrap px-4 py-3 font-semibold", className)}>
      {children}
    </th>
  );
}

function Confidence({ value }: { value: number | null }) {
  if (value == null) {
    return <span className="text-[13px] text-subtle">—</span>;
  }

  return (
    <span className="flex items-center gap-2.5">
      <Meter value={value} className="hidden w-12 xl:block" />
      <span className="text-[13px] font-semibold tabular text-ink-2">{value.toFixed(1)}%</span>
    </span>
  );
}

function CopyId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      aria-label={`Copy record number ${value}`}
      onClick={async (event) => {
        event.stopPropagation();
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        } catch {
          // Clipboard unavailable; ignore.
        }
      }}
      className="flex h-6 w-6 items-center justify-center rounded text-subtle opacity-0 transition-opacity hover:bg-surface-3 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
    >
      {copied ? <Check size={13} className="text-success" /> : <Copy size={13} />}
    </button>
  );
}
