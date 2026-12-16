"use client";

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { roleLabel, statusLabel } from "@/features/platform/design/labels";
import { motion } from "@/components/shared/motion";
import { PlatformCard, PlatformCardHeader, PlatformCardTitle, PlatformCardDescription, PlatformCardContent, PlatformCardFooter } from "@/features/platform/components/PlatformCard";
import { Search, AlertTriangle, RefreshCw, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  PlatformService,
  type CompanyStatus,
  type PlatformCompany,
  type SubscriptionPlan,
} from "@/features/platform/api/platform-api";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: CompanyStatus[] = [
  "ACTIVE",
  "SUSPENDED",
  "ARCHIVED",
  "PROVISIONING",
  "PENDING_SETUP",
];

function statusColor(status: CompanyStatus | null): "success" | "warning" | "destructive" | "default" {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "SUSPENDED":
      return "warning";
    case "ARCHIVED":
      return "destructive";
    default:
      return "default";
  }
}

export default function PlatformCompaniesPage() {
  const { t } = useTranslation("platform");
  const navigate = useNavigate();
  const [data, setData] = useState<PlatformCompany[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ active: 0, suspended: 0, provisioning: 0, archived: 0 });
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selected, setSelected] = useState<PlatformCompany | null>(null);
  const [nextStatus, setNextStatus] = useState<CompanyStatus>("ACTIVE");
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [form, setForm] = useState({
    name: "",
    code: "",
    ownerEmail: "",
    planCode: "",
    trialDays: "14",
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [search]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await PlatformService.listCompanies({ page, limit, search: debouncedSearch || undefined });
      setData(res.items);
      setTotal(res.total);
      // KPI strip needs whole-portfolio counts, not just this page.
      const all = await PlatformService.listCompanies({ page: 1, limit: 100 }).catch(() => null);
      if (all) {
        const by = (status: string) => all.items.filter((c) => (c.status ?? "").toUpperCase() === status).length;
        setCounts({ active: by("ACTIVE"), suspended: by("SUSPENDED"), provisioning: by("PROVISIONING"), archived: by("ARCHIVED") });
      }
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [page, debouncedSearch]);

  const openChange = (company: PlatformCompany) => {
    setSelected(company);
    setNextStatus((company.status as CompanyStatus) ?? "ACTIVE");
  };

  const openCreate = async () => {
    setCreateError(null);
    setForm({ name: "", code: "", ownerEmail: "", planCode: "", trialDays: "14" });
    setCreateOpen(true);
    try {
      const list = await PlatformService.listPlans();
      setPlans(list);
    } catch {
      setPlans([]);
    }
  };

  const handleCreate = async () => {
    const name = form.name.trim();
    const code = form.code.trim().toLowerCase();
    const ownerEmail = form.ownerEmail.trim();
    const trialDays = form.trialDays.trim() === "" ? 0 : Number(form.trialDays);
    if (name.length < 2) {
      setCreateError(t("companies.errName"));
      return;
    }
    if (code && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(code)) {
      setCreateError(t("companies.errSlug"));
      return;
    }
    if (ownerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
      setCreateError(t("companies.errEmail"));
      return;
    }
    if (!Number.isFinite(trialDays) || trialDays < 0 || trialDays > 365) {
      setCreateError(t("companies.errTrial"));
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await PlatformService.createCompany({
        name,
        code: code || undefined,
        ownerEmail: ownerEmail || undefined,
        planCode: form.planCode && form.planCode !== "__none__" ? form.planCode : undefined,
        trialDays: form.planCode && form.planCode !== "__none__" ? trialDays : undefined,
      });
      setCreateOpen(false);
      setPage(1);
      await load();
    } catch (e) {
      setCreateError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await PlatformService.changeCompanyStatus(selected.id, nextStatus);
      await load();
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pf-page">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="pf-page__title">{t("companies.title")}</h1>
          <p className="pf-page__sub">{t("companies.description")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "hsl(var(--pf-ink-3))" }} />
            <Input
              aria-label={t("actions.search")}
              placeholder={t("actions.search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pf-search ps-9"
            />
          </div>
          <button type="button" className="pf-btn" onClick={() => void load()} disabled={loading} aria-label={t("actions.refresh")}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
          <button type="button" className="pf-btn pf-btn--primary" onClick={() => void openCreate()}>
            <Plus className="h-4 w-4" />
            {t("companies.create")}
          </button>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { key: "total", label: t("companies.kpiTotal"), value: total, basis: t("companies.kpiTotalBasis") },
          { key: "active", label: t("companies.kpiActive"), value: counts.active, basis: t("companies.kpiActiveBasis") },
          { key: "suspended", label: t("companies.kpiSuspended"), value: counts.suspended, basis: t("companies.kpiSuspendedBasis") },
          { key: "provisioning", label: t("companies.kpiProvisioning"), value: counts.provisioning, basis: t("companies.kpiProvisioningBasis") },
        ].map((kpi) => (
          <div key={kpi.key} className="pf-kpi">
            <span className="pf-kpi__label">{kpi.label}</span>
            <div className="pf-kpi__row">
              <span className="pf-kpi__value">{loading ? "—" : kpi.value}</span>
            </div>
            <span className="pf-kpi__basis">{kpi.basis}</span>
          </div>
        ))}
      </section>

      {error && (
        <div className="pf-card flex items-center gap-3 p-4" style={{ borderColor: "hsl(0 65% 48% / 0.4)" }}>
          <AlertTriangle className="h-5 w-5 shrink-0" style={{ color: "hsl(0 65% 48%)" }} />
          <span className="flex-1 text-sm">{error}</span>
          <button type="button" className="pf-btn" onClick={() => void load()}>{t("actions.retry")}</button>
        </div>
      )}

      <section className="pf-card overflow-hidden">
        <div className="pf-card__head">
          <span className="pf-section-title">{t("companies.tableTitle")}</span>
          <span className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>
            {t("companies.resultsCount", { count: total })}
          </span>
        </div>
        <div className="max-h-[560px] overflow-auto">
          <Table aria-label={t("companies.title")}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("companies.name")}</TableHead>
                <TableHead>{t("companies.code")}</TableHead>
                <TableHead>{t("companies.status")}</TableHead>
                <TableHead>{t("companies.plan")}</TableHead>
                <TableHead className="pf-num">{t("companies.members")}</TableHead>
                <TableHead className="pf-num">{t("companies.branches")}</TableHead>
                <TableHead className="pf-num">{t("actions.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading &&
                [...Array(4)].map((_, i) => (
                  <TableRow key={`sk-${i}`}>
                    <TableCell colSpan={7}>
                      <div className="h-5 w-2/3 animate-pulse rounded bg-[hsl(var(--pf-canvas))]" />
                    </TableCell>
                  </TableRow>
                ))}
              {!loading && data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="pf-empty">
                      <span className="pf-empty__title">{t("companies.emptyTitle")}</span>
                      <span className="pf-empty__body">{t("companies.emptyBody")}</span>
                      <button type="button" className="pf-btn pf-btn--primary mt-2" onClick={() => void openCreate()}>
                        <Plus className="h-4 w-4" />
                        {t("companies.create")}
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                data.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div style={{ fontWeight: "var(--pf-w-strong)" }}>{c.name}</div>
                      <div className="font-mono text-[11px]" style={{ color: "hsl(var(--pf-ink-3))" }}>{c.id}</div>
                    </TableCell>
                    <TableCell className="font-mono text-[12px]" style={{ color: "hsl(var(--pf-ink-2))" }}>{c.code || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{statusLabel(c.status)}</Badge>
                    </TableCell>
                    <TableCell style={{ color: "hsl(var(--pf-ink-2))" }}>{c.subscription?.plan?.name || c.subscription?.planId || "—"}</TableCell>
                    <TableCell className="pf-num">{c._count?.memberships ?? 0}</TableCell>
                    <TableCell className="pf-num">{c._count?.branches ?? 0}</TableCell>
                    <TableCell className="pf-num">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" className="pf-btn h-8" onClick={() => navigate(`/platform/companies/${c.id}`)}>
                          {t("actions.view")}
                        </button>
                        <button type="button" className="pf-btn h-8" onClick={() => openChange(c)}>
                          {t("actions.changeStatus")}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t p-3" style={{ borderColor: "hsl(var(--pf-line))" }}>
          <span className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>
            {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} {t("actions.of")} {total}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" className="pf-btn h-8" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || loading} aria-label={t("actions.previous")}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs tabular-nums">{page} / {totalPages}</span>
            <button type="button" className="pf-btn h-8" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages || loading} aria-label={t("actions.next")}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

        <Dialog open={createOpen} onOpenChange={(open) => !creating && setCreateOpen(open)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{t("companies.create")}</DialogTitle>
              <DialogDescription>{t("companies.createDescription")}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {createError && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">{t("companies.name")}</label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t("companies.namePlaceholder")}
                  maxLength={255}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">{t("companies.slug")}</label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="acme-corp"
                  maxLength={64}
                  className="font-mono"
                />
                <p className="text-xs text-muted-foreground">{t("companies.slugHint")}</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">{t("companies.ownerEmail")}</label>
                <Input
                  type="email"
                  value={form.ownerEmail}
                  onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                  placeholder="owner@example.com"
                />
                <p className="text-xs text-muted-foreground">{t("companies.ownerEmailHint")}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">{t("companies.plan")}</label>
                  <Select
                    value={form.planCode}
                    onValueChange={(v) => setForm({ ...form, planCode: v })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("companies.noPlan")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{t("companies.noPlan")}</SelectItem>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.code}>
                          {p.name} ({p.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">{t("companies.trialDays")}</label>
                  <Input
                    type="number"
                    min={0}
                    max={365}
                    value={form.trialDays}
                    onChange={(e) => setForm({ ...form, trialDays: e.target.value })}
                    disabled={!form.planCode || form.planCode === "__none__"}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
                {t("actions.cancel")}
              </Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? t("actions.saving") : t("companies.create")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("companies.changeStatus")}</DialogTitle>
              <DialogDescription>
                {t("companies.name")}: <span className="font-semibold text-foreground">{selected?.name}</span>
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">{t("companies.newStatus")}</label>
                <Select value={nextStatus} onValueChange={(v) => setNextStatus(v as CompanyStatus)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("actions.select")} />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelected(null)}>
                {t("actions.cancel")}
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? t("actions.saving") : t("actions.update")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </div>
  );
}
