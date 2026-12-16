import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/lib/utils";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { PageHeader, ErrorBanner, RefreshButton } from "@/features/platform/design/page-parts";
import { PlatformService, type PlatformHealth } from "@/features/platform/api/platform-api";

export default function PlatformHealthPage() {
  const { t } = useTranslation("platform");
  const [health, setHealth] = useState<PlatformHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setLoading(true); setError(null);
    try { setHealth(await PlatformService.getHealth()); }
    catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  return (
    <div className="pf-page">
      <PageHeader title={t("health.title")} sub={t("health.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}


      {loading ? (
        <p className="text-sm text-default-500">{t("actions.loading")}</p>
      ) : health ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="pf-card shadow-none">
              <CardHeader className="pb-2"><span className="text-xs uppercase tracking-widest text-default-400">{t("health.database")}</span></CardHeader>
              <CardContent className="space-y-1">
                <Badge variant={health.db === "healthy" ? "default" : "destructive"}>{health.db === "healthy" ? t("health.healthy") : t("health.critical")}</Badge>
                <p className="pf-page__sub">{t("health.dbCheck")}</p>
                <p className="text-[11px] text-default-400">{t("health.generatedAt")}: {health.generatedAt ? formatDateTime(health.generatedAt) : "—"}</p>
              </CardContent>
            </Card>
            <Card className="pf-card shadow-none">
              <CardHeader className="pb-2"><span className="text-xs uppercase tracking-widest text-default-400">{t("health.auth")}</span></CardHeader>
              <CardContent className="space-y-1">
                <Badge variant={health.authConfigured ? "default" : "secondary"}>{health.authConfigured ? t("health.healthy") : t("health.notConfigured")}</Badge>
                <p className="pf-page__sub">{t("health.authCheck")}</p>
                <p className="text-[11px] text-default-400">{t("health.generatedAt")}: {health.generatedAt ? formatDateTime(health.generatedAt) : "—"}</p>
              </CardContent>
            </Card>
          </div>
           <Card className="pf-card shadow-none">
            <CardHeader className="pb-2"><span className="text-xs uppercase tracking-widest text-default-400">{t("health.counts")}</span></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {health.counts ? Object.entries(health.counts).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-default-200/60 p-3">
                  <p className="text-[10px] uppercase tracking-widest text-default-400">{t(`health.count.${k}`)}</p>
                  <p className="text-xl font-black tabular-nums">{v}</p>
                </div>
              )) : (
                <p className="text-default-500">{t("actions.noData")}</p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
