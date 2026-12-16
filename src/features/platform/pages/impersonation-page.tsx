import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "@/lib/utils";
import { Card, CardHeader, CardBody, Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Button, Spinner, Chip, Input, Select, SelectItem, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure } from "@heroui/react";
import { PageHeader, KpiStrip, RefreshButton, ErrorBanner, DetailDrawer } from "@/features/platform/design/page-parts";
import { statusLabel } from "@/features/platform/design/labels";
import { PlatformService, type ImpersonationRecord, type PlatformCompany } from "@/features/platform/api/platform-api";

export default function PlatformImpersonationPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<ImpersonationRecord[]>([]);
  const [companies, setCompanies] = useState<PlatformCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [companyId, setCompanyId] = useState("");
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState<ImpersonationRecord | null>(null);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const kpis = [
    { key: "total", label: t("impersonation.kpiTotal"), value: items.length, basis: t("impersonation.kpiTotalBasis") },
    { key: "active", label: t("impersonation.kpiActive"), value: items.filter((r) => r.status === "ACTIVE").length, basis: t("impersonation.kpiActiveBasis") },
    { key: "ended", label: t("impersonation.kpiEnded"), value: items.filter((r) => r.status !== "ACTIVE").length, basis: t("impersonation.kpiEndedBasis") },
    { key: "companies", label: t("impersonation.kpiCompanies"), value: new Set(items.map((r) => r.companyId)).size, basis: t("impersonation.kpiCompaniesBasis") },
  ];

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const [imp, comp] = await Promise.all([
        PlatformService.listImpersonations({ page: 1, limit: 100 }),
        PlatformService.listCompanies({ page: 1, limit: 100 }),
      ]);
      setItems(imp); setCompanies(comp.items);
    } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const start = async () => {
    if (!companyId || reason.trim().length < 3) { setError(t("impersonation.reasonRequired")); return; }
    setSaving(true); setError(null);
    try { await PlatformService.startImpersonation({ targetUserId: companyId, companyId, reason }); onClose(); setReason(""); await load(); }
    catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setSaving(false); }
  };
  const stop = async (id: string) => {
    try { await PlatformService.stopImpersonation(id); await load(); } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); }
  };

  return (
    <div className="pf-page">
      <PageHeader title={t("impersonation.title")} sub={t("impersonation.description")}>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
        <button type="button" className="pf-btn pf-btn--primary" onClick={onOpen}>{t("impersonation.start")}</button>
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && items.length === 0} />

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <Card className="pf-card shadow-none">
        <CardBody className="p-0 overflow-x-auto">
          <Table aria-label={t("impersonation.title")} shadow="none">
            <TableHeader>
              <TableColumn>{t("impersonation.company")}</TableColumn>
              <TableColumn>{t("impersonation.reason")}</TableColumn>
              <TableColumn>{t("impersonation.started")}</TableColumn>
              <TableColumn>{t("actions.status")}</TableColumn>
              <TableColumn>{t("actions.actions")}</TableColumn>
            </TableHeader>
            <TableBody
              isLoading={loading}
              loadingContent={<Spinner label={t("actions.loading")} />}
              emptyContent={
                <div className="pf-empty">
                  <span className="pf-empty__title">{t("impersonation.emptyTitle")}</span>
                  <span className="pf-empty__body">{t("impersonation.emptyBody")}</span>
                </div>
              }
            >
              {items.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-semibold">{r.companyName}</TableCell>
                  <TableCell className="text-xs max-w-xs truncate">{r.reason}</TableCell>
                  <TableCell className="text-xs">{formatDateTime(r.startedAt)}</TableCell>
                  <TableCell><Chip size="sm" variant="flat" color={r.status === "ACTIVE" ? "warning" : "default"}>{statusLabel(r.status)}</Chip></TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="light" color="default" onPress={() => setDetail(r)}>{t("actions.view")}</Button>
                      <Button size="sm" variant="light" color="danger" onPress={() => stop(r.id)} isDisabled={r.status !== "ACTIVE"}>{t("impersonation.stop")}</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardBody>
      </Card>

      <DetailDrawer
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.companyName ?? ""}
        subtitle={t("impersonation.drawerSubtitle")}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("impersonation.reason"), value: detail?.reason ?? "—" },
          { label: t("impersonation.started"), value: detail?.startedAt ? formatDateTime(detail.startedAt) : "—" },
          { label: t("actions.status"), value: detail ? statusLabel(detail.status) : "—" },
        ]}
      />

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalContent>
          <ModalHeader>{t("impersonation.start")}</ModalHeader>
          <ModalBody className="space-y-3">
            <Select label={t("impersonation.company")} selectedKeys={companyId ? [companyId] : []} onSelectionChange={(k) => setCompanyId(Array.from(k as Set<string>)[0] || "")}>
              {companies.map((c) => <SelectItem key={c.id}>{c.name}</SelectItem>)}
            </Select>
            <Input label={t("impersonation.reason")} value={reason} onValueChange={setReason} placeholder={t("impersonation.reasonPlaceholder")} />
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={onClose}>{t("actions.cancel")}</Button>
            <Button color="primary" isLoading={saving} onPress={start}>{t("impersonation.start")}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
