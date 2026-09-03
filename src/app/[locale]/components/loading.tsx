export default function ComponentsLoading() {
  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-10">
        <div className="h-5 w-32 rounded-md bg-zinc-200" />

        <header className="max-w-3xl">
          <div className="mb-4 h-4 w-28 rounded-md bg-zinc-200" />
          <div className="h-12 w-72 max-w-full rounded-md bg-zinc-200" />
          <div className="mt-5 h-6 w-full max-w-2xl rounded-md bg-zinc-200" />
          <div className="mt-3 h-6 w-3/4 max-w-xl rounded-md bg-zinc-200" />
        </header>

        {[
          "Frames",
          "Moteurs",
          "Hélices",
          "Batteries",
          "ESC",
          "Contrôleurs de vol",
          "Récepteurs radio",
          "Émetteurs vidéo",
          "Modules GPS",
          "Buzzers",
          "Caméras FPV",
          "Antennes vidéo",
        ].map((section) => (
          <section key={section} className="flex flex-col gap-5">
            <header className="flex flex-col gap-2">
              <div className="h-8 w-36 rounded-md bg-zinc-200" />
              <div className="h-5 w-full max-w-2xl rounded-md bg-zinc-200" />
              <div className="h-4 w-40 rounded-md bg-zinc-200" />
            </header>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-md border border-zinc-200 bg-white"
                >
                  <div className="aspect-[16/9] bg-zinc-100" />
                  <div className="space-y-4 p-5">
                    <div className="h-4 w-24 rounded-md bg-zinc-200" />
                    <div className="h-6 w-3/4 rounded-md bg-zinc-200" />
                    <div className="h-16 rounded-md bg-zinc-100" />
                    <div className="grid grid-cols-2 gap-4">
                      <div className="h-12 rounded-md bg-zinc-100" />
                      <div className="h-12 rounded-md bg-zinc-100" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </section>
    </main>
  );
}
