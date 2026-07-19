import Link from "next/link";
import type {
  ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import {
  presentProviderProductComponentPublicationActionState,
} from "../../../../features/provider-product-component-publication-presentation/provider-product-component-publication-presentation";

export function ProviderProductComponentPublicationFeedback({
  state,
}: {
  state: ProviderProductComponentPublicationActionState;
}) {
  const presentation =
    presentProviderProductComponentPublicationActionState(state);

  switch (presentation.kind) {
    case "hidden":
      return null;
    case "preview":
      return (
        <section
          role="status"
          aria-live="polite"
          className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-zinc-950"
        >
          <h2 className="text-base font-bold tracking-normal">
            {presentation.title}
          </h2>
          <p className="mt-1 text-sm">{presentation.message}</p>
        </section>
      );
    case "published":
      return (
        <section
          role="status"
          aria-live="polite"
          className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
        >
          <h2 className="text-base font-bold tracking-normal">
            {presentation.title}
          </h2>
          <p className="mt-1 text-sm">{presentation.message}</p>
          {presentation.publicHref ? (
            <Link
              href={presentation.publicHref}
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Voir le composant public
            </Link>
          ) : null}
        </section>
      );
    case "error":
      return (
        <section
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-red-900"
        >
          <h2 className="text-base font-bold tracking-normal">
            {presentation.title}
          </h2>
          <p className="mt-1 text-sm font-semibold">{presentation.message}</p>
          {presentation.issues.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {presentation.issues.map((issue, index) => (
                <li key={`${issue.field}-${issue.code}-${index}`}>
                  <span className="font-semibold">{issue.field}</span>
                  {`: ${issue.message}`}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      );
    default:
      return assertNever(presentation);
  }
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported component publication feedback state.");
}
