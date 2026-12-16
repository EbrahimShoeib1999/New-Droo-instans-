import type { ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** The shared furniture every platform screen is built from: one header, one KPI
 *  strip, one table card with one footer, one empty state, one drawer. Screens
 *  compose these instead of each inventing its own spacing and pagination. */

export function PageHeader({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="pf-page__title">{title}</h1>
        {sub ? <p className="pf-page__sub">{sub}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

export function KpiStrip({
  items,
  loading,
}: {
  items: Array<{ key: string; label: string; value: ReactNode; basis?: string }>;
  loading?: boolean;
}) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((kpi) => (
        <div key={kpi.key} className="pf-kpi">
          <span className="pf-kpi__label">{kpi.label}</span>
          <div className="pf-kpi__row">
            <span className="pf-kpi__value">{loading ? "—" : kpi.value}</span>
          </div>
          {kpi.basis ? <span className="pf-kpi__basis">{kpi.basis}</span> : null}
        </div>
      ))}
    </section>
  );
}

export function ErrorBanner({
  error,
  onRetry,
  retryLabel,
}: {
  error: string;
  onRetry: () => void;
  retryLabel: string;
}) {
  return (
    <div className="pf-card flex items-center gap-3 p-4" style={{ borderColor: "hsl(0 65% 48% / 0.4)" }}>
      <AlertTriangle className="h-5 w-5 shrink-0" style={{ color: "hsl(0 65% 48%)" }} />
      <span className="flex-1 text-sm">{error}</span>
      <button type="button" className="pf-btn" onClick={onRetry}>{retryLabel}</button>
    </div>
  );
}

export function RefreshButton({
  onRefresh,
  loading,
  label,
}: {
  onRefresh: () => void;
  loading?: boolean;
  label: string;
}) {
  return (
    <button type="button" className="pf-btn" onClick={onRefresh} disabled={loading} aria-label={label}>
      <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
    </button>
  );
}

export function SectionCard({
  title,
  count,
  children,
  footer,
}: {
  title: string;
  count?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="pf-card overflow-hidden">
      <div className="pf-card__head">
        <span className="pf-section-title">{title}</span>
        {count ? <span className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>{count}</span> : null}
      </div>
      <div className="max-h-[560px] overflow-auto">{children}</div>
      {footer}
    </section>
  );
}

export function EmptyRow({
  colSpan,
  title,
  body,
  action,
}: {
  colSpan: number;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <div className="pf-empty">
          <span className="pf-empty__title">{title}</span>
          <span className="pf-empty__body">{body}</span>
          {action ? <div className="mt-2">{action}</div> : null}
        </div>
      </td>
    </tr>
  );
}

export function Pager({
  page,
  totalPages,
  total,
  limit,
  onPage,
  ofLabel,
  previousLabel,
  nextLabel,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
  ofLabel: string;
  previousLabel: string;
  nextLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t p-3" style={{ borderColor: "hsl(var(--pf-line))" }}>
      <span className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>
        {total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)} {ofLabel} {total}
      </span>
      <div className="flex items-center gap-2">
        <button type="button" className="pf-btn h-8" onClick={() => onPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label={previousLabel}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs tabular-nums">{page} / {totalPages}</span>
        <button type="button" className="pf-btn h-8" onClick={() => onPage(Math.min(totalPages, page + 1))} disabled={page >= totalPages} aria-label={nextLabel}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** A read-only detail panel: every field of the row, formatted, no new endpoint. */
export function DetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  rows,
  closeLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  rows: Array<{ label: string; value: ReactNode }>;
  closeLabel: string;
  children?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside
        className="absolute inset-y-0 end-0 w-full max-w-md overflow-y-auto p-5"
        style={{ background: "hsl(var(--pf-canvas, 0 0% 100%))", borderInlineStart: "1px solid hsl(var(--pf-line))", boxShadow: "var(--pf-shadow-lg, 0 10px 30px rgb(0 0 0 / 0.12))" }}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base" style={{ fontWeight: "var(--pf-w-strong)" }}>{title}</h2>
            {subtitle ? <p className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>{subtitle}</p> : null}
          </div>
          <button type="button" className="pf-btn h-8" onClick={onClose} aria-label={closeLabel}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <dl className="space-y-3">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-3 border-b pb-2" style={{ borderColor: "hsl(var(--pf-line))" }}>
              <dt className="text-xs" style={{ color: "hsl(var(--pf-ink-3))" }}>{r.label}</dt>
              <dd className="text-xs" style={{ fontWeight: "var(--pf-w-medium, 500)", textAlign: "end" }}>{r.value}</dd>
            </div>
          ))}
        </dl>
        {children}
      </aside>
    </div>
  );
}
