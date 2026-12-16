import { store } from "@/app/store";
import { usersApi } from "@/features/users/api/users-api";
import { fireOnce } from "../api/automation-api";
import {
  billReviewNeededAlert,
  billStatusChangedAlert,
  unitStatusChangedAlert,
} from "../lib/automation-predicates";
import type { Bill } from "@/features/billing/schemas/bill";
import type { ProjectUnit, UnitStatus } from "@/features/projects/types/unit.types";

const REVIEW_ROLES = ["super_admin", "admin", "manager"];

async function getCompanyUsers(_companyId: string, roles?: string[]) {
  const users = await store
    .dispatch(
      usersApi.endpoints.listUsers.initiate(undefined, {
        forceRefetch: true,
        subscribe: false,
      }),
    )
    .unwrap();
  if (roles && roles.length > 0) {
    return users
      .filter((u) => roles.includes(String(u.role).toLowerCase()))
      .map((u) => ({ id: u.id }));
  }
  return users.map((u) => ({ id: u.id }));
}

export async function onBillCreated(companyId: string, bill: Bill): Promise<void> {
  try {
    const recipients = await getCompanyUsers(companyId, REVIEW_ROLES);
    const alert = billReviewNeededAlert(bill, recipients);
    if (!alert) return;
    await fireOnce({
      companyId,
      ruleId: "bill_review_needed",
      entityId: alert.entityId,
      period: "once",
      notifications: alert.notifications,
    });
  } catch {
    return;
  }
}

export async function onBillApprovalChanged(
  companyId: string,
  bill: Bill,
  previousApproval: string | undefined,
): Promise<void> {
  try {
    const recipients = await getCompanyUsers(companyId);
    const alert = billStatusChangedAlert(bill, previousApproval, recipients);
    if (!alert) return;
    await fireOnce({
      companyId,
      ruleId: "bill_status_changed",
      entityId: alert.entityId,
      period: "hour",
      notifications: alert.notifications,
    });
  } catch {
    return;
  }
}

export async function onUnitStatusChanged(
  companyId: string,
  unit: ProjectUnit,
  from: UnitStatus,
  to: UnitStatus,
): Promise<void> {
  try {
    const recipients = await getCompanyUsers(companyId, REVIEW_ROLES);
    const alert = unitStatusChangedAlert(unit, from, to, recipients);
    if (!alert) return;
    await fireOnce({
      companyId,
      ruleId: "unit_status_changed",
      entityId: alert.entityId,
      period: "hour",
      notifications: alert.notifications,
    });
  } catch {
    return;
  }
}
