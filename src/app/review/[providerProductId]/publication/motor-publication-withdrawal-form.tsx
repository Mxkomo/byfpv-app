"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  MOTOR_PUBLICATION_WITHDRAWAL_REASON_LABELS,
} from "../../../../server/motor-publication-withdrawal/motor-publication-withdrawal-reasons";
import {
  MOTOR_PUBLICATION_WITHDRAWAL_REASONS,
  type MotorPublicationWithdrawalActionState,
} from "./motor-publication-withdrawal-ui";

function MotorWithdrawalSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-red-800 bg-red-800 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-red-800 focus:ring-2 focus:ring-red-200 disabled:cursor-wait disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Retrait en cours" : "Retirer le moteur du catalogue"}
    </button>
  );
}

export function MotorPublicationWithdrawalForm({
  action,
  initialState,
}: {
  action: (
    state: MotorPublicationWithdrawalActionState,
    formData: FormData,
  ) => Promise<MotorPublicationWithdrawalActionState>;
  initialState: MotorPublicationWithdrawalActionState;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const [reasonCode, setReasonCode] = useState(state.reasonCode ?? "");
  const [note, setNote] = useState(state.note ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const submitDisabled = !reasonCode || !confirmed;

  if (state.status === "withdrawn") {
    return (
      <section className="rounded-md border border-amber-200 bg-amber-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Moteur retiré du catalogue
        </h2>
        <p className="mt-2 text-sm font-semibold text-amber-950">
          Le moteur public n&apos;est plus visible ni sélectionnable. La ligne,
          la publication et l&apos;historique restent conservés.
        </p>
        {state.reasonCode ? (
          <p className="mt-2 text-sm font-semibold text-amber-950">
            Motif enregistré :{" "}
            {MOTOR_PUBLICATION_WITHDRAWAL_REASON_LABELS[state.reasonCode]}
          </p>
        ) : null}
      </section>
    );
  }

  return (
    <section className="rounded-md border border-red-200 bg-red-50 p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Retirer ce moteur du catalogue
      </h2>
      <p className="mt-2 text-sm font-semibold text-red-950">
        Le moteur disparaîtra du catalogue public et du builder. La ligne ne
        sera pas supprimée : la publication, le composant lié et l&apos;historique
        resteront traçables.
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
            htmlFor="motor-withdrawal-reason"
            className="text-sm font-semibold text-zinc-900"
          >
            Motif structuré
          </label>
          <select
            id="motor-withdrawal-reason"
            name="reasonCode"
            required
            value={reasonCode}
            onChange={(event) => setReasonCode(event.currentTarget.value)}
            className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
          >
            <option value="">Choisir un motif</option>
            {MOTOR_PUBLICATION_WITHDRAWAL_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {MOTOR_PUBLICATION_WITHDRAWAL_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="motor-withdrawal-note"
            className="text-sm font-semibold text-zinc-900"
          >
            Note interne optionnelle
          </label>
          <textarea
            id="motor-withdrawal-note"
            name="note"
            value={note}
            onChange={(event) => setNote(event.currentTarget.value)}
            rows={3}
            className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
          />
        </div>
        <div className="rounded-md border border-red-200 bg-white p-3">
          <input
            id="confirm-motor-withdrawal"
            name="confirmWithdrawal"
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.currentTarget.checked)}
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-motor-withdrawal"
            className="ml-2 align-middle text-sm font-semibold text-red-950"
          >
            Je confirme le retrait immédiat de ce moteur du catalogue public.
          </label>
        </div>
        <MotorWithdrawalSubmitButton disabled={submitDisabled} />
      </form>
    </section>
  );
}
