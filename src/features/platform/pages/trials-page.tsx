import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/lib/utils";
import { statusLabel } from "@/features/platform/design/labels";
import {
  DetailDrawer,
  EmptyRow,
  ErrorBanner,
  KpiStrip,
  PageHeader,
  Pager,
  RefreshButton,
  SectionCard,
} from "@/features/platform/design/page-parts";
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Select,
  SelectItem,
  Chip,
  Spinner,
} from "@heroui/react";
import { PlatformService, type TrialRecord } from "@/features/platform/api/platform-api";

const FILTERS = ["ALL", "ACTIVE", "EXPIRING", "EXPIRED", "CONVERTED"];
const LIMIT = 20;

export default function PlatformTrialsPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<TrialRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [counts, setCounts] = useState<{ all: number; active: number; expiring: number; expired: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<TrialRecord | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await PlatformService.listTrials({
        page,
        limit: LIMIT,
        status: status === "ALL" ? undefined : status,
      });
      setItems(r.items);
      setTotal(r.total);
      // KPI counts come from the API's own totals, one cheap count per status.
      const count = async (s?: string) => {
        try {
          const res = await PlatformService.listTrials({ page: 1, limit: 1, status: s });
          return res.total;
        } catch {
          return 0;
        }
      };
      const [all, active, expiring, expired] = await Promise.all([
        count(),
        count("ACTIVE"),
        count("EXPIRING"),
        count("EXPIRED"),
      ]);
      setCounts({ all, active, expiring, expired });
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const kpis = useMemo(
    () => [
      { key: "all", label: t("trials.kpiTotal"), value: counts?.all ?? 0, basis: t("trials.kpiTotalBasis") },
      { key: "active", label: t("trials.kpiActive"), value: counts?.active ?? 0, basis: t("trials.kpiActiveBasis") },
      { key: "expiring", label: t("trials.kpiExpiring"), value: counts?.expiring ?? 0, basis: t("trials.kpiExpiringBasis") },
      { key: "expired", label: t("trials.kpiExpired"), value: counts?.expired ?? 0, basis: t("trials.kpiExpiredBasis") },
    ],
    [counts, t],
  );

  return (
    <div className="pf-page">
      <PageHeader title={t("trials.title")} sub={t("trials.description")}>
        <Select
          size="sm"
          className="w-44"
          label={t("actions.status")}
          labelPlacement="outside"
          aria-label={t("actions.status")}
          selectedKeys={[status]}
          onSelectionChange={(k) => {
            setStatus(Array.from(k as Set<string>)[0] || "ALL");
            setPage(1);
          }}
        >
          {FILTERS.map((f) => (
            <SelectItem key={f}>{f === "ALL" ? t("actions.all") : statusLabel(f)}</SelectItem>
          ))}
        </Select>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && !counts} />

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <SectionCard
        title={t("trials.tableTitle")}
        count={t("trials.resultsCount", { count: total })}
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
        <Table aria-label={t("trials.title")} shadow="none">
          <TableHeader>
            <TableColumn>{t("trials.company")}</TableColumn>
            <TableColumn>{t("trials.status")}</TableColumn>
            <TableColumn>{t("trials.started")}</TableColumn>
            <TableColumn>{t("trials.expires")}</TableColumn>
            <TableColumn className="pf-num">{t("trials.remaining")}</TableColumn>
            <TableColumn className="pf-num">{t("actions.actions")}</TableColumn>
          </TableHeader>
          <TableBody
            isLoading={loading}
            loadingContent={<Spinner label={t("actions.loading")} />}
            emptyContent={
              <div className="pf-empty">
                <span className="pf-empty__title">{t("trials.emptyTitle")}</span>
                <span className="pf-empty__body">{t("trials.emptyBody")}</span>
              </div>
            }
          >
            {items.map((tr) => (
              <TableRow key={tr.id}>
                <TableCell>
                  <div style={{ fontWeight: "var(--pf-w-strong)" }}>{tr.companyName}</div>
                  <div className="font-mono text-[11px]" style={{ color: "hsl(var(--pf-ink-3))" }}>{tr.companyId}</div>
                </TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={tr.status === "ACTIVE" || tr.status === "CONVERTED" ? "success" : tr.status === "EXPIRED" ? "default" : "warning"}>
                    {statusLabel(tr.status)}
                  </Chip>
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {tr.claimedAt ? formatDateTime(tr.claimedAt) : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {tr.expiresAt ? formatDateTime(tr.expiresAt) : "—"}
                </TableCell>
                <TableCell className="pf-num tabular-nums">{tr.daysRemaining}</TableCell>
                <TableCell className="pf-num">
                  <div className="flex items-center justify-end">
                    <button type="button" className="pf-btn h-8" onClick={() => setSelected(tr)}>
                      {t("actions.view")}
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
        title={selected?.companyName ?? ""}
        subtitle={t("trials.drawerSubtitle")}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("trials.status"), value: selected ? statusLabel(selected.status) : "—" },
          { label: t("trials.started"), value: selected?.claimedAt ? formatDateTime(selected.claimedAt) : "—" },
          { label: t("trials.expires"), value: selected?.expiresAt ? formatDateTime(selected.expiresAt) : "—" },
          { label: t("trials.remaining"), value: selected ? `${selected.daysRemaining}` : "—" },
          { label: t("trials.company"), value: selected?.companyId ?? "—" },
        ]}
      />
    </div>
  );
}
