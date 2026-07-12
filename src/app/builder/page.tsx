import Link from "next/link";

export default function BuilderPage() {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-3xl flex-col justify-center gap-5">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          Retour à l’accueil
        </Link>
        <h1 className="text-4xl font-bold tracking-normal text-zinc-950">
          Configurateur
        </h1>
        <p className="text-lg leading-8 text-zinc-700">
          Le configurateur de drone FPV est en construction.
        </p>
      </section>
    </main>
  );
}
