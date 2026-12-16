import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/lib/utils";
import { intervalLabel, statusLabel } from "@/features/platform/design/labels";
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
  Button,
  Chip,
  Select,
  SelectItem,
  Input,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Spinner,
} from "@heroui/react";
import { AlertTriangle } from "lucide-react";
import {
  PlatformService,
  type Subscription,
  type SubscriptionPlan,
  type SubscriptionStatus,
  type BillingInterval,
} from "@/features/platform/api/platform-api";

const STATUSES: SubscriptionStatus[] = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "GRACE_PERIOD",
  "SUSPENDED",
  "CANCELLED",
  "EXPIRED",
];
const INTERVALS: BillingInterval[] = ["MONTHLY", "YEARLY"];
const LIMIT = 20;

function statusColor(status: SubscriptionStatus): "success" | "warning" | "danger" | "default" {
  if (status === "ACTIVE") return "success";
  if (status === "TRIALING" || status === "GRACE_PERIOD" || status === "PAST_DUE") return "warning";
  if (status === "SUSPENDED" || status === "CANCELLED" || status === "EXPIRED") return "danger";
  return "default";
}

export default function PlatformSubscriptionsPage() {
  const { t } = useTranslation("platform");
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [kpi, setKpi] = useState<{ total: number; active: number; trial: number; expired: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Subscription | null>(null);
  const [detail, setDetail] = useState<Subscription | null>(null);
  const [status, setStatus] = useState<SubscriptionStatus>("ACTIVE");
  const [planId, setPlanId] = useState<string>("");
  const [interval, setIntervalValue] = useState<BillingInterval>("MONTHLY");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, p] = await Promise.all([
        PlatformService.listSubscriptions({ page, limit: LIMIT }),
        PlatformService.listPlans(),
      ]);
      setSubs(s.items);
      setTotal(s.total);
      setPlans(p);
      // Counts from the platform analytics, which counts on the server rather
      // than from the page we happen to have loaded.
      try {
        const analytics = await PlatformService.getAnalytics();
        const sub = analytics?.kpis?.subscriptions;
        setKpi(
          sub
            ? { total: sub.total, active: sub.active, trial: sub.trial, expired: sub.expired }
            : { total: s.total, active: s.items.filter((x) => x.status === "ACTIVE").length, trial: s.items.filter((x) => x.status === "TRIALING").length, expired: s.items.filter((x) => x.status === "EXPIRED").length },
        );
      } catch {
        setKpi(null);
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

  const openChange = (sub: Subscription) => {
    setSelected(sub);
    setStatus(sub.status as SubscriptionStatus);
    setPlanId(sub.planId);
    setIntervalValue(sub.billingInterval as BillingInterval);
    setReason("");
    onOpen();
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await PlatformService.changeSubscription(selected.companyId, {
        status,
        planId: planId || undefined,
        billingInterval: interval,
        reason: reason || undefined,
      });
      onClose();
      await load();
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const kpis = useMemo(
    () => [
      { key: "total", label: t("subscriptions.kpiTotal"), value: kpi?.total ?? total, basis: t("subscriptions.kpiTotalBasis") },
      { key: "active", label: t("subscriptions.kpiActive"), value: kpi?.active ?? 0, basis: t("subscriptions.kpiActiveBasis") },
      { key: "trial", label: t("subscriptions.kpiTrial"), value: kpi?.trial ?? 0, basis: t("subscriptions.kpiTrialBasis") },
      { key: "expired", label: t("subscriptions.kpiExpired"), value: kpi?.expired ?? 0, basis: t("subscriptions.kpiExpiredBasis") },
    ],
    [kpi, total, t],
  );

  return (
    <div className="pf-page">
      <PageHeader title={t("subscriptions.title")} sub={t("subscriptions.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && !kpi} />

      {error && !isOpen ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <SectionCard
        title={t("subscriptions.tableTitle")}
        count={t("subscriptions.resultsCount", { count: total })}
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
        <Table aria-label={t("subscriptions.title")} shadow="none">
          <TableHeader>
            <TableColumn>{t("subscriptions.company")}</TableColumn>
            <TableColumn>{t("subscriptions.plan")}</TableColumn>
            <TableColumn>{t("subscriptions.status")}</TableColumn>
            <TableColumn>{t("subscriptions.billingInterval")}</TableColumn>
            <TableColumn>{t("subscriptions.periodStart")}</TableColumn>
            <TableColumn>{t("subscriptions.periodEnd")}</TableColumn>
            <TableColumn className="pf-num">{t("actions.actions")}</TableColumn>
          </TableHeader>
          <TableBody
            isLoading={loading}
            loadingContent={<Spinner label={t("actions.loading")} />}
            emptyContent={
              <div className="pf-empty">
                <span className="pf-empty__title">{t("subscriptions.emptyTitle")}</span>
                <span className="pf-empty__body">{t("subscriptions.emptyBody")}</span>
              </div>
            }
          >
            {subs.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div style={{ fontWeight: "var(--pf-w-strong)" }}>{s.company?.name || s.companyId}</div>
                  <div className="font-mono text-[11px]" style={{ color: "hsl(var(--pf-ink-3))" }}>{s.companyId}</div>
                </TableCell>
                <TableCell className="text-xs">{s.plan?.name || s.planId}</TableCell>
                <TableCell>
                  <Chip size="sm" variant="flat" color={statusColor(s.status as SubscriptionStatus)}>
                    {statusLabel(s.status)}
                  </Chip>
                </TableCell>
                <TableCell className="text-xs">{intervalLabel(s.billingInterval)}</TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {formatDateTime(s.currentPeriodStart)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs" style={{ color: "hsl(var(--pf-ink-2))" }}>
                  {formatDateTime(s.currentPeriodEnd)}
                </TableCell>
                <TableCell className="pf-num">
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" className="pf-btn pf-btn--quiet h-8" onClick={() => setDetail(s)}>
                      {t("actions.view")}
                    </button>
                    <button type="button" className="pf-btn h-8" onClick={() => openChange(s)}>
                      {t("actions.change")}
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>

      <DetailDrawer
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.company?.name || detail?.companyId || ""}
        subtitle={t("subscriptions.drawerSubtitle")}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("subscriptions.plan"), value: detail?.plan?.name || detail?.planId || "—" },
          { label: t("subscriptions.status"), value: detail ? statusLabel(detail.status) : "—" },
          { label: t("subscriptions.billingInterval"), value: detail ? intervalLabel(detail.billingInterval) : "—" },
          { label: t("subscriptions.periodStart"), value: detail ? formatDateTime(detail.currentPeriodStart) : "—" },
          { label: t("subscriptions.periodEnd"), value: detail ? formatDateTime(detail.currentPeriodEnd) : "—" },
        ]}
      />

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalContent>
          <ModalHeader className="flex flex-col items-start">
            <span className="text-lg font-bold">{t("subscriptions.changeTitle")}</span>
            <span className="text-xs text-default-500">{selected?.company?.name || selected?.companyId}</span>
          </ModalHeader>
          <ModalBody className="space-y-3">
            {error && isOpen && (
              <div className="flex items-center gap-2 p-3 text-danger bg-danger/10 rounded-lg">
                <AlertTriangle className="w-4 h-4" />
                <span className="text-sm">{error}</span>
              </div>
            )}
            <Select
              label={t("subscriptions.plan")}
              selectedKeys={planId ? [planId] : []}
              onSelectionChange={(k) => setPlanId(Array.from(k as Set<string>)[0] || "")}
            >
              {plans.map((p) => (
                <SelectItem key={p.id}>{p.name} ({p.code})</SelectItem>
              ))}
            </Select>
            <Select
              label={t("subscriptions.status")}
              selectedKeys={[status]}
              onSelectionChange={(k) => setStatus(Array.from(k as Set<string>)[0] as SubscriptionStatus)}
            >
              {STATUSES.map((s) => (
                <SelectItem key={s}>{statusLabel(s)}</SelectItem>
              ))}
            </Select>
            <Select
              label={t("subscriptions.billingInterval")}
              selectedKeys={[interval]}
              onSelectionChange={(k) => setIntervalValue(Array.from(k as Set<string>)[0] as BillingInterval)}
            >
              {INTERVALS.map((i) => (
                <SelectItem key={i}>{intervalLabel(i)}</SelectItem>
              ))}
            </Select>
            <Input label={t("actions.reason")} placeholder={t("actions.optional")} value={reason} onValueChange={setReason} />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={onClose}>{t("actions.cancel")}</Button>
            <Button color="primary" isLoading={saving} onPress={handleSave}>{t("actions.update")}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
