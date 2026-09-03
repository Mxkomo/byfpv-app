import { Link } from "../../../../../../i18n/navigation";

export default function BuilderComponentDetailNotFound() {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-3xl flex-col gap-5">
        <h1 className="break-words text-4xl font-bold tracking-normal text-zinc-950">
          Composant introuvable
        </h1>
        <p className="text-base leading-7 text-zinc-700">
          Ce composant n’existe pas ou n’est plus disponible.
        </p>
        <Link
          href="/builder"
          className="inline-flex w-fit min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
        >
          Retour au builder
        </Link>
      </section>
    </main>
  );
}
