import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/lib/utils";
import { statusLabel } from "@/features/platform/design/labels";
import {
  DetailDrawer,
  ErrorBanner,
  KpiStrip,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
} from "@/features/platform/design/page-parts";
import { Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Chip, Spinner } from "@heroui/react";
import { PlatformService, type PlatformSession } from "@/features/platform/api/platform-api";

const LIMIT = 20;

export default function PlatformSessionsPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<PlatformSession[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<{ active: number; expired: number; endingToday: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlatformSession | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await PlatformService.listSessions({ page, limit: LIMIT });
      setItems(r.items);
      setTotal(r.total);
      // The sessions endpoint has no status filter, so the breakdown is exact
      // only when the whole set fits in one read. Beyond that it shows a dash
      // rather than a number computed from a partial page.
      if (r.total <= 100) {
        const all = r.total <= LIMIT ? r.items : (await PlatformService.listSessions({ page: 1, limit: 100 })).items;
        const now = Date.now();
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);
        setSummary({
          active: all.filter((s) => new Date(s.expiresAt).getTime() > now).length,
          expired: all.filter((s) => new Date(s.expiresAt).getTime() <= now).length,
          endingToday: all.filter((s) => {
            const t = new Date(s.expiresAt).getTime();
            return t > now && t <= endOfDay.getTime();
          }).length,
        });
      } else {
        setSummary(null);
      }
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const revoke = async (id: string) => {
    try {
      await PlatformService.revokeSession(id);
      await load();
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const kpis = useMemo(
    () => [
      { key: "total", label: t("sessions.kpiTotal"), value: total, basis: t("sessions.kpiTotalBasis") },
      { key: "active", label: t("sessions.kpiActive"), value: summary ? summary.active : "—", basis: t("sessions.kpiActiveBasis") },
      { key: "expired", label: t("sessions.kpiExpired"), value: summary ? summary.expired : "—", basis: t("sessions.kpiExpiredBasis") },
      { key: "today", label: t("sessions.kpiToday"), value: summary ? summary.endingToday : "—", basis: t("sessions.kpiTodayBasis") },
    ],
    [summary, total, t],
  );

  return (
    <div className="pf-page">
      <PageHeader title={t("sessions.title")} sub={t("sessions.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && total === 0} />

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <SectionCard
        title={t("sessions.tableTitle")}
        count={t("sessions.resultsCount", { count: total })}
        footer={
          <Pager
            page={page}
            totalPages={totalPages}
            total={total}
            limit={LIMIT}
            onPage={setPage}
            ofLabel={t("actions.of")}
            previousLabel={t("actions.previous")}
            nextLabel={t("actions.next")}
          />
        }
      >
        <Table aria-label={t("sessions.title")} shadow="none">
          <TableHeader>
            <TableColumn>{t("users.name")}</TableColumn>
            <TableColumn>{t("sessions.started")}</TableColumn>
            <TableColumn>{t("sessions.expires")}</TableColumn>
            <TableColumn>{t("actions.status")}</TableColumn>
            <TableColumn className="pf-num">{t("actions.actions")}</TableColumn>
          </TableHeader>
          <TableBody
            isLoading={loading}
            loadingContent={<Spinner label={t("actions.loading")} />}
            emptyContent={
              <div className="pf-empty">
                <span className="pf-empty__title">{t("sessions.emptyTitle")}</span>
                <span className="pf-empty__body">{t("sessions.emptyBody")}</span>
              </div>
            }
          >
            {items.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div style={{ fontWeight: "var(--pf-w-strong)" }}>{s.userName}</div>
                  <div className="text-[11px]" style={{ color: "hsl(var(--pf-ink-3))" }}>{s.userEmail}</div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {s.createdAt ? formatDateTime(s.createdAt) : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {s.expiresAt ? formatDateTime(s.expiresAt) : "—"}
                </TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={s.status === "ACTIVE" ? "success" : "default"}>
                    {statusLabel(s.status)}
                  </Chip>
                </TableCell>
                <TableCell className="pf-num">
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" className="pf-btn pf-btn--quiet h-8" onClick={() => setSelected(s)}>
                      {t("actions.view")}
                    </button>
                    <button
                      type="button"
                      className="pf-btn pf-btn--danger h-8"
                      onClick={() => void revoke(s.id)}
                      disabled={s.status !== "ACTIVE"}
                    >
                      {t("sessions.revoke")}
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>

      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.userName ?? ""}
        subtitle={selected?.userEmail}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("sessions.started"), value: selected?.createdAt ? formatDateTime(selected.createdAt) : "—" },
          { label: t("sessions.expires"), value: selected?.expiresAt ? formatDateTime(selected.expiresAt) : "—" },
          { label: t("actions.status"), value: selected ? statusLabel(selected.status) : "—" },
          { label: t("sessions.id"), value: selected?.id ?? "—" },
        ]}
      />
    </div>
  );
}
