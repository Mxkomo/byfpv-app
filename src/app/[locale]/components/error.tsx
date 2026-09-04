"use client";

import { useTranslations } from "next-intl";

export default function ComponentsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Components");
  const tError = useTranslations("Builder.error");

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-3xl flex-col justify-center gap-5">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          {t("kicker")}
        </p>
        <h1 className="text-4xl font-bold tracking-normal text-zinc-950">
          {t("error.title")}
        </h1>
        <p className="text-lg leading-8 text-zinc-700">
          {t("error.body")}
        </p>
        <button
          type="button"
          onClick={reset}
          className="byfpv-accent-button mt-2 inline-flex min-h-12 w-fit items-center justify-center px-5 py-3 text-sm"
        >
          {tError("retry")}
        </button>
      </section>
    </main>
  );
}
