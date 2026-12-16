import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { actionLabel, categoryLabel } from "@/features/platform/design/labels";
import { formatDateTime } from "@/lib/utils";
import {
  Card,
  CardHeader,
  CardBody,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  Button,
  Chip,
  Spinner,
} from "@heroui/react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { PlatformService, type PlatformAuditEntry } from "@/features/platform/api/platform-api";

const DETAIL_KEYS: Record<string, string> = {
  count: "العدد",
  plan: "الخطة",
  planId: "الخطة",
  from: "من",
  to: "إلى",
  role: "الدور",
  status: "الحالة",
  previousStatus: "الحالة السابقة",
  newStatus: "الحالة الجديدة",
  module: "الوحدة",
  reason: "السبب",
  email: "البريد",
  companyId: "الشركة",
  action: "الإجراء",
};

/** The payload's details object, read as a short Arabic phrase. */
function detailsSummary(details?: Record<string, unknown> | null): string {
  if (!details) return "—";
  const parts = Object.entries(details)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${DETAIL_KEYS[k] ?? k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);
  return parts.length ? parts.join(" · ") : "—";
}

export default function PlatformAuditPage() {
  const { t } = useTranslation("platform");
  const [items, setItems] = useState<PlatformAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await PlatformService.listAuditLogs({ page: 1, limit: 100 });
      setItems(res);
    } catch (e) {
      setError(((e as any)?.data?.message ?? (e as any)?.message ?? String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="pf-page">
      <Card className="pf-card shadow-none">
        <CardHeader className="flex flex-col sm:flex-row justify-between gap-3 p-4">
          <div>
            <h1 className="pf-page__title">{t("audit.title")}</h1>
            <p className="pf-page__sub">{t("audit.description")}</p>
          </div>
          <Button size="sm" variant="flat" isIconOnly aria-label={t("actions.refresh")} onPress={load}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </CardHeader>
        <CardBody className="p-0 overflow-x-auto">
          {error && (
            <div className="flex items-center gap-3 p-4 text-danger">
              <AlertTriangle className="w-5 h-5" />
              <span className="text-sm flex-1">{error}</span>
              <Button size="sm" color="danger" variant="flat" onPress={load}>{t("actions.retry")}</Button>
            </div>
          )}
          <Table aria-label={t("audit.title")} shadow="none">
            <TableHeader>
              <TableColumn>{t("audit.timestamp")}</TableColumn>
              <TableColumn>{t("audit.action")}</TableColumn>
              <TableColumn>{t("audit.category")}</TableColumn>
              <TableColumn>{t("audit.actor")}</TableColumn>
              <TableColumn>{t("audit.target")}</TableColumn>
              <TableColumn>{t("audit.tenant")}</TableColumn>
              <TableColumn>{t("audit.details")}</TableColumn>
            </TableHeader>
            <TableBody
              emptyContent={loading ? t("actions.loading") : t("actions.noData")}
              isLoading={loading}
              loadingContent={<Spinner label={t("actions.loading")} />}
            >
              {items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs text-default-500">
                    {formatDateTime(a.timestamp)}
                  </TableCell>
                  <TableCell>
                    <span title={a.action}>
                      <Chip size="sm" variant="flat" color="primary">{actionLabel(a.action)}</Chip>
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">{categoryLabel(a.category)}</TableCell>
                  <TableCell className="text-xs">{a.actorEmail || a.actorId}</TableCell>
                  <TableCell className="text-xs font-mono" style={{ maxWidth: 150 }}>
                    <span dir="ltr" style={{ display: "block", maxWidth: 150, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "left" }}>
                      {a.targetEntity}{a.targetId ? ` \u00b7 ${a.targetId}` : ""}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs" style={{ maxWidth: 130 }}>
                    <span dir="ltr" style={{ display: "block", maxWidth: 130, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "left" }}>
                      {a.targetTenant || "\u2014"}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs" style={{ maxWidth: 190, overflow: "hidden" }} title={a.details && Object.keys(a.details).length ? JSON.stringify(a.details) : undefined}>
                    <span dir="ltr" className="block" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "left" }}>{detailsSummary(a.details)}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardBody>
      </Card>
    </div>
  );
}
