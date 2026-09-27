import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../i18n/navigation";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import { BuilderComparisonToggle } from "../builder/builder-comparison-entrypoints";
import type { BuilderComparisonProduct } from "../builder/builder-comparison-selection";

export type CatalogCardSpec = { label: string; value: string };

function CatalogDetailLink({ href }: { href: string | null }) {
  const t = useTranslations("CatalogComponentCard");

  return (
    <Link
      href={href ?? "#"}
      className="flex min-h-10 flex-1 items-center justify-center rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
    >
      {t("viewDetails")}
    </Link>
  );
}

function CatalogCardImage({
  imageUrl,
  label,
}: {
  imageUrl: string | null;
  label: string;
}) {
  const t = useTranslations("CatalogComponentCard");

  return (
    <div
      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--byfpv-bg)] bg-cover bg-center"
      role={imageUrl ? "img" : undefined}
      aria-label={imageUrl ? label : undefined}
      style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : {}}
    >
      {imageUrl ? (
        <span className="sr-only">{label}</span>
      ) : (
        <span className="flex h-full items-center justify-center px-1 text-center text-[10px] font-medium leading-tight text-[var(--byfpv-muted)]">
          {t("imageComingSoon")}
        </span>
      )}
    </div>
  );
}

export function CatalogComponentCard({
  categoryLabel,
  brand,
  model,
  imageUrl,
  imageLabel,
  priceCents,
  isListingPrice,
  specs,
  detailHref,
  comparisonProduct,
}: {
  categoryLabel?: string;
  brand: string;
  model: string;
  imageUrl: string | null;
  imageLabel: string;
  priceCents: number | null;
  isListingPrice: boolean;
  specs: CatalogCardSpec[];
  detailHref: string | null;
  comparisonProduct?: BuilderComparisonProduct;
}) {
  const locale = useLocale();
  const t = useTranslations("CatalogComponentCard");

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4">
      <div className="flex gap-3">
        <CatalogCardImage imageUrl={imageUrl} label={imageLabel} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
            {categoryLabel ? `${categoryLabel} · ${brand}` : brand}
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-base font-bold text-[var(--byfpv-text)]">
            {model}
          </h3>

          <div className="mt-2 flex items-baseline gap-2">
            {priceCents === null ? (
              <span className="text-lg font-bold text-[var(--byfpv-muted)]">—</span>
            ) : (
              <span className="text-lg font-bold text-[var(--byfpv-accent-text)]">
                {formatComponentPrice(priceCents, locale)}
              </span>
            )}
          </div>
          {isListingPrice ? (
            <p className="text-xs text-[var(--byfpv-muted)]">{t("listingPrice")}</p>
          ) : null}
        </div>
      </div>

      {specs.length > 0 ? (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[var(--byfpv-border)] pt-3 text-xs">
          {specs.map((spec) => (
            <div key={spec.label} className="min-w-0">
              <dt className="truncate text-[var(--byfpv-muted)]">{spec.label}</dt>
              <dd className="truncate font-semibold text-[var(--byfpv-text)]">
                {spec.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="flex items-center gap-2">
        <CatalogDetailLink href={detailHref} />
        {comparisonProduct ? (
          <BuilderComparisonToggle compact product={comparisonProduct} />
        ) : null}
      </div>
    </article>
  );
}
