"use client";

export default function BuilderError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-3xl flex-col justify-center gap-5">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          Configurateur FPV
        </p>
        <h1 className="text-4xl font-bold tracking-normal text-zinc-950">
          Impossible de charger le configurateur
        </h1>
        <p className="text-lg leading-8 text-zinc-700">
          Les composants nécessaires ne sont pas disponibles pour le moment.
          Réessaie dans quelques instants.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-2 inline-flex min-h-12 w-fit items-center justify-center rounded-md bg-zinc-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          Réessayer le chargement
        </button>
      </section>
    </main>
  );
}
