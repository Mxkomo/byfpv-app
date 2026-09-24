import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import Link from "next/link";
import { getLocalizedPathname } from "../i18n/pathnames";

export const metadata: Metadata = {
  title: "Page introuvable | ByFPV",
  description: "Cette page n’existe pas ou a été déplacée.",
};

export default async function NotFound() {
  const locale = await getLocale();

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 text-center">
        <p
          aria-hidden="true"
          className="text-8xl font-bold tracking-normal text-[var(--byfpv-accent-text)] sm:text-9xl"
        >
          404
        </p>
        <div>
          <h1 className="text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            404 — Page introuvable
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-[var(--byfpv-muted)] sm:text-xl">
            Cette page n’existe pas ou a été déplacée.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href={getLocalizedPathname(locale, "/")}
            className="byfpv-accent-button inline-flex min-h-12 items-center justify-center px-6 py-3 text-sm"
          >
            Retour à l’accueil
          </Link>
          <Link
            href={getLocalizedPathname(locale, "/components")}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--byfpv-text)] px-6 py-3 text-sm font-semibold text-[var(--byfpv-text)] transition-colors hover:bg-[var(--byfpv-surface-raised)]"
          >
            Voir le catalogue
          </Link>
        </div>
      </section>
    </main>
  );
}
