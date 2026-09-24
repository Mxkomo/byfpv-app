import type { ReactNode } from "react";
import type { ReviewStatus } from "@/server/provider-product-review/provider-product-review-types";
import { getReviewStatusLabel } from "./provider-product-review-ui";

type ReviewTone = "neutral" | "accent" | "success" | "danger" | "warning";

const TONE_CLASSES: Record<ReviewTone, string> = {
  neutral:
    "border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-muted)]",
  accent:
    "border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 text-[var(--byfpv-accent-text)]",
  success:
    "border-[color:var(--byfpv-success)]/40 bg-[color:var(--byfpv-success)]/10 text-[var(--byfpv-success)]",
  danger:
    "border-[color:var(--byfpv-danger)]/40 bg-[color:var(--byfpv-danger)]/10 text-[var(--byfpv-danger)]",
  warning:
    "border-amber-400/40 bg-amber-400/10 text-amber-300",
};

export function ReviewPanel({
  children,
  className = "",
  as: Component = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "article" | "aside" | "section";
}) {
  return (
    <Component
      className={`min-w-0 rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 sm:p-6 ${className}`}
    >
      {children}
    </Component>
  );
}

export function ReviewBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: ReviewTone;
}) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full border px-3 py-1 text-xs font-bold ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const tone =
    status === "approved"
      ? "success"
      : status === "rejected"
        ? "danger"
        : "accent";

  return (
    <ReviewBadge tone={tone}>
      <span data-review-status={status}>{getReviewStatusLabel(status)}</span>
    </ReviewBadge>
  );
}

export function ReviewMetric({
  label,
  value,
  emphasized = false,
}: {
  label: string;
  value: ReactNode;
  emphasized?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-[var(--byfpv-surface-raised)] p-4">
      <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--byfpv-muted)]">
        {label}
      </dt>
      <dd
        className={`mt-2 break-words font-semibold text-[var(--byfpv-text)] ${
          emphasized ? "text-xl" : "text-sm"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export function ReviewSectionHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-2xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 text-sm leading-6 text-[var(--byfpv-muted)]">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function ReviewProductMedia({
  imageUrl,
  title,
  className = "",
}: {
  imageUrl: string | null;
  title: string;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-64 items-center justify-center overflow-hidden rounded-2xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] ${className}`}
    >
      {imageUrl ? (
        <div
          role="img"
          aria-label={`Image du produit ${title}`}
          className="h-full min-h-64 w-full bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${imageUrl})` }}
        />
      ) : (
        <p className="px-6 text-center text-sm font-semibold text-[var(--byfpv-muted)]">
          Aucune image disponible
        </p>
      )}
    </div>
  );
}

export function ReviewEmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5 text-sm font-semibold text-[var(--byfpv-muted)]">
      {children}
    </p>
  );
}
