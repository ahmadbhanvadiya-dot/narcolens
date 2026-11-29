"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  Menu,
  ScanLine,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";

import { LogoMark } from "@/app/components/Logo";
import { cx } from "@/app/components/ui";
import { API_URL, OPERATOR } from "@/lib/config";

/* ==========================================================
   Navigation & route metadata
   ========================================================== */

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/test", label: "New Test", icon: ScanLine },
  { href: "/test-records", label: "Test Records", icon: ClipboardList },
  { href: "/verify", label: "Verify Record", icon: ShieldCheck },
];

const NAV_ITEM_HEIGHT = 40;
const NAV_ITEM_GAP = 4;

type Crumb = { label: string; href?: string };

function routeCrumbs(pathname: string): Crumb[] {
  const newTest = { label: "New Test", href: "/test" };

  switch (pathname) {
    case "/":
      return [{ label: "Overview" }, { label: "Dashboard" }];
    case "/test":
      return [{ label: "Field Operations" }, { label: "New Test" }];
    case "/test/capture":
      return [{ label: "Field Operations" }, newTest, { label: "Capture" }];
    case "/test/analysis":
      return [{ label: "Field Operations" }, newTest, { label: "Analysis" }];
    case "/test/record":
      return [{ label: "Field Operations" }, newTest, { label: "Digital Record" }];
    case "/test-records":
      return [{ label: "Records" }, { label: "Test Records" }];
    case "/verify":
      return [{ label: "Records" }, { label: "Verify Record" }];
    default:
      return [{ label: "NarcoLens", href: "/" }, { label: "Not found" }];
  }
}

function isActive(pathname: string, href: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

const COLLAPSE_KEY = "narcolens_sidebar_collapsed";

/* Collapsed preference lives in localStorage (hydration-safe read) */
const collapseListeners = new Set<() => void>();

function subscribeCollapse(listener: () => void) {
  collapseListeners.add(listener);
  return () => collapseListeners.delete(listener);
}

function readCollapsed() {
  return localStorage.getItem(COLLAPSE_KEY) === "1";
}

function writeCollapsed(value: boolean) {
  localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  collapseListeners.forEach((listener) => listener());
}

const noopSubscribe = () => () => {};

/* ==========================================================
   Shell
   ========================================================== */

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapsed, () => false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function toggleCollapsed() {
    writeCollapsed(!collapsed);
  }

  /* Drawer: Escape to close, lock page scroll while open */
  useEffect(() => {
    if (!drawerOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside
        className="sidebar-shell sticky top-0 z-40 hidden h-screen shrink-0 lg:block"
        style={{ width: collapsed ? 72 : 248 }}
      >
        <SidebarContent
          pathname={pathname}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
        />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 animate-fade-in bg-navy-950/50"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-y-0 left-0 w-[272px] max-w-[85vw] animate-drawer-in shadow-overlay"
          >
            <SidebarContent
              pathname={pathname}
              collapsed={false}
              onNavigate={() => setDrawerOpen(false)}
              onClose={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar pathname={pathname} onOpenMenu={() => setDrawerOpen(true)} />

        <main className="min-w-0 flex-1">
          <div
            key={pathname}
            className="mx-auto w-full max-w-[1440px] animate-page-in px-4 pb-12 pt-6 sm:px-6 lg:px-8 lg:pt-8"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ==========================================================
   Sidebar
   ========================================================== */

function SidebarContent({
  pathname,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  onClose,
}: {
  pathname: string;
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const activeIndex = NAV_ITEMS.findIndex((item) =>
    isActive(pathname, item.href)
  );

  return (
    <div className="relative flex h-full flex-col bg-navy-900 text-[#CBD5E1]">
      {/* Brand */}
      <div
        className={cx(
          "flex h-16 shrink-0 items-center border-b border-white/[0.06]",
          collapsed ? "justify-center px-0" : "gap-3 px-5"
        )}
      >
        <Link
          href="/"
          onClick={onNavigate}
          aria-label="NarcoLens dashboard"
          className="flex min-w-0 items-center gap-3 rounded-md"
        >
          <LogoMark size={30} />

          {!collapsed && (
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold tracking-[-0.01em] text-white">
                NarcoLens
              </span>
              <span className="block truncate text-[11px] text-[#7D8CA3]">
                Forensic Field Intelligence
              </span>
            </span>
          )}
        </Link>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-[#7D8CA3] transition hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Collapse toggle (desktop) */}
      {onToggleCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="absolute -right-3 top-5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-muted shadow-raised transition hover:text-ink"
        >
          {collapsed ? <ChevronsRight size={13} /> : <ChevronsLeft size={13} />}
        </button>
      )}

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className={cx(
          "flex-1 px-3 py-5",
          collapsed ? "overflow-visible" : "overflow-y-auto scrollbar-thin"
        )}
      >
        {!collapsed && (
          <p className="mb-2 px-2.5 text-[11px] font-medium text-[#64748B]">
            Workspace
          </p>
        )}

        <ul className="relative flex flex-col" style={{ gap: NAV_ITEM_GAP }}>
          {/* Sliding active indicator */}
          <span
            aria-hidden="true"
            className="nav-indicator pointer-events-none absolute inset-x-0 top-0 rounded-md bg-white/[0.07]"
            style={{
              height: NAV_ITEM_HEIGHT,
              opacity: activeIndex === -1 ? 0 : 1,
              transform: `translateY(${
                Math.max(activeIndex, 0) * (NAV_ITEM_HEIGHT + NAV_ITEM_GAP)
              }px)`,
            }}
          >
            <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r bg-primary" />
          </span>

          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;

            return (
              <li key={item.href} className="relative">
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "group relative flex items-center rounded-md text-[13px] font-medium transition-colors duration-150",
                    collapsed ? "justify-center" : "gap-3 px-3",
                    active
                      ? "text-white"
                      : "text-[#94A3B8] hover:bg-white/[0.04] hover:text-white"
                  )}
                  style={{ height: NAV_ITEM_HEIGHT }}
                >
                  <Icon
                    size={18}
                    strokeWidth={active ? 2.1 : 1.8}
                    className={cx(
                      "shrink-0 transition-[color,transform] duration-150 group-hover:scale-105",
                      active ? "text-[#8FB2FF]" : "text-[#7D8CA3] group-hover:text-white"
                    )}
                  />

                  {!collapsed && <span className="truncate">{item.label}</span>}

                  {/* Tooltip in collapsed mode */}
                  {collapsed && (
                    <span className="pointer-events-none absolute left-full z-20 ml-3 whitespace-nowrap rounded-md bg-navy-950 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-raised transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                      {item.label}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        {!collapsed && (
          <div className="mt-8 rounded-lg border border-white/[0.06] bg-white/[0.03] p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-white">
              <FlaskConical size={14} className="text-[#8FB2FF]" />
              Presumptive testing
            </div>
            <p className="mt-1.5 text-[11px] leading-[17px] text-[#7D8CA3]">
              Results support field documentation and require confirmatory
              laboratory analysis.
            </p>
          </div>
        )}
      </nav>

      {/* Operator profile */}
      <div className="shrink-0 border-t border-white/[0.06] p-3">
        <div
          className={cx(
            "flex items-center rounded-md",
            collapsed ? "justify-center py-1" : "gap-3 px-2 py-1.5"
          )}
          title={collapsed ? `${OPERATOR.id} · ${OPERATOR.unit}` : undefined}
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-700 text-[11px] font-semibold text-white">
            {OPERATOR.initials}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-navy-900 bg-[#12B76A]" />
          </span>

          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-white">
                Operator {OPERATOR.id}
              </span>
              <span className="block truncate text-[11px] text-[#7D8CA3]">
                {OPERATOR.unit}
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==========================================================
   Top bar
   ========================================================== */

type ServiceState = "checking" | "online" | "offline";

type ActiveTest = { caseId: string; profileId: string } | null;

function TopBar({
  pathname,
  onOpenMenu,
}: {
  pathname: string;
  onOpenMenu: () => void;
}) {
  const crumbs = routeCrumbs(pathname);
  const current = crumbs[crumbs.length - 1];

  const [service, setService] = useState<ServiceState>("checking");

  /*
   * Field-test session in progress (stored by the New Test workflow).
   * Re-read on every render, so it follows navigation.
   */
  const savedTest = useSyncExternalStore(
    noopSubscribe,
    () => sessionStorage.getItem("narcolens_test_metadata"),
    () => null
  );

  const activeTest = useMemo<ActiveTest>(() => {
    try {
      const parsed = savedTest ? JSON.parse(savedTest) : null;
      return parsed?.caseId
        ? { caseId: parsed.caseId, profileId: parsed.profileId }
        : null;
    } catch {
      return null;
    }
  }, [savedTest]);

  /* Analysis service health (polled every 60 s) */
  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const response = await fetch(`${API_URL}/health`, {
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        });

        if (!cancelled) setService(response.ok ? "online" : "offline");
      } catch {
        if (!cancelled) setService("offline");
      }
    }

    void check();
    const timer = window.setInterval(check, 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const inWorkflow = pathname === "/test" || pathname.startsWith("/test/");

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation"
        className="-ml-1.5 flex h-9 w-9 items-center justify-center rounded-md text-ink-2 transition hover:bg-surface-2 lg:hidden"
      >
        <Menu size={19} />
      </button>

      <Link href="/" aria-label="NarcoLens dashboard" className="lg:hidden">
        <LogoMark size={26} />
      </Link>

      {/* Breadcrumb + title */}
      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="hidden sm:block">
          <ol className="flex items-center gap-1 text-[11px] text-subtle">
            {crumbs.slice(0, -1).map((crumb) => (
              <li key={crumb.label} className="flex items-center gap-1">
                {crumb.href ? (
                  <Link href={crumb.href} className="transition hover:text-ink">
                    {crumb.label}
                  </Link>
                ) : (
                  <span>{crumb.label}</span>
                )}
                <ChevronRight size={11} />
              </li>
            ))}
          </ol>
        </nav>

        <p className="truncate text-[15px] font-semibold leading-6 text-ink">
          {current.label}
        </p>
      </div>

      {/* Right side */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {activeTest && !inWorkflow && (
          <Link
            href="/test/capture"
            className="hidden items-center gap-2 rounded-md border border-primary-line bg-primary-soft px-2.5 py-1.5 text-xs font-medium text-primary transition hover:border-primary md:inline-flex"
          >
            <ScanLine size={13} />
            Resume test
            <span className="max-w-[140px] truncate font-mono text-[11px] text-primary/80">
              {activeTest.caseId}
            </span>
          </Link>
        )}

        <ServiceStatus state={service} />

        <span className="hidden h-6 w-px bg-line md:block" />

        <div className="hidden items-center gap-2.5 md:flex">
          <span className="text-right leading-tight">
            <span className="block text-xs font-medium text-ink">
              {OPERATOR.id}
            </span>
            <span className="block text-[11px] text-subtle">{OPERATOR.unit}</span>
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white">
            {OPERATOR.initials}
          </span>
        </div>
      </div>
    </header>
  );
}

function ServiceStatus({ state }: { state: ServiceState }) {
  const label =
    state === "online"
      ? "Analysis service online"
      : state === "offline"
        ? "Analysis service offline"
        : "Checking analysis service";

  return (
    <span
      title={label}
      className="inline-flex h-8 items-center gap-2 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-ink-2"
    >
      <span className="relative flex h-2 w-2">
        <span
          className={cx(
            "relative inline-flex h-2 w-2 rounded-full",
            state === "online" && "bg-[#12B76A]",
            state === "offline" && "bg-[#E5484D]",
            state === "checking" && "bg-subtle"
          )}
        />
      </span>
      <span className="hidden sm:inline">
        {state === "online" ? "Service online" : state === "offline" ? "Service offline" : "Checking…"}
      </span>
      <span className="sr-only sm:hidden">{label}</span>
    </span>
  );
}
