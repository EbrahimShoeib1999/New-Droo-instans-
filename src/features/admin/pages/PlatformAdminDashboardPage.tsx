import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "@/components/shared/charts";
import type { TooltipPayload } from "@/components/shared/charts";
import {
  Building2,
  Users,
  Repeat,
  Boxes,
  ShieldAlert,
  History,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Info,
  Plus,
  TrendingUp,
  TrendingDown,
  CreditCard,
  Zap,
  Bell,
} from "lucide-react";
import { PlatformService, type PlatformAnalytics } from "@/features/platform/api/platform-api";
import { PlatformMetricCard } from "@/features/platform/components/platform-metric-card";
import { PlatformChartCard } from "@/features/platform/components/platform-chart-card";
import { PlatformErrorState } from "@/features/platform/components/platform-empty-state";
import { PlatformLoadingSkeleton } from "@/features/platform/components/platform-loading-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type RangeKey = "today" | "7d" | "30d" | "90d";

const RANGES: { key: RangeKey; labelKey: string; days: number }[] = [
  { key: "today", labelKey: "dashboard.range.today", days: 1 },
  { key: "7d", labelKey: "dashboard.range.7d", days: 7 },
  { key: "30d", labelKey: "dashboard.range.30d", days: 30 },
  { key: "90d", labelKey: "dashboard.range.90d", days: 90 },
];

const CHART_COLORS = [
  "hsl(var(--heroui-primary))",
  "hsl(var(--heroui-secondary))",
  "hsl(var(--heroui-success))",
  "hsl(var(--heroui-warning))",
  "hsl(var(--heroui-danger))",
];

const KPI_ICONS = {
  companies: Building2,
  activeCompanies: CheckCircle2,
  suspendedCompanies: AlertTriangle,
  newCompanies: TrendingUp,
  users: Users,
  activeUsers: CheckCircle2,
  suspendedUsers: AlertTriangle,
  newUsers: TrendingUp,
  subscriptions: Repeat,
  activeSubscriptions: CheckCircle2,
  trialSubscriptions: CreditCard,
  expiredSubscriptions: AlertTriangle,
  modules: Boxes,
  activeCompanyModules: CheckCircle2,
  mostAdoptedModule: Zap,
  overrides: ShieldAlert,
} as const;

function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

function formatTrend(trend: number | null): { value: string; isPositive: boolean; icon: typeof TrendingUp } | null {
  if (trend === null) return null;
  return {
    value: `${trend > 0 ? "+" : ""}${trend.toFixed(1)}%`,
    isPositive: trend >= 0,
    icon: trend >= 0 ? TrendingUp : TrendingDown,
  };
}

export function PlatformAdminDashboardPage() {
  const { t, i18n } = useTranslation("platform");
  const navigate = useNavigate();
  const [range, setRange] = useState<RangeKey>("30d");
  const [analytics, setAnalytics] = useState<PlatformAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await PlatformService.getAnalytics();
      setAnalytics(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [range]);

  interface PlatformKPIs {
    companies: { total: number; active: number; suspended: number; newRegistrations: number; previousPeriodRegistrations: number; unknownStatus: number };
    users: { total: number; active: number; suspended: number; newThisPeriod: number; previousPeriodNew: number };
    subscriptions: { total: number; active: number; trial: number; expired: number };
    modules: { available: number; activeCompanyModules: number; mostAdopted: Array<{ name: string; activations: number }>; companiesWithOverrides: number };
  }

  const defaultKpis: PlatformKPIs = {
    companies: { total: 0, active: 0, suspended: 0, newRegistrations: 0, previousPeriodRegistrations: 0, unknownStatus: 0 },
    users: { total: 0, active: 0, suspended: 0, newThisPeriod: 0, previousPeriodNew: 0 },
    subscriptions: { total: 0, active: 0, trial: 0, expired: 0 },
    modules: { available: 0, activeCompanyModules: 0, mostAdopted: [], companiesWithOverrides: 0 },
  };

  const kpis: PlatformKPIs = {
    companies: analytics?.kpis?.companies ?? defaultKpis.companies,
    users: analytics?.kpis?.users ?? defaultKpis.users,
    subscriptions: analytics?.kpis?.subscriptions ?? defaultKpis.subscriptions,
    modules: analytics?.kpis?.modules ?? defaultKpis.modules,
  };

  const series = analytics?.series ?? {
    companyRegistrations: [] as Array<{ period: string; count: number }>,
    userRegistrations: [] as Array<{ period: string; count: number }>,
    subscriptionsByStatus: [] as Array<{ status: string; count: number }>,
    moduleAdoption: [] as Array<{ module: string; count: number }>,
    companiesByCountry: [] as Array<{ country: string; count: number }>,
  };

  const alerts = analytics?.alerts ?? [];

  const tenantKpis = [
    { key: "companies", label: t("dashboard.totalCompanies"), value: kpis.companies.total, hint: t("dashboard.activeCompaniesHint") },
    { key: "activeCompanies", label: t("dashboard.activeCompanies"), value: kpis.companies.active, hint: kpis.companies.unknownStatus > 0 ? t("dashboard.unknownStatusHint") : t("dashboard.activeCompaniesHint") },
    { key: "suspendedCompanies", label: t("dashboard.suspendedCompanies"), value: kpis.companies.suspended },
    { key: "newCompanies", label: t("dashboard.newCompanies"), value: kpis.companies.newRegistrations, hint: t("dashboard.comparisonHint"), trend: formatTrend(((kpis.companies.newRegistrations - kpis.companies.previousPeriodRegistrations) / Math.max(1, kpis.companies.previousPeriodRegistrations)) * 100) },
  ];

  const userKpis = [
    { key: "users", label: t("dashboard.totalUsers"), value: kpis.users.total, hint: t("dashboard.activeUsersHint") },
    { key: "activeUsers", label: t("dashboard.activeUsers"), value: kpis.users.active },
    { key: "suspendedUsers", label: t("dashboard.suspendedUsers"), value: kpis.users.suspended },
    { key: "newUsers", label: t("dashboard.newUsers"), value: kpis.users.newThisPeriod, hint: t("dashboard.comparisonHint"), trend: formatTrend(((kpis.users.newThisPeriod - kpis.users.previousPeriodNew) / Math.max(1, kpis.users.previousPeriodNew)) * 100) },
  ];

  const subscriptionKpis = [
    { key: "subscriptions", label: t("dashboard.totalSubscriptions"), value: kpis.subscriptions.total },
    { key: "activeSubscriptions", label: t("dashboard.activeSubscriptions"), value: kpis.subscriptions.active },
    { key: "trialSubscriptions", label: t("dashboard.trialSubscriptions"), value: kpis.subscriptions.trial },
    { key: "expiredSubscriptions", label: t("dashboard.expiredSubscriptions"), value: kpis.subscriptions.expired },
  ];

  const moduleKpis = [
    { key: "modules", label: t("dashboard.totalModules"), value: kpis.modules.available, hint: t("dashboard.activeModulesHint") },
    { key: "activeCompanyModules", label: t("dashboard.activeCompanyModules"), value: kpis.modules.activeCompanyModules },
    { key: "mostAdoptedModule", label: t("dashboard.mostAdoptedModule"), value: kpis.modules.mostAdopted?.[0]?.activations ?? 0, hint: kpis.modules.mostAdopted?.[0]?.name },
    { key: "overrides", label: t("dashboard.companiesWithOverrides"), value: kpis.modules.companiesWithOverrides },
  ];

  const companySeries = series.companyRegistrations;
  const userSeries = series.userRegistrations;
  const subscriptionDistribution = series.subscriptionsByStatus.map((entry) => ({
    name: entry.status,
    value: entry.count,
  }));
  const moduleAdoption = series.moduleAdoption;
  const companiesByCountry = series.companiesByCountry;

  const alertIcon = (severity: string) => {
    if (severity === "critical" || severity === "warning") return AlertTriangle;
    return Info;
  };

  const alertText = (alert: { kind: string; message: string; severity: string }): string => {
    const key = `dashboard.alerts.${alert.kind}`;
    const hasKey = i18n.exists(key, { ns: "platform" });
    if (!hasKey) return alert.message;
    const match = alert.message.match(/\d+/);
    const count = match ? parseInt(match[0], 10) : 0;
    return t(key, { count });
  };

  const renderKpiCard = (kpi: { key: string; label: string; value: number; hint?: string; trend?: { value: string; isPositive: boolean; icon: typeof TrendingUp } | null }) => {
    const Icon = KPI_ICONS[kpi.key as keyof typeof KPI_ICONS] || Building2;
    const trendData = kpi.trend;
    return (
      <PlatformMetricCard
        key={kpi.key}
        label={kpi.label}
        value={formatNumber(kpi.value)}
        icon={Icon}
        hint={kpi.hint}
        trend={trendData ? `${trendData.isPositive ? "+" : ""}${trendData.value}` : undefined}
        loading={loading}
      />
    );
  };

  return (
    <div className="pf-page">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="pf-page__title">
            {t("dashboard.title", "Platform Overview")}
          </h1>
          <p className="pf-page__sub max-w-2xl">
            {t("dashboard.subtitle", "Real-time operational intelligence aggregated from the D-Arrow platform control plane.")}
          </p>
          {analytics && analytics.generatedAt && (
            <p className="text-xs font-medium text-default-400 flex items-center gap-1.5">
              <History className="h-3 w-3" />
              {t("dashboard.lastUpdated", "Last updated")}: {new Date(analytics.generatedAt).toLocaleString()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-default-200 bg-background p-1">
            {RANGES.map((r) => (
              <Button
                key={r.key}
                size="sm"
                variant={range === r.key ? "default" : "ghost"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setRange(r.key)}
              >
                {t(r.labelKey, r.key)}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />
            {t("actions.refresh")}
          </Button>
        </div>
      </div>

      {error && (
        <PlatformErrorState title={t("actions.error")} description={error} onRetry={() => void load()} />
      )}

      {loading || !analytics ? (
        <PlatformLoadingSkeleton />
      ) : (
        <>
          {/* KPI groups */}
          <div className="space-y-6">
            <section className="min-w-0 space-y-3">
              <h3 className="text-sm font-bold tracking-wide text-default-500 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                {t("dashboard.group.tenants", "Tenant Metrics")}
              </h3>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {tenantKpis.map(renderKpiCard)}
              </div>
            </section>
            <section className="min-w-0 space-y-3">
              <h3 className="text-sm font-bold tracking-wide text-default-500 flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                {t("dashboard.group.users", "Global User Metrics")}
              </h3>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {userKpis.map(renderKpiCard)}
              </div>
            </section>
            <section className="min-w-0 space-y-3">
              <h3 className="text-sm font-bold tracking-wide text-default-500 flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                {t("dashboard.group.commercial", "Commercial Metrics")}
              </h3>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {subscriptionKpis.map(renderKpiCard)}
              </div>
            </section>
            <section className="min-w-0 space-y-3">
              <h3 className="text-sm font-bold tracking-wide text-default-500 flex items-center gap-2">
                <Boxes className="h-4 w-4 text-primary" />
                {t("dashboard.group.modules", "Module Metrics")}
              </h3>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {moduleKpis.map(renderKpiCard)}
              </div>
            </section>
          </div>

          {/* Charts */}
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <PlatformChartCard title={t("dashboard.companyGrowth", "Company Growth")} description={t("dashboard.companyGrowthHint", "New companies registered per period.")}>
              {companySeries.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={companySeries} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--heroui-default-200))" />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-500))" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-500))" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Line type="monotone" dataKey="count" stroke="hsl(var(--heroui-primary))" strokeWidth={2.5} dot={{ r: 3, fill: "hsl(var(--heroui-primary))" }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-48">
                  <p className="text-sm font-medium text-default-500">{t("actions.noData")}</p>
                </div>
              )}
            </PlatformChartCard>

            <PlatformChartCard title={t("dashboard.userGrowth", "User Growth")} description={t("dashboard.userGrowthHint", "New global users registered per period.")}>
              {userSeries.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={userSeries} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--heroui-default-200))" />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-500))" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-500))" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Line type="monotone" dataKey="count" stroke="hsl(var(--heroui-secondary))" strokeWidth={2.5} dot={{ r: 3, fill: "hsl(var(--heroui-secondary))" }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-48">
                  <p className="text-sm font-medium text-default-500">{t("actions.noData")}</p>
                </div>
              )}
            </PlatformChartCard>

            <PlatformChartCard title={t("dashboard.subscriptionDistribution", "Subscriptions by Status")}>
              {subscriptionDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie data={subscriptionDistribution} dataKey="value" nameKey="name" innerRadius={56} outerRadius={84} paddingAngle={2} stroke="none">
                      {subscriptionDistribution.map((entry, index) => (
                        <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-48">
                  <p className="text-sm font-medium text-default-500">{t("actions.noData")}</p>
                </div>
              )}
            </PlatformChartCard>

            <PlatformChartCard title={t("dashboard.moduleAdoption", "Module Adoption")}>
              {moduleAdoption.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={moduleAdoption} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--heroui-default-200))" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-500))" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="moduleKey" width={90} tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-600))" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="activations" fill="hsl(var(--heroui-primary))" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-48">
                  <p className="text-sm font-medium text-default-500">{t("actions.noData")}</p>
                </div>
              )}
            </PlatformChartCard>
          </div>

          {/* Countries */}
          <PlatformChartCard title={t("dashboard.companiesByCountry", "Companies by Country")}>
            {companiesByCountry.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={companiesByCountry} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--heroui-default-200))" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-500))" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="country" width={90} tick={{ fontSize: 11, fill: "hsl(var(--heroui-default-600))" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" fill="hsl(var(--heroui-secondary))" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-48">
                <p className="text-sm font-medium text-default-500">{t("actions.noData")}</p>
              </div>
            )}
          </PlatformChartCard>

          {/* Alerts + Quick actions */}
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <Card className="min-w-0 border border-default-200/70 bg-background shadow-sm">
              <CardHeader className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-base font-bold">
                  <ShieldAlert className="h-4 w-4 text-warning" />
                  {t("dashboard.platformHealth", "Platform Health")}
                </CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 space-y-3">
                {alerts.length === 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm font-medium text-success">
                    <CheckCircle2 className="h-4 w-4" />
                    {t("dashboard.noAlerts", "No operational alerts — all monitored conditions are healthy.")}
                  </div>
                )}
                {alerts.map((alert, index) => {
                  const Icon = alertIcon(alert.severity);
                  const colors = alert.severity === "critical" ? "text-danger" : alert.severity === "warning" ? "text-warning" : "text-primary";
                  const bg = alert.severity === "critical" ? "bg-danger/10" : alert.severity === "warning" ? "bg-warning/10" : "bg-primary/10";
                  return (
                    <div key={`${alert.kind}-${index}`} className="flex items-start gap-3 rounded-xl border border-default-200/70 bg-background p-3">
                      <div className={cn("rounded-lg p-2", bg, colors)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{alertText(alert)}</p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="min-w-0 border border-default-200/70 bg-background shadow-sm">
              <CardHeader className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-base font-bold">
                  <History className="h-4 w-4 text-primary" />
                  {t("dashboard.recentActivity", "Recent Platform Activity")}
                </CardTitle>
              </CardHeader>
              <CardContent className="min-w-0">
                <p className="text-sm font-medium text-default-500">{t("actions.noData")}</p>
              </CardContent>
            </Card>
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-default-200/70 bg-background p-4 shadow-sm">
            <p className="text-xs font-black uppercase tracking-[0.15em] text-default-400">{t("dashboard.quickActions", "Quick Actions")}</p>
            <Button size="sm" onClick={() => navigate("/platform/plans")}>
              <Plus className="mr-2 h-4 w-4" />
              {t("dashboard.quickActionCreatePlan", "Create Plan")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/platform/subscriptions")}>
              <Repeat className="mr-2 h-4 w-4" />
              {t("dashboard.quickActionSubscriptions", "View Subscriptions")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/platform/audit")}>
              <History className="mr-2 h-4 w-4" />
              {t("dashboard.quickActionAudit", "Review Audit")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/platform/company-modules")}>
              <Boxes className="mr-2 h-4 w-4" />
              {t("dashboard.quickActionModules", "Manage Modules")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/platform/overrides")}>
              <ShieldAlert className="mr-2 h-4 w-4" />
              {t("dashboard.quickActionOverrides", "Manage Overrides")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/platform/health")}>
              <Bell className="mr-2 h-4 w-4" />
              {t("dashboard.quickActionHealth", "Platform Health")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayload;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-default-200 bg-background px-3 py-2 text-xs shadow-md">
      {label !== undefined ? <p className="font-semibold">{String(label)}</p> : null}
      {payload.map((entry, index) => (
        <p key={`${String(entry.dataKey ?? index)}-${String(entry.name ?? index)}`} className="font-medium text-default-600">
          {String(entry.name ?? entry.dataKey ?? "")}: {String(entry.value ?? 0)}
        </p>
      ))}
    </div>
  );
}

export default PlatformAdminDashboardPage;