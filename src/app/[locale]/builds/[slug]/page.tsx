import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../../i18n/navigation";
import { getLocalizedPathname } from "../../../../i18n/pathnames";
import { getLocalizedAlternatesForPaths } from "../../../../i18n/alternates";
import { buildShareMetadata } from "../../../share-card/share-metadata";
import { ComparatorMethodLink } from "../../../comparator-method-link";
import {
  OFFER_UNAVAILABLE_QUERY_KEY,
  OFFER_UNAVAILABLE_QUERY_VALUE,
} from "../../../out/offer/[offerId]/public-market-offer-redirect-handler";
import { createBuilderSharePath } from "../../builder/builder-selection-share";
import { createBuilderComponentDetailPath } from "../../builder/builder-component-detail";
import { CHECK_ID_CATEGORY_SLUGS } from "@/features/builder/builder-check-categories";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import {
  findReferenceBuildBySlug,
  getReferenceBuildPath,
  isReferenceBuildLocale,
  REFERENCE_BUILD_LOCALES,
  REFERENCE_BUILDS_INDEX_PATH,
  type ReferenceBuild,
  type ReferenceBuildLocale,
} from "@/features/reference-builds/reference-builds";
import type {
  ReferenceBuildEvaluation,
  ReferenceBuildLine,
} from "@/features/reference-builds/reference-build-health";
import { loadReferenceBuildEvaluation } from "../load-reference-build";

type Params = Promise<{ locale: string; slug: string }>;

function pathsByLocale(build: ReferenceBuild) {
  return Object.fromEntries(
    REFERENCE_BUILD_LOCALES.map((locale) => [locale, getReferenceBuildPath(build, locale)]),
  );
}

/** The build for this URL; a slug of the other language redirects (308) to
 * the visitor's language — a language switch keeps the path, slug included. */
function resolveBuild(locale: string, slug: string): { build: ReferenceBuild; locale: ReferenceBuildLocale } {
  const found = findReferenceBuildBySlug(decodeURIComponent(slug));
  if (!found || !isReferenceBuildLocale(locale)) notFound();
  if (found.locale !== locale) {
    permanentRedirect(getLocalizedPathname(locale, getReferenceBuildPath(found.build, locale)));
  }
  return { build: found.build, locale };
}

function formatDate(value: string, locale: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Paris" }).format(date);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const { build, locale } = resolveBuild(rawLocale, slug);
  const [t, tSite, { evaluation }] = await Promise.all([
    getTranslations({ locale, namespace: `ReferenceBuilds.builds.${build.id}` }),
    getTranslations({ locale, namespace: "SiteMeta" }),
    loadReferenceBuildEvaluation(build),
  ]);
  // A price in the title only while the live total proves it.
  const title =
    evaluation.titlePriceCeilingCents !== null
      ? t("titleUnderPrice", {
          price: formatComponentPrice(evaluation.titlePriceCeilingCents, locale).replace(/[.,]00(?=\s|$)/, ""),
        })
      : t("title");
  const path = getLocalizedPathname(locale, getReferenceBuildPath(build, locale));

  return {
    title: `${title} | ByFPV`,
    alternates: getLocalizedAlternatesForPaths(locale, pathsByLocale(build)),
    // Open Graph without any price: Reddit, Discord… cache the card, a price
    // in it would go stale (the image itself carries none either).
    ...buildShareMetadata({
      title: t("name"),
      description: t("description"),
      path,
      ogLocale: tSite("ogLocale"),
    }),
    description: t("description"),
  };
}

export default async function ReferenceBuildRoute({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale, slug } = await params;
  const { build, locale } = resolveBuild(rawLocale, slug);
  const [query, t, tBuild, tCategories, tPack, tMethod, { evaluation }] = await Promise.all([
    searchParams,
    getTranslations({ locale, namespace: "ReferenceBuilds.page" }),
    getTranslations({ locale, namespace: `ReferenceBuilds.builds.${build.id}` }),
    getTranslations({ locale, namespace: "Builder.categories" }),
    getTranslations({ locale, namespace: "OfferPack" }),
    getTranslations({ locale, namespace: "ComparatorMethod" }),
    loadReferenceBuildEvaluation(build),
  ]);
  const pagePath = getLocalizedPathname(locale, getReferenceBuildPath(build, locale));
  const offerUnavailable = query[OFFER_UNAVAILABLE_QUERY_KEY] === OFFER_UNAVAILABLE_QUERY_VALUE;
  const builderPath = createBuilderSharePath(evaluation.selection);
  const statusMessage =
    evaluation.status === "healthy"
      ? t("statusHealthy")
      : evaluation.status === "partial-price"
        ? t("statusPartial")
        : t("statusUnderReview");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
            <Link href={REFERENCE_BUILDS_INDEX_PATH} className="hover:underline">
              {t("eyebrow")}
            </Link>
          </p>
          <h1 className="mt-2 break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {tBuild("h1")}
          </h1>
          <p className="mt-4 text-base leading-7 text-[var(--byfpv-text)]">{tBuild("intro")}</p>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("notIncluded")} {t("reviewedOn", { date: formatDate(build.reviewedAt, locale) })}
          </p>
        </header>

        {offerUnavailable ? (
          <p role="status" className="rounded-md border border-amber-500/40 bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold leading-6 text-amber-300">
            {t("offerUnavailableNotice")}
          </p>
        ) : null}

        <p
          role="status"
          data-reference-build-status={evaluation.status}
          className={`rounded-md border p-3 text-sm font-semibold leading-6 ${
            evaluation.status === "healthy"
              ? "border-[var(--byfpv-border)] text-[var(--byfpv-text)]"
              : "border-amber-500/40 text-amber-300"
          } bg-[var(--byfpv-surface-raised)]`}
        >
          {statusMessage}
        </p>

        <section className="grid gap-4 sm:grid-cols-2">
          <PricePanel evaluation={evaluation} locale={locale} t={t} />
          <article className="byfpv-builder-panel p-5">
            <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">{t("compatibility")}</h2>
            <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
              {t("compatibilityVerdict", {
                compatible: evaluation.compatibleCheckCount,
                total: evaluation.checkCount,
              })}
            </p>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-[var(--byfpv-muted)]">{t("checksDetails")}</summary>
              <ul className="mt-2 space-y-1 text-[var(--byfpv-muted)]">
                {evaluation.result.compatibilityChecks.map((check) => (
                  <li key={check.id}>
                    {check.compatibilityStatus === "compatible" ? "✓" : "✗"}{" "}
                    {(CHECK_ID_CATEGORY_SLUGS[check.id] ?? []).map((category) => tCategories(category)).join(" - ") ||
                      check.label}
                  </li>
                ))}
              </ul>
            </details>
          </article>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">{t("components")}</h2>
          <p className="mt-2">
            <ComparatorMethodLink label={tMethod("linkLabel")} />
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {evaluation.lines.map((entry) => (
              <ReferenceBuildLineCard
                key={entry.line.slug}
                entry={entry}
                locale={locale}
                pagePath={pagePath}
                category={tCategories(entry.line.slug)}
                t={t}
                tPack={tPack}
              />
            ))}
          </div>
        </section>

        <section className="max-w-3xl">
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">{t("why")}</h2>
          {tBuild("why")
            .split("\n\n")
            .map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-3 text-base leading-7 text-[var(--byfpv-text)]">
                {paragraph}
              </p>
            ))}
        </section>

        {builderPath ? (
          <section className="byfpv-builder-panel max-w-3xl p-5">
            <Link href={builderPath} className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-5 text-sm">
              {t("openInBuilder")}
            </Link>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{t("openInBuilderNotice")}</p>
          </section>
        ) : null}

        <p>
          <Link href={REFERENCE_BUILDS_INDEX_PATH} className="text-sm font-semibold text-[var(--byfpv-accent-text)] hover:underline">
            {t("allBuilds")}
          </Link>
        </p>
      </section>
    </main>
  );
}

type PageTranslator = Awaited<ReturnType<typeof getTranslations<"ReferenceBuilds.page">>>;
type PackTranslator = Awaited<ReturnType<typeof getTranslations<"OfferPack">>>;

function PricePanel({
  evaluation,
  locale,
  t,
}: {
  evaluation: ReferenceBuildEvaluation;
  locale: string;
  t: PageTranslator;
}) {
  if (evaluation.totalCents !== null) {
    return (
      <article className="byfpv-builder-panel p-5">
        <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">{t("total")}</h2>
        <p className="mt-3 text-2xl font-bold text-[var(--byfpv-text)]">
          {formatComponentPrice(evaluation.totalCents, locale)}
        </p>
        <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">{t("totalNotice")}</p>
      </article>
    );
  }

  // Never a total that isn't one: a partial subtotal, said as such, and
  // nothing at all while the build is under review.
  if (evaluation.status === "under-review") {
    return (
      <article className="byfpv-builder-panel p-5">
        <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">{t("total")}</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{t("statusUnderReview")}</p>
      </article>
    );
  }

  return (
    <article className="byfpv-builder-panel p-5">
      <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
        {t("partialSubtotal", {
          priced: evaluation.partialSubtotal.pricedCount,
          required: evaluation.partialSubtotal.requiredCount,
        })}
      </h2>
      <p className="mt-3 text-lg font-semibold text-[var(--byfpv-text)]">
        {formatComponentPrice(evaluation.partialSubtotal.cents, locale)}
      </p>
      <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">{t("partialSubtotalNotice")}</p>
    </article>
  );
}

function ReferenceBuildLineCard({
  entry,
  locale,
  pagePath,
  category,
  t,
  tPack,
}: {
  entry: ReferenceBuildLine;
  locale: string;
  pagePath: string;
  category: string;
  t: PageTranslator;
  tPack: PackTranslator;
}) {
  const { line, offer, state, offerPath } = entry;
  const detailPath =
    line.slug === "fc-esc-stack"
      ? `/builder/components/fc-esc-stack/${encodeURIComponent(line.componentSlug)}`
      : createBuilderComponentDetailPath(line.slug, line.componentSlug);
  const price =
    state === "ok" || state === "no-link"
      ? line.subtotalPriceCents === null
        ? null
        : formatComponentPrice(line.subtotalPriceCents, locale)
      : null;
  const note =
    state === "stale"
      ? t("lineStale", { date: formatDate(offer?.observedAt ?? offer?.updatedAt ?? "", locale) })
      : state === "no-offer"
        ? t("lineNoOffer")
        : state === "no-link"
          ? t("lineNoLink")
          : state === "unverified-pack"
            ? tPack("unverified")
            : line.purchase?.kind === "packs"
              ? tPack("toBuy", {
                  packCount: line.purchase.packCount,
                  packUnitCount: line.purchase.packUnitCount,
                })
              : line.quantity > 1
                ? `× ${line.quantity}`
                : null;

  return (
    <article className="byfpv-builder-panel flex flex-col p-5" data-reference-build-line-state={state}>
      <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
        {category}
        {entry.optional ? ` · ${t("optional")}` : ""}
      </p>
      <h3 className="mt-1 break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
        {line.brand} — {line.model}
      </h3>
      {price ? <p className="mt-3 text-lg font-semibold text-[var(--byfpv-text)]">{price}</p> : null}
      {note ? <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">{note}</p> : null}
      <div className="mt-auto flex flex-wrap gap-3 pt-4">
        {detailPath ? (
          <Link href={detailPath} className="text-sm font-semibold text-[var(--byfpv-accent-text)] hover:underline">
            {t("viewDetails")}
          </Link>
        ) : null}
        {offerPath ? (
          // Native <a>: /out/offer lives outside [locale]. ?from= brings the
          // visitor back here if the offer vanished since this render.
          <a
            href={`${offerPath}?from=${encodeURIComponent(pagePath)}`}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            {t("viewOffer")}
          </a>
        ) : null}
      </div>
    </article>
  );
}
