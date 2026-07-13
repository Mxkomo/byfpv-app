export default function BuilderLoading() {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <div className="mb-4 h-4 w-36 rounded-md bg-zinc-200" />
          <div className="h-12 w-96 max-w-full rounded-md bg-zinc-200" />
          <div className="mt-5 h-6 w-full max-w-2xl rounded-md bg-zinc-200" />
          <div className="mt-3 h-6 w-3/4 max-w-xl rounded-md bg-zinc-200" />
          <div className="mt-6 h-10 w-64 max-w-full rounded-md bg-zinc-100" />
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 12 }, (_, index) => (
            <div
              key={index}
              className="rounded-md border border-zinc-200 bg-white p-5"
            >
              <div className="h-4 w-20 rounded-md bg-zinc-100" />
              <div className="mt-3 h-6 w-40 rounded-md bg-zinc-200" />
              <div className="mt-5 h-4 w-full rounded-md bg-zinc-100" />
              <div className="mt-2 h-4 w-2/3 rounded-md bg-zinc-100" />
              <div className="mt-5 h-10 w-32 rounded-md bg-zinc-200" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
