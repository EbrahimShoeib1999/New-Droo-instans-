import { useEffect, useRef } from "react";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import { store } from "@/app/store";
import { usersApi } from "@/features/users/api/users-api";
import { tasksApi } from "@/features/tasks/api/tasks-api";
import { projectsApi } from "@/features/projects/api/projects-api";
import { crmApi } from "@/features/crm/api/crm-api";
import { billingApi } from "@/features/billing/api/billing-api";
import { fireOnce } from "../api/automation-api";
import {
  overdueTaskAlerts,
  budgetThresholdAlert,
  invoiceDueAlerts,
} from "../lib/automation-predicates";
import type { Task } from "@/features/tasks/types/task.types";
import type { Invoice as BillingInvoice } from "@/features/billing/schemas/invoice";

const SCAN_INTERVAL_MS = 120_000;
const MANAGER_ROLES = ["super_admin", "admin", "manager", "owner"];

export function useAutomationScanner() {
  const { companyId } = useCompany();
  const userId = useAuthStore((s) => s.user?.id);
  const inFlightRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!companyId || !userId) return;

    const scan = async () => {
      try {
        const users = await store
          .dispatch(
            usersApi.endpoints.listUsers.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          )
          .unwrap();
        const managers = users
          .filter((u) => MANAGER_ROLES.includes(String(u.role).toLowerCase()))
          .map((u) => ({ id: u.id, role: String(u.role).toLowerCase() }));

        if (!inFlightRef.current.has("overdue-tasks")) {
          inFlightRef.current.add("overdue-tasks");
          try {
            const paginated = await store
              .dispatch(
                tasksApi.endpoints.listTasks.initiate(undefined, {
                  forceRefetch: true,
                  subscribe: false,
                }),
              )
              .unwrap();
            const tasks = (paginated.data ?? []).map((t) => ({
              ...t,
              status: String(t.status).toLowerCase(),
            })) as Task[];
            const overdueTasks = tasks.filter((t) => t.status !== "done");
            const alerts = overdueTaskAlerts(overdueTasks, managers);
            for (const alert of alerts) {
              await fireOnce({
                companyId,
                ruleId: "overdue_task_notify_pm",
                entityId: alert.entityId,
                period: "day",
                notifications: alert.notifications,
              });
            }
          } finally {
            inFlightRef.current.delete("overdue-tasks");
          }
        }

        if (!inFlightRef.current.has("budget-threshold")) {
          inFlightRef.current.add("budget-threshold");
          try {
            const projectsResponse = await store
              .dispatch(
                projectsApi.endpoints.listProjects.initiate(undefined, {
                  forceRefetch: true,
                  subscribe: false,
                }),
              )
              .unwrap();
            const projects = projectsResponse.data ?? [];
            const contractsResponse = await store
              .dispatch(
                crmApi.endpoints.listCrmContracts.initiate(companyId, {
                  forceRefetch: true,
                  subscribe: false,
                }),
              )
              .unwrap();
            const contracts = contractsResponse.data ?? [];
            const bills: Array<{ projectId?: string; approvalStatus?: string; grandTotal?: number }> = [];

            for (const project of projects) {
              const cid = (project as { contractId?: string }).contractId;
              if (!cid) continue;
              const contract = contracts.find((c) => c.id === cid);
              if (!contract) continue;
              const contractValue =
                (contract as unknown as { totalValue?: number; value?: number }).totalValue ??
                (contract as unknown as { totalValue?: number; value?: number }).value ??
                0;
              if (contractValue <= 0) continue;

              const totalApproved = bills
                .filter(
                  (b) => b.projectId === project.id && b.approvalStatus === "approved",
                )
                .reduce((sum, b) => sum + (b.grandTotal ?? 0), 0);

              const alert = budgetThresholdAlert(
                {
                  projectId: project.id,
                  totalApproved,
                  contractValue,
                  currency:
                    (project as { currency?: string }).currency ?? "SAR",
                },
                managers,
              );
              if (alert) {
                await fireOnce({
                  companyId,
                  ruleId: "budget_threshold",
                  entityId: alert.entityId,
                  period: "day",
                  notifications: alert.notifications,
                });
              }
            }
          } finally {
            inFlightRef.current.delete("budget-threshold");
          }
        }

        if (!inFlightRef.current.has("invoice-due")) {
          inFlightRef.current.add("invoice-due");
          try {
            const allInvoices = await store
              .dispatch(
                billingApi.endpoints.listInvoices.initiate(undefined, {
                  forceRefetch: true,
                  subscribe: false,
                }),
              )
              .unwrap();
            const invoices = allInvoices
              .map((inv) => ({
                ...inv,
                status: String(inv.status).toLowerCase(),
              }))
              .filter((inv) =>
                ["pending", "sent", "overdue"].includes(inv.status),
              ) as unknown as BillingInvoice[];
            const alerts = invoiceDueAlerts(invoices, managers, {
              warnWindow: 3,
            });
            for (const alert of alerts) {
              await fireOnce({
                companyId,
                ruleId: alert.ruleId,
                entityId: alert.entityId,
                period: "day",
                notifications: alert.notifications,
              });
            }
          } finally {
            inFlightRef.current.delete("invoice-due");
          }
        }
      } catch {
        return;
      }
    };

    void scan();
    const timer = window.setInterval(() => void scan(), SCAN_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [companyId, userId]);
}
