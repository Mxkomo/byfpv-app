"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS,
  type FcEscStackPublicationWithdrawalReasonCode,
} from "../../../../server/fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";
import type { ProviderProductFcEscStackPublicationWithdrawalActionResult } from "../../../../server/provider-product-review/provider-product-fc-esc-stack-publication-withdrawal-action-types";

type WithdrawalAction = (
  formData: FormData,
) => Promise<ProviderProductFcEscStackPublicationWithdrawalActionResult>;

type FormState =
  | Readonly<{ status: "idle" }>
  | ProviderProductFcEscStackPublicationWithdrawalActionResult;

const INITIAL_STATE = { status: "idle" } as const;

const FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASON_LABELS = {
  "incorrect-data": "Données de la stack incorrectes",
  duplicate: "Stack ou publication en doublon",
  discontinued: "Produit ou référence abandonné",
  "test-data": "Donnée de test ou de démonstration",
  other: "Autre raison interne",
} as const satisfies Record<
  FcEscStackPublicationWithdrawalReasonCode,
  string
>;

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-red-800 bg-red-800 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-red-800 focus:ring-2 focus:ring-red-200 disabled:cursor-wait disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Retrait en cours" : "Retirer la publication"}
    </button>
  );
}

export function ProviderProductFcEscStackPublicationWithdrawalForm({
  action,
  providerProductId,
}: Readonly<{
  action: WithdrawalAction;
  providerProductId: string;
}>) {
  const [state, formAction] = useActionState<FormState, FormData>(
    async (_previousState, formData) => action(formData),
    INITIAL_STATE,
  );

  if ("ok" in state && state.ok) {
    return (
      <section className="rounded-md border border-amber-300 bg-amber-50 p-5">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Publication retirée
        </h2>
        <p className="mt-2 text-sm font-semibold text-amber-950" role="status">
          La stack publique a été retirée.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-md border border-red-200 bg-red-50 p-5">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Retirer la publication stack
      </h2>
      <p className="mt-2 text-sm font-semibold text-red-950">
        Le bundle public sera retiré sans supprimer ses membres historiques.
      </p>
      {"ok" in state && !state.ok ? (
        <p
          role="alert"
          className="mt-3 rounded-md border border-red-200 bg-white p-3 text-sm font-semibold text-red-950"
        >
          {state.message}
        </p>
      ) : null}
      <form action={formAction} className="mt-4 grid gap-4">
        <input type="hidden" name="providerProductId" value={providerProductId} />
        <div>
          <label
            htmlFor="fc-esc-stack-withdrawal-reason"
            className="text-sm font-semibold text-zinc-900"
          >
            Motif structuré
          </label>
          <select
            id="fc-esc-stack-withdrawal-reason"
            name="reasonCode"
            required
            defaultValue=""
            className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
          >
            <option value="">Choisir un motif</option>
            {FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="fc-esc-stack-withdrawal-note"
            className="text-sm font-semibold text-zinc-900"
          >
            Note interne optionnelle
          </label>
          <textarea
            id="fc-esc-stack-withdrawal-note"
            name="note"
            maxLength={2000}
            rows={3}
            className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
          />
        </div>
        <SubmitButton />
      </form>
    </section>
  );
}
