import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { roleLabel, statusLabel } from "@/features/platform/design/labels";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, KpiStrip, Pager, DetailDrawer, RefreshButton, ErrorBanner, SectionCard } from "@/features/platform/design/page-parts";
import { Card, CardHeader, CardBody, Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Input, Button, Spinner, Chip, Select, SelectItem, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure } from "@heroui/react";
import { Search } from "lucide-react";
import { PlatformService, type PlatformStaff } from "@/features/platform/api/platform-api";
import { useAuth } from "@/features/auth/context/auth-context";

const ROLES = ["SUPER_ADMIN", "PLATFORM_ADMIN", "AUDITOR", "SUPPORT", "BILLING_ADMIN", "OPERATIONS_ADMIN"];

export default function PlatformStaffPage() {
  const { t } = useTranslation("platform");
  const { user } = useAuth();
  const [items, setItems] = useState<PlatformStaff[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlatformStaff | null>(null);
  const [role, setRole] = useState("PLATFORM_ADMIN");
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<PlatformStaff | null>(null);
  const { isOpen, onOpen, onClose } = useDisclosure();

  useEffect(() => {
    const id = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(id);
  }, [search]);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const res = await PlatformService.listStaff({ page, limit, search: debounced || undefined });
      setItems(res.items); setTotal(res.total);
    } catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [page, debounced]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  // Counts are exact while the whole staff list fits in one read; beyond that a
  // dash beats a number computed from a partial page.
  const complete = total <= limit;
  const kpis = [
    { key: "total", label: t("staff.kpiTotal"), value: total, basis: t("staff.kpiTotalBasis") },
    { key: "active", label: t("staff.kpiActive"), value: complete ? items.filter((x) => x.isPlatformAdmin).length : "—", basis: t("staff.kpiActiveBasis") },
    { key: "inactive", label: t("staff.kpiInactive"), value: complete ? items.filter((x) => !x.isPlatformAdmin).length : "—", basis: t("staff.kpiInactiveBasis") },
    { key: "roles", label: t("staff.kpiRoles"), value: complete ? new Set(items.map((x) => x.platformRole)).size : "—", basis: t("staff.kpiRolesBasis") },
  ];
  const openRole = (s: PlatformStaff) => { setSelected(s); setRole(s.platformRole ?? "PLATFORM_ADMIN"); onOpen(); };
  const saveRole = async () => {
    if (!selected) return;
    setSaving(true);
    try { await PlatformService.changeStaffRole(selected.id, role); onClose(); await load(); }
    catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); } finally { setSaving(false); }
  };
  const toggleStatus = async (s: PlatformStaff) => {
    try { await PlatformService.changeStaffStatus(s.id, !s.isPlatformAdmin); await load(); }
    catch (e) { setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e))); }
  };

  return (
    <div className="pf-page">
      <PageHeader title={t("staff.title")} sub={t("staff.description")}>
        <Input size="sm" aria-label={t("actions.search")} placeholder={t("actions.search")} startContent={<Search className="w-4 h-4 text-default-400" />} value={search} onValueChange={setSearch} className="max-w-xs" />
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && total === 0} />

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <Card className="pf-card shadow-none">
        <CardBody className="p-0 overflow-x-auto">
          <Table aria-label={t("staff.title")} shadow="none">
            <TableHeader>
              <TableColumn>{t("users.name")}</TableColumn>
              <TableColumn>{t("users.role")}</TableColumn>
              <TableColumn>{t("actions.status")}</TableColumn>
              <TableColumn>{t("staff.created")}</TableColumn>
              <TableColumn>{t("actions.actions")}</TableColumn>
            </TableHeader>
            <TableBody
              isLoading={loading}
              loadingContent={<Spinner label={t("actions.loading")} />}
              emptyContent={
                <div className="pf-empty">
                  <span className="pf-empty__title">{t("staff.emptyTitle")}</span>
                  <span className="pf-empty__body">{t("staff.emptyBody")}</span>
                </div>
              }
            >
              {items.map((s) => {
                const isSelf = s.id === user?.id;
                return (
                  <TableRow key={s.id}>
                    <TableCell><div className="font-semibold">{s.name}</div><div className="text-xs text-default-500">{s.email}</div></TableCell>
                    <TableCell><Chip size="sm" variant="flat" color="danger">{roleLabel(s.platformRole ?? "PLATFORM_ADMIN")}</Chip></TableCell>
                    <TableCell><Chip size="sm" variant="dot" color={s.isPlatformAdmin ? "success" : "default"}>{s.isPlatformAdmin ? t("actions.active") : t("actions.inactive")}</Chip></TableCell>
                    <TableCell className="text-xs text-default-500">{s.createdAt ? formatDateTime(s.createdAt) : "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="light" color="default" onPress={() => setDetail(s)}>{t("actions.view")}</Button>
                        <Button size="sm" variant="bordered" color="default" isDisabled={isSelf} onPress={() => openRole(s)}>{t("staff.changeRole")}</Button>
                        <Button size="sm" variant="light" color={s.isPlatformAdmin ? "danger" : "success"} isDisabled={isSelf} onPress={() => toggleStatus(s)}>{s.isPlatformAdmin ? t("staff.deactivate") : t("staff.activate")}</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardBody>
      </Card>
      <Pager page={page} totalPages={totalPages} total={total} limit={limit} onPage={setPage} ofLabel={t("actions.of")} previousLabel={t("actions.previous")} nextLabel={t("actions.next")} />

      <DetailDrawer
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ""}
        subtitle={detail?.email}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("users.role"), value: detail ? roleLabel(detail.platformRole ?? "PLATFORM_ADMIN") : "—" },
          { label: t("actions.status"), value: detail ? (detail.isPlatformAdmin ? t("actions.active") : t("actions.inactive")) : "—" },
          { label: t("staff.created"), value: detail?.createdAt ? formatDateTime(detail.createdAt) : "—" },
        ]}
      />

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalContent>
          <ModalHeader>{t("staff.changeRole")}: {selected?.name}</ModalHeader>
          <ModalBody>
            <Select label={t("users.role")} selectedKeys={[role]} onSelectionChange={(k) => setRole(Array.from(k as Set<string>)[0] || "PLATFORM_ADMIN")}>
              {ROLES.map((r) => <SelectItem key={r}>{roleLabel(r)}</SelectItem>)}
            </Select>
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={onClose}>{t("actions.cancel")}</Button>
            <Button color="primary" isLoading={saving} onPress={saveRole}>{t("actions.save")}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
