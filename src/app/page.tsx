import Image from "next/image";
import Link from "next/link";
import byfpvIcon from "./logos/ByFPV_logo_white2.png";

export default function Home() {
  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 text-center">
        <Image
          src={byfpvIcon}
          alt="ByFPV"
          priority
          className="h-32 w-32 sm:h-40 sm:w-40"
        />
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
            Configurateur FPV
          </p>
          <h1 className="text-5xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-6xl">
            Construis ton drone FPV
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-[var(--byfpv-muted)] sm:text-xl">
            Choisis tes composants, on vérifie qu’ils matchent. Fini les
            surprises à la réception.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/builder"
            className="byfpv-accent-button inline-flex min-h-12 items-center justify-center px-6 py-3 text-sm"
          >
            Commencer une configuration
          </Link>
          <Link
            href="/components"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--byfpv-text)] px-6 py-3 text-sm font-semibold text-[var(--byfpv-text)] transition-colors hover:bg-[var(--byfpv-surface-raised)]"
          >
            Voir les composants
          </Link>
        </div>
      </section>
    </main>
  );
}
