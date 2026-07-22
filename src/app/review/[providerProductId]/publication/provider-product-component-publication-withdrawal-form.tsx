"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASON_LABELS,
} from "../../../../server/component-publication-withdrawal/component-publication-withdrawal-reasons";
import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
} from "../../../../server/component-publication-withdrawal/component-publication-withdrawal-types";
import type {
  ProviderProductComponentPublicationWithdrawalActionState,
} from "../../../../server/provider-product-component-publication-withdrawal-action/provider-product-component-publication-withdrawal-action-types";
import type {
  GenericPublicationWithdrawalCategory,
} from "./provider-product-component-publication-page-routing";

type ProviderProductComponentPublicationWithdrawalAction = (
  state: ProviderProductComponentPublicationWithdrawalActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationWithdrawalActionState>;

const CATEGORY_LABELS = {
  battery: "batterie",
  esc: "ESC",
  frame: "frame",
  motor: "moteur",
  propeller: "hélice",
} as const satisfies Record<GenericPublicationWithdrawalCategory, string>;

export function providerProductComponentPublicationWithdrawalSubmitLabel(
  pending: boolean,
) {
  return pending ? "Retrait en cours" : "Retirer la publication";
}

function WithdrawalSubmitButton({
  category,
  disabled,
}: {
  category: GenericPublicationWithdrawalCategory;
  disabled: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-red-800 bg-red-800 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-red-800 focus:ring-2 focus:ring-red-200 disabled:cursor-wait disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending
        ? providerProductComponentPublicationWithdrawalSubmitLabel(true)
        : category === "esc"
          ? "Retirer l’ESC"
          : category === "motor"
          ? "Retirer le moteur du catalogue"
          : category === "propeller"
            ? "Retirer du catalogue"
            : category === "battery"
              ? "Retirer la batterie du catalogue"
              : providerProductComponentPublicationWithdrawalSubmitLabel(false)}
    </button>
  );
}

type ProviderProductComponentPublicationWithdrawalFormProps = Readonly<{
  action: ProviderProductComponentPublicationWithdrawalAction;
  publicComponentSlug: string | null;
  publicComponentHref: string | null;
  initialState: ProviderProductComponentPublicationWithdrawalActionState;
}> &
  (
    | Readonly<{ category: "frame" }>
    | Readonly<{ category: "battery" }>
    | Readonly<{ category: "esc" }>
    | Readonly<{ category: "motor" }>
    | Readonly<{ category: "propeller" }>
  );

export function ProviderProductComponentPublicationWithdrawalForm({
  action,
  category,
  publicComponentSlug,
  publicComponentHref,
  initialState,
}: ProviderProductComponentPublicationWithdrawalFormProps) {
  const [state, formAction] = useActionState(action, initialState);
  const [reasonCode, setReasonCode] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const submitDisabled = reasonCode === "" || !confirmed;
  const categoryLabel = CATEGORY_LABELS[category];

  if (state.kind === "withdrawn") {
    return (
      <section className="rounded-md border border-amber-300 bg-amber-50 p-5">
        <h1 className="text-3xl font-bold tracking-normal text-zinc-950">
          Publication retirée
        </h1>
        <p className="mt-3 text-sm font-semibold text-amber-950" role="status">
          Le composant public a été désactivé et n&apos;est plus proposé dans le
          catalogue ni dans le builder.
        </p>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          Publication fournisseur
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
          Composant publié
        </h1>
        <p className="mt-4 text-sm font-semibold text-zinc-700">
          {category === "motor"
            ? "Ce moteur est actif dans le catalogue public."
            : category === "esc"
              ? "Cet ESC est actif dans le catalogue public."
            : `Cette ${categoryLabel} est active dans le catalogue public.`}
        </p>
        {publicComponentSlug ? (
          <p className="mt-4 text-sm font-semibold text-zinc-700">
            Slug public : {publicComponentSlug}
          </p>
        ) : null}
        {publicComponentHref ? (
          <Link
            href={publicComponentHref}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
          >
            Voir le composant public
          </Link>
        ) : null}
      </section>

      <section className="rounded-md border border-red-200 bg-red-50 p-5">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          {category === "motor"
            ? "Retirer ce moteur du catalogue"
            : category === "esc"
              ? "Retirer cet ESC du catalogue"
            : category === "propeller"
              ? "Retirer du catalogue"
              : category === "battery"
                ? "Retirer cette batterie du catalogue"
                : "Retirer la publication"}
        </h2>
        <p className="mt-2 text-sm font-semibold text-red-950">
          {category === "motor"
            ? "Le moteur disparaîtra du catalogue public et du builder. La ligne ne sera pas supprimée : la publication, le composant lié et l'historique resteront traçables."
            : category === "esc"
              ? "L’ESC ne sera plus visible ni sélectionnable dans le catalogue public et le builder. La publication et son historique resteront conservés."
            : category === "propeller"
              ? "Le composant ne sera plus visible ni sélectionnable dans le catalogue public. Les données et l'historique seront conservés."
              : category === "battery"
                ? "La batterie ne sera plus visible ni sélectionnable dans le catalogue public et le builder. La publication et son historique resteront conservés."
                : "Cette action désactive immédiatement le composant dans le catalogue public et le builder. La publication et son historique restent conservés."}
        </p>
        {state.kind === "error" ? (
          <p
            role="alert"
            className="mt-3 rounded-md border border-red-200 bg-white p-3 text-sm font-semibold text-red-950"
          >
            {state.message}
          </p>
        ) : null}
        <form action={formAction} className="mt-4 grid gap-4">
          <div>
            <label
              htmlFor={`component-withdrawal-reason-${category}`}
              className="text-sm font-semibold text-zinc-900"
            >
              Motif structuré
            </label>
            <select
              id={`component-withdrawal-reason-${category}`}
              name="reasonCode"
              required
              value={reasonCode}
              onChange={(event) => setReasonCode(event.currentTarget.value)}
              className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
            >
              <option value="">Choisir un motif</option>
              {COMPONENT_PUBLICATION_WITHDRAWAL_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {COMPONENT_PUBLICATION_WITHDRAWAL_REASON_LABELS[reason]}
                </option>
              ))}
            </select>
          </div>
          {category === "motor" ? (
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
                maxLength={2000}
                rows={3}
                onChange={(event) => setNote(event.currentTarget.value)}
                className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-red-200"
              />
            </div>
          ) : null}
          <div className="rounded-md border border-red-200 bg-white p-3">
            <input
              id={`confirm-component-withdrawal-${category}`}
              name="confirmWithdrawal"
              type="checkbox"
              value="on"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.currentTarget.checked)}
              className="h-4 w-4 rounded border-zinc-400"
            />
            <label
              htmlFor={`confirm-component-withdrawal-${category}`}
              className="ml-2 align-middle text-sm font-semibold text-red-950"
            >
              {category === "motor"
                ? "Je confirme le retrait immédiat de ce moteur du catalogue public."
                : category === "esc"
                  ? "Je confirme le retrait de cet ESC du catalogue public."
                : category === "propeller"
                  ? "Je confirme le retrait immédiat de ce composant du catalogue public."
                  : category === "battery"
                    ? "Je confirme le retrait de cette batterie du catalogue public."
                    : "Je confirme le retrait immédiat de cette publication du catalogue public."}
            </label>
          </div>
          <WithdrawalSubmitButton
            category={category}
            disabled={submitDisabled}
          />
        </form>
      </section>
    </>
  );
}
