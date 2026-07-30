import Link from "next/link";
import type { CatalogFcEscStack, CatalogFcEscStackMembers } from "@/features/catalog/get-fc-esc-stacks";

function formatPrice(priceCents: number | null) {
  return priceCents === null
    ? "Prix non renseigné"
    : new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
      }).format(priceCents / 100);
}

export function getActiveFcEscStacks(
  stacks: readonly (CatalogFcEscStack | CatalogFcEscStackMembers)[],
) {
  return stacks.filter(
    (stack) => "catalogStatus" in stack
      ? stack.catalogStatus === "active"
      : stack.flightController.bundleMembership?.catalogStatus === "active",
  );
}

export function FcEscStackCatalogCard({
  stack,
}: {
  stack: CatalogFcEscStack | CatalogFcEscStackMembers;
}) {
  const native = "catalogStatus" in stack;
  const member = native ? null : stack.flightController;
  const brand = native ? stack.brand : member!.brand;
  const model = native ? stack.model : member!.model;
  const slug = native ? stack.slug : member!.slug;
  const imageUrl = native ? stack.imageUrl : member!.imageUrl;
  const description = native ? stack.description : member!.description;
  const totalWeightGrams = native ? stack.totalWeightGrams : member!.bundleMembership?.totalWeightGrams;
  const priceCents = native ? stack.priceCents : member!.priceCents;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex aspect-[16/9] items-center justify-center bg-zinc-100 text-sm font-medium text-zinc-500">
        {imageUrl ? <span className="sr-only">Image de la stack {brand} {model}</span> : "Image à venir"}
      </div>
      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">Stack FC + ESC</p>
          <h3 className="mt-1 text-xl font-bold tracking-normal text-zinc-950">
            {brand} {model}
          </h3>
        </header>
        <p className="text-sm leading-6 text-zinc-700">
          {description ?? "Description à venir."}
        </p>
        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div><dt className="font-medium text-zinc-500">Poids total</dt><dd className="mt-1 font-semibold text-zinc-950">{totalWeightGrams ?? "Non renseigné"}{totalWeightGrams === undefined ? "" : " g"}</dd></div>
          <div><dt className="font-medium text-zinc-500">Prix</dt><dd className="mt-1 font-semibold text-zinc-950">{formatPrice(priceCents)}</dd></div>
        </dl>
        <Link
          href={`/builder/components/fc-esc-stack/${slug}`}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
        >
          Voir la fiche de la stack
        </Link>
      </div>
    </article>
  );
}
