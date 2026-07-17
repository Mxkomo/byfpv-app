"use client";

import { useActionState } from "react";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import {
  PROPELLER_PUBLICATION_WITHDRAWAL_REASON_LABELS,
} from "../../../../server/propeller-publication-withdrawal/propeller-publication-withdrawal-reasons";
import {
  PROPELLER_PUBLICATION_WITHDRAWAL_REASONS,
} from "../../../../server/propeller-publication-withdrawal/propeller-publication-withdrawal-types";
import type { PropellerPublicationWithdrawalActionState } from "./provider-publication-draft-ui";

function WithdrawalSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-red-800 bg-red-800 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-red-800 focus:ring-2 focus:ring-red-200 disabled:cursor-wait disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Retrait en cours" : "Retirer du catalogue"}
    </button>
  );
}

export function PublicationWithdrawalForm({
  action,
  initialState,
}: {
  action: (
    state: PropellerPublicationWithdrawalActionState,
    formData: FormData,
  ) => Promise<PropellerPublicationWithdrawalActionState>;
  initialState: PropellerPublicationWithdrawalActionState;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const [reasonCode, setReasonCode] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const submitDisabled = !reasonCode || !confirmed;

  if (state.status === "withdrawn") {
    return (
      <section className="rounded-md border border-amber-200 bg-amber-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Retiré du catalogue
        </h2>
        <p className="mt-2 text-sm font-semibold text-amber-950">
          Le composant public n&apos;est plus visible ni sélectionnable. Les
          données et l&apos;historique sont conservés.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-md border border-red-200 bg-red-50 p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Retirer du catalogue
      </h2>
      <p className="mt-2 text-sm font-semibold text-red-950">
        Le composant ne sera plus visible ni sélectionnable dans le catalogue
        public. Les données et l&apos;historique seront conservés.
      </p>
      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className="mt-3 rounded-md border border-red-200 bg-white p-3 text-sm font-semibold text-red-950"
        >
          {state.message}
        </p>
      ) : null}
      <form action={formAction} className="mt-4 grid gap-4">
        <div>
          <label
            htmlFor="withdrawal-reason"
            className="text-sm font-semibold text-zinc-900"
          >
            Motif structuré
          </label>
          <select
            id="withdrawal-reason"
            name="reasonCode"
            required
            value={reasonCode}
            onChange={(event) => setReasonCode(event.currentTarget.value)}
            className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
          >
            <option value="">Choisir un motif</option>
            {PROPELLER_PUBLICATION_WITHDRAWAL_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {PROPELLER_PUBLICATION_WITHDRAWAL_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </div>
        <div className="rounded-md border border-red-200 bg-white p-3">
          <input
            id="confirm-withdrawal"
            name="confirmWithdrawal"
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.currentTarget.checked)}
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-withdrawal"
            className="ml-2 align-middle text-sm font-semibold text-red-950"
          >
            Je confirme le retrait immédiat de ce composant du catalogue public.
          </label>
        </div>
        <WithdrawalSubmitButton disabled={submitDisabled} />
      </form>
    </section>
  );
}
