"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScanLine,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";

import { LogoMark } from "@/app/components/Logo";
import { cx } from "@/app/components/ui";
import { OPERATOR } from "@/lib/config";
import { useServiceStatus } from "@/lib/service-status";

/* ==========================================================
   Navigation & route metadata
   ========================================================== */

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Operations",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/test", label: "New test", icon: ScanLine },
    ],
  },
  {
    label: "Records",
    items: [
      { href: "/test-records", label: "Test records", icon: ClipboardList },
      { href: "/verify", label: "Verify record", icon: ShieldCheck },
    ],
  },
];

type Crumb = { label: string; href?: string };

function routeCrumbs(pathname: string): Crumb[] {
  const newTest = { label: "New test", href: "/test" };

  switch (pathname) {
    case "/":
      return [{ label: "Operations" }, { label: "Dashboard" }];
    case "/test":
      return [{ label: "Operations" }, { label: "New test" }];
    case "/test/capture":
      return [{ label: "Operations" }, newTest, { label: "Capture" }];
    case "/test/analysis":
      return [{ label: "Operations" }, newTest, { label: "Analysis" }];
    case "/test/record":
      return [{ label: "Operations" }, newTest, { label: "Digital record" }];
    case "/test-records":
      return [{ label: "Records" }, { label: "Test records" }];
    case "/verify":
      return [{ label: "Records" }, { label: "Verify record" }];
    default:
      return [{ label: "NarcoLens", href: "/" }, { label: "Page not found" }];
  }
}

function isActive(pathname: string, href: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

/* ==========================================================
   Small external stores (hydration-safe)
   ========================================================== */

const COLLAPSE_KEY = "narcolens_sidebar_collapsed";
const collapseListeners = new Set<() => void>();

function subscribeCollapse(listener: () => void) {
  collapseListeners.add(listener);
  return () => collapseListeners.delete(listener);
}

function writeCollapsed(value: boolean) {
  localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  collapseListeners.forEach((listener) => listener());
}

const noopSubscribe = () => () => {};

/* Minute-resolution clock */
function subscribeClock(listener: () => void) {
  const timer = window.setInterval(listener, 15_000);
  return () => window.clearInterval(timer);
}

/* ==========================================================
   Shell
   ========================================================== */

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const collapsed = useSyncExternalStore(
    subscribeCollapse,
    () => localStorage.getItem(COLLAPSE_KEY) === "1",
    () => false
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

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
        className="sidebar-shell print-hidden sticky top-0 z-40 hidden h-screen shrink-0 lg:block"
        style={{ width: collapsed ? 76 : 264 }}
      >
        <Sidebar
          pathname={pathname}
          collapsed={collapsed}
          onToggleCollapsed={() => writeCollapsed(!collapsed)}
        />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 animate-fade-in bg-navy-950/55"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-y-0 left-0 w-[284px] max-w-[86vw] animate-drawer-in shadow-overlay"
          >
            <Sidebar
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
            className="mx-auto w-full max-w-[1480px] animate-page-in px-4 pb-14 pt-7 sm:px-6 lg:px-10 lg:pt-9"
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

function Sidebar({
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
  return (
    <div className="flex h-full flex-col bg-navy-900 text-navy-200">
      {/* Brand */}
      <div
        className={cx(
          "flex h-[72px] shrink-0 items-center",
          collapsed ? "justify-center" : "gap-3 pl-5 pr-4"
        )}
      >
        <Link
          href="/"
          onClick={onNavigate}
          aria-label="NarcoLens dashboard"
          className="flex min-w-0 items-center gap-3 rounded-md"
        >
          <LogoMark size={34} />

          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block text-[17px] font-bold tracking-[-0.01em] text-white">
                NarcoLens
              </span>
              <span className="block truncate text-xs text-navy-300">
                Field evidence system
              </span>
            </span>
          )}
        </Link>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-md text-navy-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="mx-5 h-px bg-white/[0.08]" />

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className={cx(
          "flex-1 py-5 pl-3",
          collapsed ? "overflow-visible" : "overflow-y-auto overflow-x-hidden scrollbar-thin"
        )}
      >
        {NAV_GROUPS.map((group, groupIndex) => (
          <div key={group.label} className={cx(groupIndex > 0 && "mt-6")}>
            {collapsed ? (
              groupIndex > 0 && <div className="mb-3 ml-2 mr-5 h-px bg-white/[0.08]" />
            ) : (
              <p className="mb-1.5 px-3 text-xs font-medium text-navy-300/80">
                {group.label}
              </p>
            )}

            <ul className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={isActive(pathname, item.href)}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Operator */}
      <div className="shrink-0 border-t border-white/[0.08] px-3 py-3">
        <div
          className={cx(
            "flex items-center rounded-md",
            collapsed ? "justify-center py-1" : "gap-3 px-2 py-1.5"
          )}
          title={collapsed ? `Operator ${OPERATOR.id}, ${OPERATOR.unit}` : undefined}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] bg-navy-700 text-[13px] font-bold text-white">
            {OPERATOR.initials}
          </span>

          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold text-white">
                Operator {OPERATOR.id}
              </span>
              <span className="mt-0.5 block truncate text-xs text-navy-300">
                {OPERATOR.unit}
              </span>
            </span>
          )}
        </div>

        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className={cx(
              "mt-2 flex h-9 w-full items-center rounded-md text-[13px] font-medium text-navy-300 transition-colors hover:bg-white/5 hover:text-white",
              collapsed ? "justify-center" : "gap-3 px-2.5"
            )}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            {!collapsed && "Collapse sidebar"}
          </button>
        )}
      </div>
    </div>
  );
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <li className="relative">
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cx(
          "group relative flex h-11 items-center text-sm font-medium transition-colors duration-150",
          collapsed ? "justify-center pr-3" : "gap-3 pl-3",
          active ? "text-navy-900" : "rounded-l-md text-navy-200 hover:bg-white/[0.05] hover:text-white"
        )}
      >
        {/* Case-file tab: joins the active item to the page canvas */}
        <span
          aria-hidden="true"
          className={cx(
            "nav-tab pointer-events-none absolute inset-y-0 left-0 right-0 rounded-l-md bg-canvas",
            active ? "translate-x-0 opacity-100" : "translate-x-3 opacity-0"
          )}
        />
        {active && (
          <span
            aria-hidden="true"
            className="absolute inset-y-2.5 left-0 w-[3px] rounded-r bg-primary"
          />
        )}

        <Icon
          size={20}
          strokeWidth={active ? 2.1 : 1.8}
          className={cx(
            "relative shrink-0",
            active ? "text-primary" : "text-navy-300 group-hover:text-white"
          )}
        />

        {!collapsed && (
          <span className={cx("relative truncate", active && "font-semibold")}>
            {item.label}
          </span>
        )}

        {collapsed && (
          <span className="pointer-events-none absolute left-full z-20 ml-2 whitespace-nowrap rounded-[5px] bg-navy-950 px-2.5 py-1.5 text-[13px] font-medium text-white opacity-0 shadow-raised transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            {item.label}
          </span>
        )}
      </Link>
    </li>
  );
}

/* ==========================================================
   Top bar
   ========================================================== */

function TopBar({
  pathname,
  onOpenMenu,
}: {
  pathname: string;
  onOpenMenu: () => void;
}) {
  const crumbs = routeCrumbs(pathname);
  const current = crumbs[crumbs.length - 1];

  /* Field test in progress (stored by the New Test workflow) */
  const savedTest = useSyncExternalStore(
    noopSubscribe,
    () => sessionStorage.getItem("narcolens_test_metadata"),
    () => null
  );

  const activeCase = useMemo<string | null>(() => {
    try {
      return savedTest ? JSON.parse(savedTest)?.caseId ?? null : null;
    } catch {
      return null;
    }
  }, [savedTest]);

  const inWorkflow = pathname === "/test" || pathname.startsWith("/test/");

  return (
    <header className="print-hidden sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white px-4 sm:px-6 lg:px-10">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation"
        className="-ml-1.5 flex h-10 w-10 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface-3 lg:hidden"
      >
        <Menu size={20} />
      </button>

      <Link href="/" aria-label="NarcoLens dashboard" className="lg:hidden">
        <LogoMark size={28} />
      </Link>

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5">
          {crumbs.slice(0, -1).map((crumb) => (
            <li key={crumb.label} className="hidden items-center gap-1.5 text-[13px] text-muted sm:flex">
              {crumb.href ? (
                <Link href={crumb.href} className="transition-colors hover:text-ink">
                  {crumb.label}
                </Link>
              ) : (
                <span>{crumb.label}</span>
              )}
              <ChevronRight size={14} className="text-subtle" />
            </li>
          ))}
          <li aria-current="page" className="truncate text-[15px] font-semibold text-ink">
            {current.label}
          </li>
        </ol>
      </nav>

      <div className="flex shrink-0 items-center gap-3 sm:gap-5">
        {activeCase && !inWorkflow && (
          <Link
            href="/test/capture"
            className="hidden h-9 items-center gap-2 rounded-[5px] border border-primary-line bg-primary-soft px-3 text-[13px] font-semibold text-primary transition-colors hover:border-primary md:inline-flex"
          >
            <ScanLine size={15} />
            Resume test
            <span className="max-w-[140px] truncate font-mono text-xs font-medium">
              {activeCase}
            </span>
          </Link>
        )}

        <Clock />
        <ServiceIndicator />

        <span className="hidden h-8 w-px bg-line md:block" />

        <div className="hidden items-center gap-3 md:flex">
          <span className="text-right leading-tight">
            <span className="block text-[13px] font-semibold text-ink">{OPERATOR.id}</span>
            <span className="block text-xs text-muted">{OPERATOR.unit}</span>
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-[5px] bg-navy-900 text-[13px] font-bold text-white">
            {OPERATOR.initials}
          </span>
        </div>
      </div>
    </header>
  );
}

function Clock() {
  const tick = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 15_000),
    () => null
  );

  if (tick === null) return null;

  const now = new Date(tick * 15_000);

  return (
    <span className="hidden text-right leading-tight xl:block">
      <span className="block text-[13px] font-semibold tabular text-ink">
        {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </span>
      <span className="block text-xs text-muted">
        {now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}
      </span>
    </span>
  );
}

function ServiceIndicator() {
  const { state, latencyMs } = useServiceStatus();

  const label =
    state === "online"
      ? latencyMs !== null
        ? `Online, ${latencyMs} ms`
        : "Online"
      : state === "offline"
        ? "Unreachable"
        : "Checking";

  return (
    <span
      className="inline-flex items-center gap-2.5"
      title={`Analysis service: ${label}`}
      role="status"
    >
      <span
        className={cx(
          "h-2.5 w-2.5 shrink-0 rounded-full ring-4 transition-colors duration-300",
          state === "online" && "bg-success-mark ring-success-soft",
          state === "offline" && "bg-danger-mark ring-danger-soft",
          state === "checking" && "bg-subtle ring-surface-3"
        )}
      />
      <span className="hidden leading-tight sm:block">
        <span className="block text-xs text-muted">Analysis service</span>
        <span className="block text-[13px] font-semibold tabular text-ink">{label}</span>
      </span>
    </span>
  );
}
