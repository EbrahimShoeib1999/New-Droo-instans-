import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { roleLabel } from "@/features/platform/design/labels";
import { ErrorBanner, KpiStrip, PageHeader, RefreshButton } from "@/features/platform/design/page-parts";
import { Input } from "@heroui/react";
import { Search } from "lucide-react";
import { PlatformService, type RoleInfo } from "@/features/platform/api/platform-api";

export default function PlatformRolesPage() {
  const { t } = useTranslation("platform");
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setRoles(await PlatformService.listRoles());
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) => roleLabel(r.role).toLowerCase().includes(q) || r.permissions.some((p) => p.toLowerCase().includes(q)),
    );
  }, [roles, query]);

  const kpis = useMemo(() => {
    const permissions = roles.reduce((a, r) => a + r.permissions.length, 0);
    const widest = roles.reduce<RoleInfo | null>((best, r) => (!best || r.permissions.length > best.permissions.length ? r : best), null);
    return [
      { key: "roles", label: t("roles.kpiRoles"), value: roles.length, basis: t("roles.kpiRolesBasis") },
      { key: "permissions", label: t("roles.kpiPermissions"), value: permissions, basis: t("roles.kpiPermissionsBasis") },
      { key: "widest", label: t("roles.kpiWidest"), value: widest ? roleLabel(widest.role) : "—", basis: t("roles.kpiWidestBasis") },
      { key: "avg", label: t("roles.kpiAverage"), value: roles.length ? Math.round(permissions / roles.length) : 0, basis: t("roles.kpiAverageBasis") },
    ];
  }, [roles, t]);

  return (
    <div className="pf-page">
      <PageHeader title={t("roles.title")} sub={t("roles.description")}>
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "hsl(var(--pf-ink-3))" }} />
          <Input
            aria-label={t("actions.search")}
            placeholder={t("actions.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pf-search ps-9"
          />
        </div>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && roles.length === 0} />

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      {!loading && filtered.length === 0 ? (
        <section className="pf-card p-8">
          <div className="pf-empty">
            <span className="pf-empty__title">{t("roles.emptyTitle")}</span>
            <span className="pf-empty__body">{t("roles.emptyBody")}</span>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => (
            <section key={r.role} className="pf-card p-4">
              <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: "hsl(var(--pf-line))" }}>
                <span style={{ fontWeight: "var(--pf-w-strong)" }}>{roleLabel(r.role)}</span>
                <span className="text-xs tabular-nums" style={{ color: "hsl(var(--pf-ink-3))" }}>
                  {r.permissions.length} {t("roles.permissionCount")}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.permissions.length === 0 ? (
                  <span className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>{t("roles.noPermissions")}</span>
                ) : (
                  r.permissions.map((p) => (
                    <span
                      key={p}
                      className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                      style={{ background: "hsl(var(--pf-canvas))", color: "hsl(var(--pf-ink-2))" }}
                      title={p}
                    >
                      {p}
                    </span>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
