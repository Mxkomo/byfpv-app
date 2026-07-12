import Link from "next/link";
import { getFrames, type CatalogFrame } from "@/features/catalog/get-frames";

function formatList(values: string[] | number[], unit?: string) {
  return values.map((value) => `${value}${unit ? ` ${unit}` : ""}`).join(", ");
}

function formatFrameCount(count: number) {
  return `${count} ${count === 1 ? "frame disponible" : "frames disponibles"}`;
}

function FrameCard({ frame }: { frame: CatalogFrame }) {
  const specifications = frame.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={frame.imageUrl ? "img" : undefined}
        aria-label={
          frame.imageUrl ? `Frame ${frame.brand} ${frame.model}` : undefined
        }
        style={
          frame.imageUrl ? { backgroundImage: `url(${frame.imageUrl})` } : {}
        }
      >
        {frame.imageUrl ? (
          <span className="sr-only">Image de la frame</span>
        ) : (
          "Image à venir"
        )}
      </div>

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">{frame.brand}</p>
          <h2 className="mt-1 text-xl font-bold tracking-normal text-zinc-950">
            {frame.model}
          </h2>
        </header>

        <p className="text-sm leading-6 text-zinc-700">
          {frame.description ?? "Description à venir."}
        </p>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Empattement</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.wheelbase_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Hélices max.</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.max_prop_size_inches} pouces
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids frame</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.frame_weight_grams} g
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Format</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.frame_format}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Montage moteurs</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatList(specifications.motor_mount_patterns_mm, "mm")}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Montage stack</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatList(specifications.stack_mount_patterns_mm, "mm")}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Largeurs caméra</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatList(specifications.camera_widths_mm, "mm")}
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

export default async function ComponentsPage() {
  const frames = await getFrames();

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          Retour à l’accueil
        </Link>

        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Catalogue FPV
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Frames disponibles
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Consulte les premiers châssis de démonstration pour préparer une
            configuration de drone FPV compatible.
          </p>
          <p className="mt-4 text-sm font-semibold text-zinc-600">
            {formatFrameCount(frames.length)}
          </p>
        </header>

        {frames.length === 0 ? (
          <div className="rounded-md border border-zinc-200 bg-white p-6">
            <h2 className="text-xl font-bold tracking-normal text-zinc-950">
              Aucune frame disponible
            </h2>
            <p className="mt-3 text-base leading-7 text-zinc-700">
              La catégorie frame existe, mais aucun composant n’est encore
              publié dans le catalogue.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {frames.map((frame) => (
              <FrameCard key={frame.id} frame={frame} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
