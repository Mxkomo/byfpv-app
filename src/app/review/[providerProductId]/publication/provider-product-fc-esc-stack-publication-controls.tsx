import type {
  ProviderProductFcEscStackPublicationWithdrawalActionResult,
} from "@/server/provider-product-review/provider-product-fc-esc-stack-publication-withdrawal-action-types";
import type {
  ProviderProductFcEscStackPublicationUiState,
  ProviderProductPublicationUiState,
} from "@/server/provider-product-publication/provider-product-publication-ui-state";
import { ProviderProductFcEscStackPublicationWithdrawalForm } from "./provider-product-fc-esc-stack-publication-withdrawal-form";

type WithdrawalAction = (
  formData: FormData,
) => Promise<ProviderProductFcEscStackPublicationWithdrawalActionResult>;

type ProviderProductFcEscStackPublicationControlsProps = Readonly<{
  providerProductId: string;
  publicationState: ProviderProductFcEscStackPublicationUiState;
  withdrawalEnabled: boolean;
  withdrawalAction: WithdrawalAction;
}>;

export function shouldRenderProviderProductFcEscStackPublicationControls(
  publicationState: ProviderProductPublicationUiState,
): boolean {
  return (
    publicationState.kind === "publication" &&
    publicationState.fcEscStackPublication.state !== "not-published" &&
    !(
      publicationState.fcEscStackPublication.state === "conflict" &&
      publicationState.fcEscStackPublication.reason === "component-target"
    )
  );
}

function conflictMessage(
  reason: Extract<
    ProviderProductFcEscStackPublicationUiState,
    { state: "conflict" }
  >["reason"],
) {
  switch (reason) {
    case "multiple-targets":
      return "La publication possède plusieurs cibles publiques. Aucune action n'est disponible.";
    case "targetless-publication":
      return "La publication ne possède aucune cible publique valide. Aucune action n'est disponible.";
    case "missing-bundle":
      return "La stack publique liée est introuvable. Aucune action n'est disponible.";
    case "unsupported-bundle-type":
      return "Le bundle public n'est pas une stack FC/ESC. Aucune action n'est disponible.";
    case "inconsistent-status":
      return "L'état de la publication et du bundle est incohérent. Aucune action n'est disponible.";
    case "component-target":
      return null;
  }
}

export function ProviderProductFcEscStackPublicationControls({
  providerProductId,
  publicationState,
  withdrawalEnabled,
  withdrawalAction,
}: ProviderProductFcEscStackPublicationControlsProps) {
  if (
    publicationState.state === "conflict" &&
    publicationState.reason === "component-target"
  ) {
    return null;
  }

  if (publicationState.state === "not-published") {
    return (
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          Publication FC + ESC Stack
        </p>
        <h2 className="mt-2 text-xl font-bold tracking-normal text-zinc-950">
          Aucune publication enregistrée
        </h2>
        <p className="mt-3 text-sm font-semibold text-zinc-700">
          Les données structurées nécessaires pour proposer une publication stack
          ne sont pas disponibles dans cette fiche.
        </p>
      </section>
    );
  }

  if (publicationState.state === "conflict") {
    return (
      <section
        className="rounded-md border border-red-200 bg-red-50 p-5"
        role="alert"
      >
        <p className="text-sm font-semibold uppercase text-red-800">
          Publication FC + ESC Stack
        </p>
        <h2 className="mt-2 text-xl font-bold tracking-normal text-zinc-950">
          État de publication incohérent
        </h2>
        <p className="mt-3 text-sm font-semibold text-red-950">
          {conflictMessage(publicationState.reason)}
        </p>
      </section>
    );
  }

  if (publicationState.state === "withdrawn") {
    return (
      <section className="rounded-md border border-amber-300 bg-amber-50 p-5">
        <p className="text-sm font-semibold uppercase text-amber-800">
          Publication FC + ESC Stack
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-normal text-zinc-950">
          Publication retirée
        </h2>
        <p className="mt-3 text-sm font-semibold text-amber-950">
          Slug public : {publicationState.slug}
        </p>
        <p className="mt-2 text-sm font-semibold text-amber-950">
          Retirée le :{" "}
          <time dateTime={publicationState.withdrawnAt}>
            {publicationState.withdrawnAt}
          </time>
        </p>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          Publication FC + ESC Stack
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-normal text-zinc-950">
          Stack publiée
        </h2>
        <p className="mt-3 text-sm font-semibold text-zinc-700">
          Slug public : {publicationState.slug}
        </p>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          Bundle public : {publicationState.publicBundleId}
        </p>
      </section>
      {withdrawalEnabled ? (
        <ProviderProductFcEscStackPublicationWithdrawalForm
          action={withdrawalAction}
          providerProductId={providerProductId}
        />
      ) : (
        <p className="rounded-md border border-zinc-200 bg-white p-5 text-sm font-semibold text-zinc-700">
          Le retrait des publications fournisseur est désactivé.
        </p>
      )}
    </>
  );
}
