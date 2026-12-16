import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { PageHeader, KpiStrip, ErrorBanner, RefreshButton } from "@/features/platform/design/page-parts";
import { statusLabel } from "@/features/platform/design/labels";
import { PlatformService, type CompanyOnboarding } from "@/features/platform/api/platform-api";

const STATE_TONE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  COMPLETED: "default", READY: "default", IN_PROGRESS: "secondary", NOT_STARTED: "outline", BLOCKED: "destructive",
};

export default function PlatformOnboardingPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<CompanyOnboarding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setLoading(true); setError(null);
    try { setItems(await PlatformService.listOnboardings({})); }
    catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  return (
    <div className="pf-page">
      <PageHeader title={t("onboarding.title")} sub={t("onboarding.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <KpiStrip
        loading={loading}
        items={[
          { key: "total", label: t("onboarding.kpiTotal"), value: items.length, basis: t("onboarding.kpiTotalBasis") },
          { key: "done", label: t("onboarding.kpiDone"), value: items.filter((c) => (c.state ?? "") === "COMPLETED").length, basis: t("onboarding.kpiDoneBasis") },
          { key: "progress", label: t("onboarding.kpiProgress"), value: items.filter((c) => (c.state ?? "") === "IN_PROGRESS").length, basis: t("onboarding.kpiProgressBasis") },
          { key: "blocked", label: t("onboarding.kpiBlocked"), value: items.filter((c) => (c.state ?? "") === "BLOCKED").length, basis: t("onboarding.kpiBlockedBasis") },
        ]}
      />
      {loading ? (
        <p className="text-sm text-default-500">{t("actions.loading")}</p>
      ) : items.length === 0 ? (
        <section className="pf-card p-8">
          <div className="pf-empty">
            <span className="pf-empty__title">{t("onboarding.emptyTitle")}</span>
            <span className="pf-empty__body">{t("onboarding.emptyBody")}</span>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((c) => (
            <Card key={c.companyId} className="pf-card shadow-none">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold">{c.companyName}</span>
                  <Badge variant={STATE_TONE[c.state ?? "NOT_STARTED"] ?? "outline"}>{statusLabel(c.state ?? "NOT_STARTED")}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-xs text-default-500">
                  <span>{t("onboarding.completion")}</span>
                  <span className="font-semibold tabular-nums">{c.percent}%</span>
                </div>
                <Progress value={c.percent} />
                <div className="flex flex-wrap gap-1.5">
                  {c.checks?.map((ch) => (
                    <span
                      key={ch.key}
                      title={ch.ok ? t("onboarding.stageDone") : t("onboarding.stagePending")}
                      className={
                        ch.ok
                          ? "inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success"
                          : "inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground line-through decoration-1"
                      }
                    >
                      <span aria-hidden="true">{ch.ok ? "\u2713" : "\u2013"}</span>
                      {t(`onboarding.check.${ch.key}`)}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
