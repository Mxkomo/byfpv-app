// Squelette commun à l'accueil du catalogue et aux pages de catégorie :
// un titre, puis une grille de cartes.
export default function ComponentsLoading() {
  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-10">
        <div className="h-5 w-32 rounded-md bg-zinc-200" />

        <header className="max-w-3xl">
          <div className="mb-4 h-4 w-28 rounded-md bg-zinc-200" />
          <div className="h-12 w-72 max-w-full rounded-md bg-zinc-200" />
          <div className="mt-5 h-6 w-full max-w-2xl rounded-md bg-zinc-200" />
          <div className="mt-3 h-6 w-3/4 max-w-xl rounded-md bg-zinc-200" />
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5">
              <div className="h-6 w-1/2 rounded-md bg-zinc-200" />
              <div className="h-4 w-full rounded-md bg-zinc-100" />
              <div className="h-4 w-3/4 rounded-md bg-zinc-100" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
