import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLayoutStore } from "@/stores/layout.store";
import { PlatformSidebarNav, PlatformShellContext, PLATFORM_NAV_GROUPS, isPlatformNavActive } from "./platform-sidebar";
import "@/features/platform/design/platform-tokens.css";

/** Current page label, derived from the same nav table the sidebar renders. */
function useCurrentLabel() {
  const { t } = useTranslation("platform");
  const { pathname } = useLocation();
  for (const group of PLATFORM_NAV_GROUPS) {
    for (const item of group.items) {
      if (isPlatformNavActive(pathname, item.to, item.end)) {
        return { group: t(group.labelKey), item: t(item.labelKey) };
      }
    }
  }
  return { group: t("nav.group.overview"), item: t("title", "Platform Administration") };
}

export function PlatformLayout() {
  const { t, i18n } = useTranslation("platform");
  const { sidebarCollapsed, toggleSidebar } = useLayoutStore();
  const [narrow, setNarrow] = useState(() => (typeof window === "undefined" ? false : window.innerWidth < 1024));
  const current = useCurrentLabel();
  const dir = i18n.language?.startsWith("ar") ? "rtl" : "ltr";

  // Arabic-first: the admin surface drives its own direction and language attributes.
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 1024);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("dir", dir);
    document.documentElement.setAttribute("lang", dir === "rtl" ? "ar" : "en");
  }, [dir]);

  return (
    <PlatformShellContext.Provider value={{ query: "", setQuery: () => {} }}>
      <div className="pf relative min-h-full w-full min-w-0" dir={dir}>
        <aside
          className={cn(
            "pf-sidebar fixed bottom-0 start-0 z-30 flex flex-col",
            (sidebarCollapsed || narrow) && "pf-sidebar--collapsed",
            "top-16 sm:top-20 transition-[width] duration-200",
            sidebarCollapsed || narrow ? "w-20" : "w-72",
          )}
        >
          {!sidebarCollapsed && !narrow && (
            <div className="pf-sidebar__brand">
              <p className="text-sm" style={{ fontWeight: "var(--pf-w-strong)" }}>
                {t("title", "Platform Administration")}
              </p>
              <p className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>
                {t("subtitle", "Cross-tenant control center")}
              </p>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <PlatformSidebarNav collapsed={sidebarCollapsed || narrow} />
          </div>
          <div className="border-t p-2" style={{ borderColor: "hsl(var(--pf-line))" }}>
            <button
              type="button"
              onClick={toggleSidebar}
              className={cn("pf-btn w-full", sidebarCollapsed || narrow ? "justify-center px-0" : "justify-start")}
              aria-label={sidebarCollapsed ? t("nav.expand") : t("nav.collapse")}
            >
              {sidebarCollapsed || narrow ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              {!sidebarCollapsed && !narrow && <span className="text-xs">{t("nav.collapse")}</span>}
            </button>
          </div>
        </aside>

        <div className={cn("min-h-full min-w-0 w-full", sidebarCollapsed || narrow ? "ps-20" : "ps-20 lg:ps-72")}>
          <header className="pf-topbar sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 sm:top-20">
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span style={{ color: "hsl(var(--pf-ink-3))" }}>{current.group}</span>
              <span aria-hidden="true" style={{ color: "hsl(var(--pf-line-strong))" }}>/</span>
              <span style={{ color: "hsl(var(--pf-ink))", fontWeight: "var(--pf-w-strong)" }}>{current.item}</span>
            </div>
            <div className="flex items-center gap-3">

            </div>
          </header>
          <main className="min-w-0 w-full">
            <Outlet />
          </main>
        </div>
      </div>
    </PlatformShellContext.Provider>
  );
}

export default PlatformLayout;
