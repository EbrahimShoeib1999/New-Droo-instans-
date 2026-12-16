import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { PageHeader, KpiStrip, ErrorBanner, RefreshButton } from "@/features/platform/design/page-parts";
import { PlatformService, type CompanyUsage } from "@/features/platform/api/platform-api";

/** Storage reads as one phrase: "0 من 10.00 جيجابايت", never "0 B / 10.00 GB 0". */
function fmtSize(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} جيجابايت`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} ميجابايت`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} كيلوبايت`;
  return n === 0 ? "0" : `${n} بايت`;
}

function fmtQuota(used: number, quota?: number | null): string {
  if (!quota) return fmtSize(used);
  return `${fmtSize(used)} من ${fmtSize(quota)}`;
}

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function PlatformUsagePage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<CompanyUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setLoading(true); setError(null);
    try { setItems(await PlatformService.listCompanyUsage({})); }
    catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  return (
    <div className="pf-page">
      <PageHeader title={t("usage.title")} sub={t("usage.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <KpiStrip
        loading={loading}
        items={[
          { key: "companies", label: t("usage.kpiCompanies"), value: items.length, basis: t("usage.kpiCompaniesBasis") },
          { key: "over", label: t("usage.kpiOver"), value: items.filter((c) => c.overQuota).length, basis: t("usage.kpiOverBasis") },
          { key: "users", label: t("usage.kpiUsers"), value: items.reduce((a, c) => a + (c.users ?? 0), 0), basis: t("usage.kpiUsersBasis") },
          { key: "modules", label: t("usage.kpiModules"), value: items.reduce((a, c) => a + (c.modulesEnabled ?? 0), 0), basis: t("usage.kpiModulesBasis") },
        ]}
      />
      {loading ? (
        <p className="text-sm text-default-500">{t("actions.loading")}</p>
      ) : items.length === 0 ? (
        <section className="pf-card p-8">
          <div className="pf-empty">
            <span className="pf-empty__title">{t("usage.emptyTitle")}</span>
            <span className="pf-empty__body">{t("usage.emptyBody")}</span>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((c) => {
            const users = c.users ?? 0;
            const branches = c.branches ?? 0;
            const storageBytes = c.storageBytes ?? 0;
            const userPct = c.maxUsers ? Math.min(100, Math.round((users / c.maxUsers) * 100)) : 0;
            const branchPct = c.maxBranches ? Math.min(100, Math.round((branches / c.maxBranches) * 100)) : 0;
            const storagePct = c.storageQuotaBytes ? Math.min(100, Math.round((storageBytes / c.storageQuotaBytes) * 100)) : 0;
            return (
              <Card key={c.companyId} className="pf-card shadow-none">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold">{c.companyName}</span>
                    {c.overQuota ? <Badge variant="destructive">{t("usage.overQuota")}</Badge> : c.planName ? <Badge variant="secondary">{c.planName}</Badge> : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between text-default-500"><span>{t("usage.users")}</span><span className="font-semibold tabular-nums">{users}{c.maxUsers ? ` من ${c.maxUsers}` : ""}</span></div>
                    {c.maxUsers ? <Progress value={userPct} /> : null}
                  </div>
                  <div>
                    <div className="flex justify-between text-default-500"><span>{t("usage.branches")}</span><span className="font-semibold tabular-nums">{branches}{c.maxBranches ? ` من ${c.maxBranches}` : ""}</span></div>
                    {c.maxBranches ? <Progress value={branchPct} /> : null}
                  </div>
                  <div>
                    <div className="flex justify-between text-default-500"><span>{t("usage.storage")}</span><span className="font-semibold tabular-nums">{fmtQuota(storageBytes, c.storageQuotaBytes)}</span></div>
                    {c.storageQuotaBytes ? <Progress value={storagePct} /> : null}
                  </div>
                  <div className="flex justify-between text-default-500"><span>{t("usage.modules")}</span><span className="font-semibold tabular-nums">{c.modulesEnabled}</span></div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
