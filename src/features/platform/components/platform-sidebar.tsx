import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Building2,
  Users,
  Tags,
  Repeat,
  Boxes,
  Power,
  ShieldAlert,
  History,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Gauge,
  HeartPulse,
  UserCog,
  MonitorSmartphone,
  VenetianMask,
  Gift,
  Bell,
  ShieldCheck,
  Cog,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PlatformService } from "@/features/platform/api/platform-api";

interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  end?: boolean;
  badgeKey?: "notifications" | "trials" | "jobs";
}

interface NavGroup {
  id: string;
  labelKey: string;
  items: NavItem[];
}

export const PLATFORM_NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    labelKey: "nav.group.overview",
    items: [{ to: "/platform", labelKey: "nav.dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    id: "tenants",
    labelKey: "nav.group.tenants",
    items: [
      { to: "/platform/companies", labelKey: "nav.companies", icon: Building2 },
      { to: "/platform/users", labelKey: "nav.users", icon: Users },
    ],
  },
  {
    id: "commercial",
    labelKey: "nav.group.commercial",
    items: [
      { to: "/platform/plans", labelKey: "nav.plans", icon: Tags },
      { to: "/platform/subscriptions", labelKey: "nav.subscriptions", icon: Repeat },
      { to: "/platform/trials", labelKey: "nav.trials", icon: Gift, badgeKey: "trials" },
      { to: "/platform/invoices", labelKey: "nav.invoices", icon: FileText },
      { to: "/platform/usage", labelKey: "nav.usage", icon: Gauge },
    ],
  },
  {
    id: "configuration",
    labelKey: "nav.group.configuration",
    items: [
      { to: "/platform/modules", labelKey: "nav.modules", icon: Boxes },
      { to: "/platform/company-modules", labelKey: "nav.companyModules", icon: Power },
      { to: "/platform/overrides", labelKey: "nav.overrides", icon: ShieldAlert },
    ],
  },
  {
    id: "team",
    labelKey: "nav.group.team",
    items: [
      { to: "/platform/staff", labelKey: "nav.staff", icon: UserCog },
      { to: "/platform/roles", labelKey: "nav.roles", icon: ShieldCheck },
      { to: "/platform/sessions", labelKey: "nav.sessions", icon: MonitorSmartphone },
    ],
  },
  {
    id: "operations",
    labelKey: "nav.group.operations",
    items: [
      { to: "/platform/onboarding", labelKey: "nav.onboarding", icon: ClipboardCheck },
      { to: "/platform/health", labelKey: "nav.health", icon: HeartPulse },
      { to: "/platform/jobs", labelKey: "nav.jobs", icon: Cog, badgeKey: "jobs" },
      { to: "/platform/notifications", labelKey: "nav.notifications", icon: Bell, badgeKey: "notifications" },
    ],
  },
  {
    id: "governance",
    labelKey: "nav.group.governance",
    items: [
      { to: "/platform/audit", labelKey: "nav.audit", icon: History },
      { to: "/platform/impersonation", labelKey: "nav.impersonation", icon: VenetianMask },
    ],
  },
];

export function isPlatformNavActive(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to;
  if (to === "/platform") return pathname === to || pathname.startsWith("/platform/");
  return pathname === to || pathname.startsWith(`${to}/`);
}

/** The group that owns the current route, so its section stays expanded. */
function activeGroupId(pathname: string): string | null {
  for (const group of PLATFORM_NAV_GROUPS) {
    if (group.items.some((item) => isPlatformNavActive(pathname, item.to, item.end))) {
      return group.id;
    }
  }
  return null;
}

const OPEN_GROUPS_KEY = "pf.nav.openGroups";

function readOpenGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(OPEN_GROUPS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

/** Shell-level search, so the sidebar can filter itself from the top bar input. */
export const PlatformShellContext = createContext<{
  query: string;
  setQuery: (q: string) => void;
}>({
  query: "",
  setQuery: () => {},
});

type BadgeCounts = { notifications: number; trials: number; jobs: number };

export function PlatformSidebarNav({ collapsed = false }: { collapsed?: boolean }) {
  const { t } = useTranslation("platform");
  const { pathname } = useLocation();
  const { query } = useContext(PlatformShellContext);
  const [open, setOpen] = useState<Record<string, boolean>>(() => readOpenGroups());
  const [counts, setCounts] = useState<BadgeCounts>({ notifications: 0, trials: 0, jobs: 0 });

  const current = activeGroupId(pathname);

  useEffect(() => {
    let alive = true;
    (async () => {
      const next: BadgeCounts = { notifications: 0, trials: 0, jobs: 0 };
      try {
        const n = await PlatformService.listNotifications({ page: 1, limit: 1 });
        next.notifications = n?.unread ?? 0;
      } catch { /* count stays 0 */ }
      try {
        const trials = await (PlatformService as any).listTrials?.({ status: "ACTIVE" });
        if (Array.isArray(trials)) next.trials = trials.length;
      } catch { /* count stays 0 */ }
      try {
        const jobs = await (PlatformService as any).listJobs?.();
        const runs = Array.isArray(jobs) ? jobs : jobs?.items ?? [];
        next.jobs = (runs as any[]).filter((j) => String(j?.status ?? "").toUpperCase() === "FAILED").length;
      } catch { /* count stays 0 */ }
      if (alive) setCounts(next);
    })();
    return () => { alive = false; };
  }, [pathname]);

  const isOpen = (id: string) => (query.trim() ? true : open[id] ?? (id === "overview" || id === current));

  const toggle = (id: string) => {
    const next = { ...open, [id]: !isOpen(id) };
    setOpen(next);
    try { localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const q = query.trim().toLowerCase();

  const groups = useMemo(
    () =>
      PLATFORM_NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((i) => !q || t(i.labelKey).toLowerCase().includes(q)),
      })).filter((g) => g.items.length > 0),
    [q, t],
  );

  return (
    <nav className="flex flex-col gap-1 px-2 py-2" aria-label={t("title", "Platform Administration")}>
      {groups.map((group) => {
        const expanded = isOpen(group.id);
        return (
          <div key={group.id} className="pb-1">
            {!collapsed && (
              <button
                type="button"
                onClick={() => toggle(group.id)}
                aria-expanded={expanded}
                className="pf-nav-group__label"
              >
                <span>{t(group.labelKey)}</span>
                <ChevronDown
                  className={cn("h-3.5 w-3.5 shrink-0 transition-transform", expanded ? "" : "-rotate-90")}
                  aria-hidden="true"
                />
              </button>
            )}
            {(expanded || collapsed) && (
              <div className="mt-1 flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = isPlatformNavActive(pathname, item.to, item.end);
                  const Icon = item.icon;
                  const count = item.badgeKey ? counts[item.badgeKey] : 0;
                  const label = t(item.labelKey);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      data-active={active ? "true" : "false"}
                      title={collapsed ? label : undefined}
                      className={cn("pf-nav-item", collapsed && "justify-center px-0")}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
                      {!collapsed && <span className="truncate">{label}</span>}
                      {!collapsed && count > 0 && <span className="pf-nav-badge">{count}</span>}
                      {collapsed && count > 0 && (
                        <span className="absolute end-1 top-1 h-1.5 w-1.5 rounded-full bg-[hsl(var(--pf-accent))]" aria-hidden="true" />
                      )}
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export default PlatformSidebarNav;
