import { getTranslations } from "next-intl/server";

export default async function BuilderLoading() {
  const t = await getTranslations("Builder.loading");

  return (
    <main className="byfpv-builder-page min-h-screen px-5 py-8 sm:px-8">
      <section
        className="byfpv-builder-container flex flex-col gap-8"
        aria-busy="true"
        aria-label={t("ariaLabel")}
      >
        <header className="max-w-3xl">
          <p role="status" className="text-[var(--byfpv-muted)]">
            {t("status")}
          </p>
          <div className="mt-5 h-12 w-96 max-w-full rounded-md bg-[var(--byfpv-surface-raised)]" />
          <div className="mt-5 h-6 w-full max-w-2xl rounded-md bg-[var(--byfpv-surface-raised)]" />
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 13 }, (_, index) => (
            <div
              key={index}
              className="byfpv-builder-card p-5"
            >
              <div className="h-4 w-20 rounded-md bg-[var(--byfpv-surface-raised)]" />
              <div className="mt-3 h-6 w-40 rounded-md bg-[var(--byfpv-surface-raised)]" />
              <div className="mt-5 h-4 w-full rounded-md bg-[var(--byfpv-surface-raised)]" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
