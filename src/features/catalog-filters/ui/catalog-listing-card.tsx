"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export type ListingCardTone = "compatible" | "review" | "incompatible" | "neutral";

export type ListingCardVariant = {
  key: string;
  label: string;
  isDisplayed: boolean;
  /** Satisfait-elle les filtres actifs ? Sinon elle est grisée. */
  matchesFilters: boolean;
  /** Pastille de compatibilité (Builder), libellé lu par les lecteurs d'écran. */
  tone?: ListingCardTone;
  toneLabel?: string;
  onSelect: () => void;
};

const TONE_TEXT: Record<ListingCardTone, string> = {
  compatible: "text-[var(--byfpv-success)]",
  review: "text-amber-400",
  incompatible: "text-[var(--byfpv-danger)]",
  neutral: "text-[var(--byfpv-muted)]",
};
const TONE_DOT: Record<ListingCardTone, string> = {
  compatible: "bg-[var(--byfpv-success)]",
  review: "bg-amber-400",
  incompatible: "bg-[var(--byfpv-danger)]",
  neutral: "bg-[var(--byfpv-muted)]",
};

/** Carte d'un produit (fiche seule ou famille). Pour une famille : la
 * variante affichée, puis toutes les variantes en puces — un clic affiche
 * cette variante, une variante hors filtres est grisée. Prix, messages et
 * boutons sont fournis par la page (catalogue ou Builder). */
export function CatalogListingCard({
  headingId,
  brand,
  title,
  renderTitleLink,
  imageUrl,
  imageAlt,
  imagePlaceholder,
  familyName,
  displayedVariantLabel,
  specsLine,
  variants,
  status,
  messages,
  price,
  actions,
  details,
  isDimmed = false,
}: {
  headingId: string;
  brand: string;
  title: string;
  /** Lien du titre (Link localisé de la page) ; absent = titre seul. */
  renderTitleLink?: (title: string) => ReactNode;
  imageUrl: string | null;
  imageAlt: string;
  imagePlaceholder: string;
  /** Nom de famille ; null pour une fiche seule. */
  familyName: string | null;
  displayedVariantLabel: string | null;
  specsLine: string;
  variants: readonly ListingCardVariant[];
  status: { tone: ListingCardTone; label: string } | null;
  messages: readonly { text: string; tone: ListingCardTone }[];
  price: ReactNode;
  actions: ReactNode;
  details?: ReactNode;
  isDimmed?: boolean;
}) {
  const t = useTranslations("CatalogFilters.card");

  return (
    <article
      aria-labelledby={headingId}
      className={`flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 ${
        isDimmed ? "opacity-80" : ""
      }`}
    >
      <div className="flex gap-3">
        <div
          className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white bg-contain bg-center bg-no-repeat sm:h-24 sm:w-24"
          role={imageUrl ? "img" : undefined}
          aria-label={imageUrl ? imageAlt : undefined}
          style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : { background: "var(--byfpv-surface-raised)" }}
        >
          {imageUrl ? null : (
            <span className="flex h-full items-center justify-center px-1 text-center text-[10px] font-medium leading-tight text-[var(--byfpv-muted)]">
              {imagePlaceholder}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">{brand}</p>
              <h2 id={headingId} className="mt-0.5 break-words text-base font-bold leading-snug text-[var(--byfpv-text)]">
                {renderTitleLink ? renderTitleLink(title) : title}
              </h2>
            </div>
            {status ? (
              <span
                className={`shrink-0 rounded-full bg-[var(--byfpv-surface-raised)] px-2 py-1 text-[11px] font-semibold ${TONE_TEXT[status.tone]}`}
              >
                {status.label}
              </span>
            ) : null}
          </div>

          {familyName && displayedVariantLabel ? (
            <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
              {t("variantShown")} <strong className="font-semibold text-[var(--byfpv-text)]">{displayedVariantLabel}</strong>
            </p>
          ) : null}
          {specsLine ? <p className="mt-1 text-xs text-[var(--byfpv-muted)]">{specsLine}</p> : null}
          <div className="mt-2">{price}</div>
        </div>
      </div>

      {variants.length > 1 ? (
        <ul aria-label={t("variantsLabel", { name: familyName ?? title })} className="flex flex-wrap gap-1.5">
          {variants.map((variant) => {
            const details = [variant.toneLabel, variant.matchesFilters ? null : t("variantNoMatch")].filter(Boolean).join(", ");
            return (
              <li key={variant.key}>
                <button
                  type="button"
                  aria-pressed={variant.isDisplayed}
                  aria-label={details ? t("variantOption", { label: variant.label, details }) : undefined}
                  title={details || undefined}
                  onClick={variant.onSelect}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold transition-colors ${
                    variant.isDisplayed
                      ? "border-[var(--byfpv-accent)] bg-[color:var(--byfpv-accent)]/15 text-[var(--byfpv-text)]"
                      : "border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)]"
                  } ${variant.matchesFilters ? "" : "border-dashed opacity-50"}`}
                >
                  {variant.tone ? <span aria-hidden="true" className={`h-2 w-2 rounded-full ${TONE_DOT[variant.tone]}`} /> : null}
                  {variant.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {messages.length > 0 ? (
        <ul className="space-y-1 text-xs leading-5">
          {messages.map((message) => (
            <li key={message.text} className={`break-words ${message.tone === "neutral" ? "text-[var(--byfpv-muted)]" : TONE_TEXT[message.tone]}`}>
              {message.text}
            </li>
          ))}
        </ul>
      ) : null}

      {details}

      <div className="flex items-center gap-2 border-t border-[var(--byfpv-border)] pt-3">{actions}</div>
    </article>
  );
}
