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
import { PlatformService, type PlatformInvoice } from "@/features/platform/api/platform-api";

const FILTERS = ["ALL", "DRAFT", "PENDING", "SENT", "POSTED", "PAID", "OVERDUE", "CANCELLED"];
const LIMIT = 20;

export default function PlatformInvoicesPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<PlatformInvoice[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [counts, setCounts] = useState<{ all: number; paid: number; pending: number; overdue: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlatformInvoice | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await PlatformService.listInvoicesPage({
        page,
        limit: LIMIT,
        status: status === "ALL" ? undefined : status,
      });
      setItems(r.items);
      setTotal(r.total);
      // Counts come from the API's own totals rather than from the loaded page.
      const count = async (s?: string) => {
        try {
          const res = await PlatformService.listInvoicesPage({ page: 1, limit: 1, status: s });
          return res.total;
        } catch {
          return 0;
        }
      };
      const [all, paid, pending, overdue] = await Promise.all([
        count(),
        count("PAID"),
        count("PENDING"),
        count("OVERDUE"),
      ]);
      setCounts({ all, paid, pending, overdue });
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
      { key: "all", label: t("invoices.kpiTotal"), value: counts?.all ?? 0, basis: t("invoices.kpiTotalBasis") },
      { key: "paid", label: t("invoices.kpiPaid"), value: counts?.paid ?? 0, basis: t("invoices.kpiPaidBasis") },
      { key: "pending", label: t("invoices.kpiPending"), value: counts?.pending ?? 0, basis: t("invoices.kpiPendingBasis") },
      { key: "overdue", label: t("invoices.kpiOverdue"), value: counts?.overdue ?? 0, basis: t("invoices.kpiOverdueBasis") },
    ],
    [counts, t],
  );

  const money = (r: PlatformInvoice) =>
    `${r.currency ?? ""} ${(r.grandTotal ?? r.amount ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`.trim();

  return (
    <div className="pf-page">
      <PageHeader title={t("invoices.title")} sub={t("invoices.description")}>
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
        title={t("invoices.tableTitle")}
        count={t("invoices.resultsCount", { count: total })}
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
        <Table aria-label={t("invoices.title")} shadow="none">
          <TableHeader>
            <TableColumn>{t("invoices.number")}</TableColumn>
            <TableColumn>{t("invoices.company")}</TableColumn>
            <TableColumn className="pf-num">{t("invoices.amount")}</TableColumn>
            <TableColumn>{t("invoices.status")}</TableColumn>
            <TableColumn>{t("invoices.issued")}</TableColumn>
            <TableColumn className="pf-num">{t("actions.actions")}</TableColumn>
          </TableHeader>
          <TableBody
            isLoading={loading}
            loadingContent={<Spinner label={t("actions.loading")} />}
            emptyContent={
              <div className="pf-empty">
                <span className="pf-empty__title">{t("invoices.emptyTitle")}</span>
                <span className="pf-empty__body">{t("invoices.emptyBody")}</span>
              </div>
            }
          >
            {items.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap font-mono text-xs" style={{ fontWeight: "var(--pf-w-strong)" }}>
                  {r.invoiceNumber || "—"}
                </TableCell>
                <TableCell>
                  <div>{r.companyName}</div>
                  <div className="font-mono text-[11px]" style={{ color: "hsl(var(--pf-ink-3))" }}>{r.companyId}</div>
                </TableCell>
                <TableCell className="pf-num tabular-nums">{money(r)}</TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={r.status === "PAID" ? "success" : r.status === "OVERDUE" ? "danger" : "default"}>
                    {statusLabel(r.status)}
                  </Chip>
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {r.issueDate || r.issuedAt ? formatDateTime(r.issueDate ?? r.issuedAt) : "—"}
                </TableCell>
                <TableCell className="pf-num">
                  <div className="flex items-center justify-end">
                    <button type="button" className="pf-btn h-8" onClick={() => setSelected(r)}>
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
        title={selected?.invoiceNumber || t("invoices.title")}
        subtitle={selected?.companyName}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("invoices.company"), value: selected?.companyName ?? "—" },
          { label: t("invoices.amount"), value: selected ? money(selected) : "—" },
          { label: t("invoices.status"), value: selected ? statusLabel(selected.status) : "—" },
          { label: t("invoices.issued"), value: selected?.issueDate || selected?.issuedAt ? formatDateTime(selected.issueDate ?? selected.issuedAt) : "—" },
          { label: t("invoices.due"), value: selected?.dueDate || selected?.dueAt ? formatDateTime(selected.dueDate ?? selected.dueAt) : "—" },
          { label: t("invoices.paidAmount"), value: selected?.amountPaid !== undefined ? String(selected.amountPaid) : "—" },
        ]}
      />
    </div>
  );
}
