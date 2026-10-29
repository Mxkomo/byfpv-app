"use client";

import { useActionState } from "react";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { FcEscStackPublicationDraft } from "@/server/fc-esc-stack-publication/fc-esc-stack-publication-types";
import type { ProviderProductFcEscStackPublicationActionResult } from "@/server/provider-product-review/provider-product-fc-esc-stack-publication-action-types";

type Action = (
  previousState: ProviderProductFcEscStackPublicationActionResult | null,
  formData: FormData,
) => Promise<ProviderProductFcEscStackPublicationActionResult>;

type Props = Readonly<{
  action: Action;
  extractionId: string;
  extractorVersion: string;
  draft: FcEscStackPublicationDraft;
  structuredSourceRevision?: number | null;
}>;

const INITIAL_STATE = null as ProviderProductFcEscStackPublicationActionResult | null;

function ItemSpecifications({ draft }: { draft: FcEscStackPublicationDraft }) {
  const fc = draft.items.find((item) => item.role === "flight-controller");
  const esc = draft.items.find((item) => item.role === "esc");
  const fcSpecifications = fc?.specifications as
    | FlightControllerSpecifications
    | undefined;
  const escSpecifications = esc?.specifications as EscSpecifications | undefined;
  const integratedReceiver = draft.items.find((item) => item.role === "radio-receiver")
    ?.specifications as Record<string, unknown> | undefined;
  const integratedTransmitter = draft.items.find((item) => item.role === "video-transmitter")
    ?.specifications as Record<string, unknown> | undefined;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <article className="rounded-md border border-zinc-200 p-4">
        <h3 className="font-bold text-zinc-950">Flight Controller</h3>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-zinc-700">
          <dt>MCU</dt><dd className="font-semibold">{fcSpecifications?.mcu}</dd>
          <dt>Gyroscope</dt><dd className="font-semibold">{fcSpecifications?.gyro}</dd>
          <dt>UART</dt><dd className="font-semibold">{fcSpecifications?.uart_count}</dd>
          <dt>Firmware</dt><dd className="font-semibold">{fcSpecifications?.firmware}</dd>
        </dl>
      </article>
      <article className="rounded-md border border-zinc-200 p-4">
        <h3 className="font-bold text-zinc-950">ESC</h3>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-zinc-700">
          <dt>Type</dt><dd className="font-semibold">{escSpecifications?.esc_type}</dd>
          <dt>Courant continu</dt><dd className="font-semibold">{escSpecifications?.continuous_current_amps} A</dd>
          <dt>Courant burst</dt><dd className="font-semibold">{escSpecifications?.burst_current_amps == null ? "Non communiqué" : `${escSpecifications.burst_current_amps} A`}</dd>
          <dt>Firmware</dt><dd className="font-semibold">{escSpecifications?.firmware}</dd>
        </dl>
      </article>
      {integratedReceiver ? (
        <article className="rounded-md border border-zinc-200 p-4">
          <h3 className="font-bold text-zinc-950">Récepteur intégré</h3>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-zinc-700">
            <dt>Protocole</dt><dd className="font-semibold">{String(integratedReceiver.radio_protocol)}</dd>
            <dt>Bande</dt><dd className="font-semibold">{String(integratedReceiver.frequency_band)}</dd>
          </dl>
        </article>
      ) : null}
      {integratedTransmitter ? (
        <article className="rounded-md border border-zinc-200 p-4">
          <h3 className="font-bold text-zinc-950">Émetteur vidéo intégré</h3>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-zinc-700">
            <dt>Système</dt><dd className="font-semibold">{String(integratedTransmitter.video_system)}</dd>
            <dt>Puissance</dt><dd className="font-semibold">{String(integratedTransmitter.max_output_power_mw)} mW</dd>
            <dt>Antenne</dt><dd className="font-semibold">{integratedTransmitter.includes_antenna === true ? "soudée" : String(integratedTransmitter.antenna_connector ?? "—")}</dd>
          </dl>
        </article>
      ) : null}
    </div>
  );
}

export function ProviderProductFcEscStackCanonicalPublicationForm({
  action,
  extractionId,
  extractorVersion,
  draft,
  structuredSourceRevision = 1,
}: Props) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const hasCurrentPreview =
    state?.ok === true &&
    state.kind === "validated-preview" &&
    state.extractionId === extractionId &&
    state.structuredSourceRevision === structuredSourceRevision &&
    state.slug === draft.slug;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <p className="text-sm font-semibold uppercase text-zinc-500">Brouillon canonique FC + ESC</p>
      <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">{draft.brand} {draft.model}</h1>
      <p className="mt-3 text-sm text-zinc-700">Source : {extractorVersion} · extraction {extractionId}</p>

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-zinc-500">Montage</dt><dd className="font-semibold text-zinc-950">{draft.mountPatternMm}</dd></div>
        <div><dt className="text-zinc-500">Connexion FC/ESC</dt><dd className="font-semibold text-zinc-950">{draft.fcEscConnection}</dd></div>
        <div><dt className="text-zinc-500">Mode d’intégration</dt><dd className="font-semibold text-zinc-950">{draft.integrationMode}</dd></div>
        <div><dt className="text-zinc-500">Poids total</dt><dd className="font-semibold text-zinc-950">{draft.totalWeightGrams} g</dd></div>
      </dl>

      <div className="mt-6"><ItemSpecifications draft={draft} /></div>

      {state && !state.ok ? (
        <div className="mt-5 rounded-md border border-red-200 bg-red-50 p-4" role="alert">
          <p className="font-semibold text-red-950">{state.message}</p>
          {state.issues.length > 0 ? <ul className="mt-2 list-disc pl-5 text-sm text-red-900">{state.issues.map((issue, index) => <li key={`${issue.field}-${issue.code}-${index}`}>{issue.message}</li>)}</ul> : null}
        </div>
      ) : null}

      {state?.ok && state.kind === "published" ? (
        <p className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 p-4 font-semibold text-emerald-950" role="status">
          Stack publiée sous le slug {state.slug}.
        </p>
      ) : null}

      <form
      action={formAction}
      autoComplete="off"
      className="mt-6"
    >
        <input type="hidden" name="providerProductId" value={draft.providerProductId} />
        <input type="hidden" name="extractionId" value={extractionId} />
        {structuredSourceRevision !== null ? (
          <input
            type="hidden"
            name="structuredSourceRevision"
            value={structuredSourceRevision}
          />
        ) : null}
        {hasCurrentPreview ? (
          <p
            className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950"
            role="status"
          >
            Aperçu validé pour la révision {structuredSourceRevision}.
          </p>
        ) : null}
        <button
          type="submit"
          name="intent"
          value="preview"
          disabled={pending || structuredSourceRevision === null}
          className="mr-3 min-h-10 rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Calcul…" : "Calculer la preview"}
        </button>
        <div className="my-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-fc-esc-stack-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-fc-esc-stack-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de cette stack FC + ESC
            dans le catalogue public.
          </label>
        </div>
        <button
          type="submit"
          name="intent"
          value="publish"
          disabled={
            pending ||
            (state?.ok === true && state.kind === "published") ||
            structuredSourceRevision === null ||
            !hasCurrentPreview
          }
          className="min-h-10 rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? "Publication…" : "Publier la stack FC + ESC"}
        </button>
      </form>
    </section>
  );
}
