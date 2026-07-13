export default function BuilderLoading() {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="h-5 w-32 rounded-md bg-zinc-200" />

        <header className="max-w-3xl">
          <div className="mb-4 h-4 w-36 rounded-md bg-zinc-200" />
          <div className="h-12 w-96 max-w-full rounded-md bg-zinc-200" />
          <div className="mt-5 h-6 w-full max-w-2xl rounded-md bg-zinc-200" />
          <div className="mt-3 h-6 w-3/4 max-w-xl rounded-md bg-zinc-200" />
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <div className="h-8 w-32 rounded-md bg-zinc-200" />
            <div className="mt-5 h-12 rounded-md bg-zinc-100" />
            <div className="mt-5 h-12 rounded-md bg-zinc-100" />
            <div className="mt-5 h-12 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
            <div className="mt-5 h-24 rounded-md bg-zinc-100" />
          </div>
          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <div className="h-8 w-28 rounded-md bg-zinc-200" />
            <div className="mt-5 h-20 rounded-md bg-zinc-100" />
            <div className="mt-5 h-20 rounded-md bg-zinc-100" />
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-12">
          {Array.from({ length: 12 }, (_, index) => (
            <div
              key={index}
              className="rounded-md border border-zinc-200 bg-white p-5"
            >
              <div className="h-6 w-40 rounded-md bg-zinc-200" />
              <div className="mt-4 h-4 w-32 rounded-md bg-zinc-100" />
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="h-12 rounded-md bg-zinc-100" />
                <div className="h-12 rounded-md bg-zinc-100" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
