import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl flex-col justify-center gap-10">
        <div className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Configurateur FPV
          </p>
          <h1 className="text-5xl font-bold tracking-normal text-zinc-950 sm:text-6xl">
            ByFPV
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-zinc-700 sm:text-xl">
            ByFPV aide à construire une configuration de drone FPV compatible,
            claire et adaptée à tes besoins.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/builder"
            className="inline-flex min-h-12 items-center justify-center rounded-md bg-zinc-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
          >
            Commencer une configuration
          </Link>
          <Link
            href="/components"
            className="inline-flex min-h-12 items-center justify-center rounded-md border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-100"
          >
            Voir les composants
          </Link>
        </div>
      </section>
    </main>
  );
}
