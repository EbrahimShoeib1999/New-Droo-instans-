import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/lib/utils";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, KpiStrip, ErrorBanner, RefreshButton } from "@/features/platform/design/page-parts";
import { jobName, statusLabel } from "@/features/platform/design/labels";
import { RefreshCw, AlertTriangle, Play, Clock } from "lucide-react";
import { PlatformService, type PlatformJob, type PlatformJobRun } from "@/features/platform/api/platform-api";

const TONE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  COMPLETED: "default", RUNNING: "secondary", FAILED: "destructive", QUEUED: "outline", CANCELED: "outline",
};

export default function PlatformJobsPage() {
  const { t } = useTranslation("platform");
  const [jobs, setJobs] = useState<PlatformJob[]>([]);
  const [runs, setRuns] = useState<PlatformJobRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const [j, r] = await Promise.all([PlatformService.listJobs(), PlatformService.listJobRuns({ limit: 20 })]);
      setJobs(j); setRuns(r);
    } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const toggle = async (j: PlatformJob) => {
    const key = j.key ?? "";
    setBusy(key);
    try { await PlatformService.setJobEnabled(key, !j.enabled); await load(); } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setBusy(null); }
  };
  const runNow = async (j: PlatformJob) => {
    const key = j.key ?? "";
    setBusy(key);
    try { await PlatformService.runJob(key); await load(); } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setBusy(null); }
  };
  const fmt = (s: string | null | undefined) => (s ? formatDateTime(s) : "—");

  return (
    <div className="pf-page">
      <PageHeader title={t("jobs.title")} sub={t("jobs.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip
        loading={loading}
        items={[
          { key: "total", label: t("jobs.kpiTotal"), value: jobs.length, basis: t("jobs.kpiTotalBasis") },
          { key: "enabled", label: t("jobs.kpiEnabled"), value: jobs.filter((j) => j.enabled).length, basis: t("jobs.kpiEnabledBasis") },
          { key: "disabled", label: t("jobs.kpiDisabled"), value: jobs.filter((j) => !j.enabled).length, basis: t("jobs.kpiDisabledBasis") },
          { key: "runs", label: t("jobs.kpiRuns"), value: runs.length, basis: t("jobs.kpiRunsBasis") },
        ]}
      />
      {error && <div className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-destructive"><AlertTriangle className="h-5 w-5" /><span className="text-sm flex-1">{error}</span><Button size="sm" variant="outline" onClick={() => void load()}>{t("actions.retry")}</Button></div>}
      {loading ? <p className="text-sm text-default-500">{t("actions.loading")}</p> : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((j) => (
              <Card key={j.key} className="pf-card shadow-none">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold">{jobName(j.name ?? j.key)}</span>
                    <Badge variant={j.enabled ? "default" : "secondary"}>{j.enabled ? t("jobs.enabled") : t("jobs.disabled")}</Badge>
                  </div>
                  <span className="font-mono text-[11px] text-default-400">{j.key}</span>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex justify-between"><span className="text-default-500">{t("jobs.lastRun")}</span><span className="font-semibold">{fmt(j.lastRunAt)}</span></div>
                  <div className="flex justify-between"><span className="text-default-500">{t("jobs.nextRun")}</span><span className="font-semibold">{fmt(j.nextRunAt)}</span></div>
                  <div className="flex justify-between"><span className="text-default-500">{t("jobs.runs")}</span><span className="font-semibold tabular-nums">{j.totalRuns}</span></div>
                  <div className="flex items-center justify-between pt-1">
                    <Badge variant={TONE[j.lastStatus ?? ""] ?? "outline"}>{j.lastStatus ? statusLabel(j.lastStatus) : "—"}</Badge>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" disabled={busy === (j.key ?? "")} onClick={() => void toggle(j)}>{j.enabled ? t("jobs.disable") : t("jobs.enable")}</Button>
                      <Button size="sm" disabled={busy === (j.key ?? "")} onClick={() => void runNow(j)}><Play className="mr-1.5 h-3.5 w-3.5" />{t("jobs.runNow")}</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="pf-card shadow-none">
            <CardHeader className="pb-2"><span className="text-xs uppercase tracking-widest text-default-400">{t("jobs.history")}</span></CardHeader>
            <CardContent className="p-0">
              {runs.length === 0 ? (
                <div className="pf-empty">
                  <span className="pf-empty__title">{t("actions.emptyTitle")}</span>
                  <span className="pf-empty__body">{t("actions.emptyBody")}</span>
                </div>
              ) : (
                <ul className="divide-y divide-default-100">
                  {runs.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-default-400" />
                        <span className="truncate font-semibold">{jobName(r.jobName)}</span>
                        <Badge variant={TONE[r.status] ?? "outline"}>{statusLabel(r.status)}</Badge>
                      </div>
                      <div className="flex items-center gap-3 text-default-500">
                        <span className="tabular-nums">{r.durationMs != null ? `${r.durationMs}ms` : "—"}</span>
                        <span className="hidden sm:inline">{fmt(r.startedAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
