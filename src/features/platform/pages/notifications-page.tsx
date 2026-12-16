import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader, KpiStrip, ErrorBanner, RefreshButton } from "@/features/platform/design/page-parts";
import { RefreshCw, AlertTriangle, Bell, CheckCheck } from "lucide-react";
import { PlatformService, type PlatformNotification, type PlatformCompany } from "@/features/platform/api/platform-api";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";

const SEV_TONE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  critical: "destructive", warning: "secondary", info: "outline",
};

export default function PlatformNotificationsPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ title: "", message: "", severity: "info", audience: "PLATFORM" as "PLATFORM" | "COMPANY", companyId: "" });
  const [companies, setCompanies] = useState<PlatformCompany[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const r = await PlatformService.listNotifications({ page: 1, limit: 100 });
      setItems(r.items); setUnread(r.unread);
    } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const openCompose = async () => {
    setError(null);
    setNotice(null);
    setForm({ title: "", message: "", severity: "info", audience: "PLATFORM", companyId: "" });
    setComposeOpen(true);
    try {
      const r = await PlatformService.listCompanies({ page: 1, limit: 100 });
      setCompanies(r.items);
    } catch {
      setCompanies([]);
    }
  };

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      const res = await PlatformService.createNotification({
        title: form.title.trim(),
        message: form.message.trim(),
        severity: form.severity,
        audience: form.audience,
        companyId: form.audience === "COMPANY" ? form.companyId || undefined : undefined,
      });
      setComposeOpen(false);
      setNotice(`${t("notifications.created")} (${res.audience}, ${res.deliveredTo})`);
      await load();
    } catch (e: any) {
      setError(e?.data?.message ?? e?.message ?? String(e));
    } finally {
      setSending(false);
    }
  };

  const markRead = async (id: string) => {
    try { await PlatformService.markNotificationRead(id); await load(); } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); }
  };
  const markAll = async () => {
    try { await PlatformService.markAllNotificationsRead(); await load(); } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); }
  };

  return (
    <div className="pf-page">
      <PageHeader title={t("notifications.title")} sub={t("notifications.description")}>
        <button type="button" className="pf-btn pf-btn--primary" onClick={() => void openCompose()}>
          <Plus className="h-4 w-4" />
          {t("notifications.compose")}
        </button>
        <button type="button" className="pf-btn" onClick={() => void markAll()}>
          <CheckCheck className="h-4 w-4" />
          {t("notifications.markAll")}
        </button>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip
        loading={loading}
        items={[
          { key: "total", label: t("notifications.kpiTotal"), value: items.length, basis: t("notifications.kpiTotalBasis") },
          { key: "companies", label: t("notifications.kpiCompanies"), value: new Set(items.map((n) => n.companyId).filter(Boolean)).size, basis: t("notifications.kpiCompaniesBasis") },
          { key: "latest", label: t("notifications.kpiLatest"), value: items[0]?.createdAt ? formatDateTime(items[0].createdAt) : "—", basis: t("notifications.kpiLatestBasis") },
        ]}
      />
      {error && <div className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-destructive"><AlertTriangle className="h-5 w-5" /><span className="text-sm flex-1">{error}</span><Button size="sm" variant="outline" onClick={() => void load()}>{t("actions.retry")}</Button></div>}
      {loading ? (
        <p className="text-sm text-default-500">{t("actions.loading")}</p>
      ) : items.length === 0 ? (
        <Card className="border border-default-200/70"><CardContent className="flex flex-col items-center gap-2 p-10 text-center text-default-500"><Bell className="h-8 w-8" /><p className="text-sm">{t("notifications.empty")}</p></CardContent></Card>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <Card key={n.id} className={cn("border shadow-sm", n.read ? "border-default-200/60" : "border-primary/40 bg-primary/5")}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant={SEV_TONE[n.severity ?? "info"] ?? "outline"}>{n.category}</Badge>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                  <p className="mt-1 text-sm font-semibold">{n.title}</p>
                  <p className="pf-page__sub">{n.message}</p>
                  <p className="mt-1 text-[11px] text-default-400">{n.createdAt ? formatDateTime(n.createdAt) : "—"}</p>
                </div>
                {!n.read && <Button size="sm" variant="outline" onClick={() => void markRead(n.id)}>{t("notifications.markRead")}</Button>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {notice && <p className="px-1 text-xs text-default-600">{notice}</p>}
      <p className="px-1 text-xs text-default-500">{t("notifications.unread")}: {unread}</p>

      <Dialog open={composeOpen} onOpenChange={(o) => !sending && setComposeOpen(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("notifications.compose")}</DialogTitle>
            <DialogDescription>{t("notifications.composeHint")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Input placeholder={t("notifications.formTitle")} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} />
            <textarea
              className="min-h-[90px] w-full rounded-md border border-default-200 bg-background p-2 text-sm"
              placeholder={t("notifications.formBody")}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              maxLength={2000}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block text-xs text-default-500">{t("notifications.audience")}</span>
                <select className="h-9 w-full rounded-md border border-default-200 bg-background px-2 text-sm" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as "PLATFORM" | "COMPANY" })}>
                  <option value="PLATFORM">{t("notifications.audiencePlatform")}</option>
                  <option value="COMPANY">{t("notifications.audienceCompany")}</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs text-default-500">{t("notifications.severity")}</span>
                <select className="h-9 w-full rounded-md border border-default-200 bg-background px-2 text-sm" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                  <option value="info">info</option>
                  <option value="warning">warning</option>
                  <option value="critical">critical</option>
                </select>
              </label>
            </div>
            {form.audience === "COMPANY" && (
              <label className="block text-sm">
                <span className="mb-1 block text-xs text-default-500">{t("companies.title")}</span>
                <select className="h-9 w-full rounded-md border border-default-200 bg-background px-2 text-sm" value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })}>
                  <option value="">{t("actions.select")}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComposeOpen(false)} disabled={sending}>{t("actions.cancel")}</Button>
            <Button onClick={() => void send()} disabled={sending || !form.title.trim() || !form.message.trim() || (form.audience === "COMPANY" && !form.companyId)}>
              {sending ? t("actions.saving") : t("notifications.send")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
