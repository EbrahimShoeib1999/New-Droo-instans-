/** Arabic labels for the enums that reach the screen.
 *  An Arabic-first interface must never print a stored value like ACTIVE or
 *  SUPER_ADMIN: those are identifiers, not words a reader should see. */

const ROLES: Record<string, string> = {
  SUPER_ADMIN: "مدير عام أعلى",
  PLATFORM_ADMIN: "مدير المنصة",
  ADMIN: "مدير",
  MANAGER: "مشرف",
  GLOBAL_HR_MANAGER: "مدير الموارد البشرية",
  EMPLOYEE: "موظف",
  VIEWER: "مُطّلع",
  GENERAL_MANAGER: "مدير عام",
  OWNER: "مالك",
  SUPPORT: "الدعم",
  BILLING_ADMIN: "مدير الفواتير",
  OPERATIONS_ADMIN: "مدير العمليات",
  AUDITOR: "مُراجع",
};

const STATUSES: Record<string, string> = {
  ACTIVE: "نشط",
  INACTIVE: "غير نشط",
  SUSPENDED: "موقوف",
  ARCHIVED: "مؤرشف",
  PROVISIONING: "قيد التهيئة",
  PENDING_SETUP: "بانتظار الإعداد",
  PENDING: "معلّق",
  REMOVED: "محذوف",
  TRIALING: "تجريبي",
  EXPIRED: "منتهي",
  PAST_DUE: "متأخر السداد",
  CANCELLED: "ملغى",
  GRACE_PERIOD: "فترة سماح",
  COMPLETED: "مكتمل",
  FAILED: "فاشل",
  RUNNING: "قيد التشغيل",
  QUEUED: "في الانتظار",
  NOT_STARTED: "لم يبدأ",
  IN_PROGRESS: "قيد التنفيذ",
  BLOCKED: "متعطّل",
  HEALTHY: "سليم",
  CRITICAL: "حرج",
  // invoice lifecycle
  DRAFT: "مسودة",
  PENDING: "معلّقة",
  SENT: "مُرسلة",
  POSTED: "مُرحّلة",
  PAID: "مدفوعة",
  OVERDUE: "متأخرة",
  // trial lifecycle
  EXPIRING: "قاربت الانتهاء",
  CONVERTED: "محوّلة",
};

const INTERVALS: Record<string, string> = {
  MONTHLY: "شهري",
  YEARLY: "سنوي",
  ANNUAL: "سنوي",
  QUARTERLY: "ربع سنوي",
  WEEKLY: "أسبوعي",
};

export function intervalLabel(value?: string | null): string {
  if (!value) return "—";
  const key = value.toUpperCase().replace(/[\s-]+/g, "_");
  return INTERVALS[key] ?? key.replace(/_/g, " ").toLowerCase();
}

export function roleLabel(value?: string | null): string {
  if (!value) return "—";
  const key = value.toUpperCase().replace(/[\s-]+/g, "_");
  return ROLES[key] ?? value;
}

export function statusLabel(value?: string | null): string {
  if (!value) return "—";
  const key = value.toUpperCase().replace(/[\s-]+/g, "_");
  return STATUSES[key] ?? value;
}

const CATEGORIES: Record<string, string> = {
  PLATFORM_ADMIN: "إدارة المنصة",
  TENANT_LIFECYCLE: "دورة حياة المستأجر",
  ENTITLEMENT: "الاستحقاقات",
  SECURITY: "الأمان",
  OPERATIONS: "العمليات",
  SUBSCRIPTION: "الاشتراكات",
  BILLING: "الفواتير",
  MODULE: "الوحدات",
  SYSTEM: "النظام",
  TENANT: "المستأجر",
};

export function categoryLabel(value?: string | null): string {
  if (!value) return "—";
  const key = value.toUpperCase().replace(/[\s-]+/g, "_");
  return CATEGORIES[key] ?? value;
}

const ACTIONS: Record<string, string> = {
  COMPANY_LIST: "استعراض الشركات",
  COMPANY_VIEW: "عرض شركة",
  COMPANY_CREATED: "إنشاء شركة",
  COMPANY_PLAN_CHANGED: "تغيير خطة شركة",
  COMPANY_USAGE_VIEW: "عرض استخدام شركة",
  COMPANY_SUSPENDED: "إيقاف شركة",
  COMPANY_ACTIVATED: "تنشيط شركة",
  JOB_RUN: "تشغيل مهمة",
  MODULE_CATALOG_CREATED: "إضافة وحدة إلى الكتالوج",
  MODULE_CATALOG_UPDATED: "تعديل وحدة في الكتالوج",
  MODULE_CATALOG_DELETED: "حذف وحدة من الكتالوج",
  PLAN_CREATED: "إنشاء خطة",
  PLAN_UPDATED: "تعديل خطة",
  PLAN_DELETED: "حذف خطة",
  PLATFORM_NOTIFICATION_CREATED: "إرسال إشعار للمنصة",
  SESSION_REVOKED: "إبطال جلسة",
  STAFF_ROLE_CHANGED: "تغيير دور عضو",
  STAFF_CREATED: "إضافة عضو للمنصة",
  STAFF_REMOVED: "إزالة عضو من المنصة",
  IMPERSONATION: "انتحال هوية",
  IMPERSONATION_VIEW: "عرض سجل انتحال",
  USER_SUSPENDED: "إيقاف مستخدم",
  USER_ACTIVATED: "تنشيط مستخدم",
};

/** Audit action codes read as Arabic phrases; the raw code stays available to
 *  the caller so it can be kept in a tooltip and still be searchable. */
export function actionLabel(value?: string | null): string {
  if (!value) return "—";
  const key = value.toUpperCase().replace(/[\s-]+/g, "_");
  return ACTIONS[key] ?? key.replace(/_/g, " ").toLowerCase();
}

const JOB_NAMES: Record<string, string> = {
  stale_session_cleanup: "تنظيف الجلسات القديمة",
  trial_expiration: "إنهاء الفترات التجريبية",
  trial_expiration_processing: "معالجة انتهاء الفترات التجريبية",
  invoice_generation: "إصدار الفواتير",
  usage_rollup: "تجميع الاستخدام",
  notification_dispatch: "إرسال الإشعارات",
};

/** Backend job names arrive in English; known jobs get an Arabic name and an
 *  unknown one keeps its name rather than showing a blank. */
export function jobName(keyOrName?: string | null): string {
  if (!keyOrName) return "—";
  const key = keyOrName.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return JOB_NAMES[key] ?? keyOrName;
}
