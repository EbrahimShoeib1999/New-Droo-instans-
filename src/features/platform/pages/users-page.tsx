import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { roleLabel, statusLabel } from "@/features/platform/design/labels";
import { PageHeader, KpiStrip, Pager, DetailDrawer, RefreshButton, ErrorBanner } from "@/features/platform/design/page-parts";
import {
  Card,
  CardBody,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Input,
  Button,
  Chip,
  Select,
  SelectItem,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Spinner,
} from "@heroui/react";
import { Search } from "lucide-react";
import type { UserRole } from "@/features/auth/types/auth.types";
import { PlatformService, type PlatformUser } from "@/features/platform/api/platform-api";

const ROLE_FILTERS: UserRole[] = [
  "platform_admin",
  "super_admin",
  "admin",
  "manager",
  "global_hr_manager",
  "employee",
  "viewer",
];

export default function PlatformUsersPage() {
  const { t } = useTranslation("platform");
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [selected, setSelected] = useState<PlatformUser | null>(null);
  const [detail, setDetail] = useState<PlatformUser | null>(null);
  const [editRole, setEditRole] = useState<UserRole>("employee");
  const [saving, setSaving] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Debounce the search box so we don't hit the API on every keystroke.
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await PlatformService.listUsersPage({
        page,
        limit,
        search: debouncedSearch || undefined,
        role: roleFilter === "ALL" ? undefined : roleFilter.toUpperCase(),
        status: statusFilter === "ALL" ? undefined : statusFilter.toUpperCase(),
      });
      setUsers(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, debouncedSearch, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const openEdit = (u: PlatformUser) => {
    setSelected(u);
    setEditRole((u.role.toLowerCase() as UserRole) ?? "employee");
    onOpen();
  };

  const saveRole = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      if (editRole.toLowerCase() !== selected.role.toLowerCase()) {
        await PlatformService.updateUserRole(selected.id, editRole.toUpperCase());
      }
      onClose();
      await load();
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (target: PlatformUser, newStatus: "active" | "suspended" | "disabled") => {
    const statusMap = { active: "ACTIVE", suspended: "SUSPENDED", disabled: "REMOVED" } as const;
    try {
      await PlatformService.updateUserStatus(target.id, statusMap[newStatus]);
      await load();
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    }
  };

  const complete = total <= limit;
  const kpis = [
    { key: "total", label: t("users.kpiTotal"), value: total, basis: t("users.kpiTotalBasis") },
    { key: "active", label: t("users.kpiActive"), value: complete ? users.filter((u) => u.status === "active").length : "—", basis: t("users.kpiActiveBasis") },
    { key: "suspended", label: t("users.kpiSuspended"), value: complete ? users.filter((u) => u.status !== "active").length : "—", basis: t("users.kpiSuspendedBasis") },
    { key: "admins", label: t("users.kpiAdmins"), value: complete ? users.filter((u) => u.isPlatformAdmin).length : "—", basis: t("users.kpiAdminsBasis") },
  ];

  return (
    <div className="pf-page">
      <PageHeader title={t("users.title")} sub={t("users.description")}>
        <Input
          size="sm"
          aria-label={t("actions.search")}
          placeholder={t("actions.search")}
          startContent={<Search className="w-4 h-4 text-default-400" />}
          value={search}
          onValueChange={setSearch}
          className="w-full sm:w-56"
        />
        <Select
          size="sm"
          className="w-40"
          label={t("users.role")}
          labelPlacement="outside"
          aria-label={t("users.role")}
          selectedKeys={[roleFilter]}
          onSelectionChange={(k) => {
            setRoleFilter(Array.from(k as Set<string>)[0] || "ALL");
            setPage(1);
          }}
        >
          {(["ALL", ...ROLE_FILTERS] as string[]).map((r) => {
            const label = r === "ALL" ? t("actions.all") : roleLabel(r);
            return <SelectItem key={r} textValue={label}>{label}</SelectItem>;
          })}
        </Select>
        <Select
          size="sm"
          className="w-36"
          label={t("users.accountStatus")}
          labelPlacement="outside"
          aria-label={t("users.accountStatus")}
          selectedKeys={[statusFilter]}
          onSelectionChange={(k) => {
            setStatusFilter(Array.from(k as Set<string>)[0] || "ALL");
            setPage(1);
          }}
        >
          <SelectItem key="ALL">{t("actions.all")}</SelectItem>
          <SelectItem key="active">{statusLabel("ACTIVE")}</SelectItem>
          <SelectItem key="suspended">{statusLabel("SUSPENDED")}</SelectItem>
        </Select>
        <RefreshButton onRefresh={() => void load()} loading={loading} label={t("actions.refresh")} />
      </PageHeader>

      <KpiStrip items={kpis} loading={loading && total === 0} />

      {error ? <ErrorBanner error={error} onRetry={() => void load()} retryLabel={t("actions.retry")} /> : null}

      <Card className="pf-card shadow-none">
        <CardBody className="p-0 overflow-x-auto">
          <Table aria-label={t("users.title")} shadow="none">
            <TableHeader>
              <TableColumn>{t("users.name")}</TableColumn>
              <TableColumn>{t("users.company")}</TableColumn>
              <TableColumn>{t("users.role")}</TableColumn>
              <TableColumn>{t("users.accountStatus")}</TableColumn>
              <TableColumn className="pf-num">{t("actions.actions")}</TableColumn>
            </TableHeader>
            <TableBody
              isLoading={loading}
              loadingContent={<Spinner label={t("actions.loading")} />}
              emptyContent={
                <div className="pf-empty">
                  <span className="pf-empty__title">{t("users.emptyTitle")}</span>
                  <span className="pf-empty__body">{t("users.emptyBody")}</span>
                </div>
              }
            >
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div style={{ fontWeight: "var(--pf-w-strong)" }}>{u.name}</div>
                    <div className="text-[11px]" style={{ color: "hsl(var(--pf-ink-3))" }}>{u.email}</div>
                  </TableCell>
                  <TableCell className="text-xs">{u.companyName || "—"}</TableCell>
                  <TableCell>
                    <Chip size="sm" variant="flat" color={u.isPlatformAdmin ? "danger" : "primary"}>
                      {roleLabel(u.role)}
                    </Chip>
                  </TableCell>
                  <TableCell>
                    <Chip size="sm" variant="flat" color={u.status === "active" ? "success" : "warning"}>
                      {statusLabel(u.status)}
                    </Chip>
                  </TableCell>
                  <TableCell className="pf-num">
                    <div className="flex items-center justify-end gap-2">
                      <Button size="sm" variant="light" color="default" onPress={() => setDetail(u)}>
                        {t("actions.view")}
                      </Button>
                      <Button size="sm" variant="bordered" color="default" onPress={() => openEdit(u)}>
                        {t("users.editRole")}
                      </Button>
                      {u.status === "active" ? (
                        <>
                          <Button size="sm" variant="light" color="default" onPress={() => void changeStatus(u, "suspended")}>
                            {t("users.suspend")}
                          </Button>
                          <Button size="sm" variant="light" color="danger" onPress={() => void changeStatus(u, "disabled")}>
                            {t("users.disable")}
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="flat" color="success" onPress={() => void changeStatus(u, "active")}>
                          {t("users.reactivate")}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardBody>
      </Card>

      <Pager
        page={page}
        totalPages={totalPages}
        total={total}
        limit={limit}
        onPage={setPage}
        ofLabel={t("actions.of")}
        previousLabel={t("actions.previous")}
        nextLabel={t("actions.next")}
      />

      <DetailDrawer
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail?.name ?? ""}
        subtitle={detail?.email}
        closeLabel={t("actions.close")}
        rows={[
          { label: t("users.company"), value: detail?.companyName || "—" },
          { label: t("users.role"), value: detail ? roleLabel(detail.role) : "—" },
          { label: t("users.accountStatus"), value: detail ? statusLabel(detail.status) : "—" },
          { label: t("users.kpiAdmins"), value: detail ? (detail.isPlatformAdmin ? t("actions.active") : t("actions.inactive")) : "—" },
        ]}
      />

      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalContent>
          <ModalHeader>{t("users.editRole")}: {selected?.name}</ModalHeader>
          <ModalBody>
            <Select
              label={t("users.role")}
              selectedKeys={[editRole]}
              onSelectionChange={(k) => setEditRole(Array.from(k as Set<string>)[0] as UserRole)}
            >
              {ROLE_FILTERS.filter((r) => r !== "platform_admin").map((r) => (
                <SelectItem key={r}>{roleLabel(r)}</SelectItem>
              ))}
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
