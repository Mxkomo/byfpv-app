"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { canSubmitPropellerPublication } from "./provider-publication-draft-ui";
import type {
  PropellerPublicationDraftActionState,
  PropellerPublicationDraftFieldViewModel,
  PropellerPublicationDraftViewModel,
} from "./provider-publication-draft-ui";

type PublicationActionIntent = "preview" | "publish";

export function getPublicationSubmitButtonPresentation({
  intent,
  pending,
  pendingIntent,
  label,
  pendingLabel,
}: {
  intent: PublicationActionIntent;
  pending: boolean;
  pendingIntent: PublicationActionIntent | null;
  label: string;
  pendingLabel: string;
}) {
  return {
    disabled: pending,
    label: pending && pendingIntent === intent ? pendingLabel : label,
  };
}

function SubmitButton({
  intent,
  label,
  pendingLabel,
  variant = "secondary",
  onIntent,
  pendingIntent,
  disabledByState = false,
}: {
  intent: PublicationActionIntent;
  label: string;
  pendingLabel: string;
  variant?: "primary" | "secondary";
  pendingIntent: PublicationActionIntent | null;
  onIntent(intent: PublicationActionIntent): void;
  disabledByState?: boolean;
}) {
  const { pending } = useFormStatus();
  const presentation = getPublicationSubmitButtonPresentation({
    intent,
    pending,
    pendingIntent,
    label,
    pendingLabel,
  });
  const baseClass =
    "inline-flex min-h-10 items-center justify-center rounded-md border px-4 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-zinc-300 disabled:cursor-wait disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600";
  const variantClass =
    variant === "primary"
      ? "border-zinc-950 bg-zinc-950 text-white hover:bg-white hover:text-zinc-950"
      : "border-zinc-950 bg-white text-zinc-950 hover:bg-zinc-950 hover:text-white";

  return (
    <button
      type="submit"
      name="intent"
      value={intent}
      disabled={presentation.disabled || disabledByState}
      onClick={() => onIntent(intent)}
      className={`${baseClass} ${variantClass}`}
    >
      {presentation.label}
    </button>
  );
}

function FieldBadges({ field }: { field: PropellerPublicationDraftFieldViewModel }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
      <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-zinc-800">
        {field.statusLabel}
      </span>
      {field.confidenceLabel ? (
        <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-sky-900">
          Confiance : {field.confidenceLabel}
        </span>
      ) : null}
      {field.requiresHumanConfirmation ? (
        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-amber-900">
          Confirmation humaine nécessaire
        </span>
      ) : null}
      {field.variantSensitive ? (
        <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-1 text-violet-900">
          Variante à confirmer
        </span>
      ) : null}
    </div>
  );
}

function DraftField({ field }: { field: PropellerPublicationDraftFieldViewModel }) {
  const id = `publication-draft-${field.name}`;
  const describedBy = `${id}-meta`;
  const baseClass =
    "mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300";

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4">
      <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        {field.label}
      </label>
      {field.inputType === "textarea" ? (
        <textarea
          id={id}
          name={field.name}
          defaultValue={field.value}
          rows={4}
          aria-describedby={describedBy}
          className={baseClass}
        />
      ) : (
        <input
          id={id}
          name={field.name}
          type={field.inputType}
          step={field.inputType === "number" ? "any" : undefined}
          defaultValue={field.value}
          aria-describedby={describedBy}
          className={baseClass}
        />
      )}
      <div id={describedBy}>
        <FieldBadges field={field} />
        {field.evidence ? (
          <p className="mt-2 break-words text-xs font-semibold text-zinc-600">
            Evidence : {field.evidence}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function ReadinessSummary({ draft }: { draft: PropellerPublicationDraftViewModel }) {
  return (
    <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        État du brouillon
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-800">
        {draft.readiness.label}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="font-medium text-zinc-500">Champs manquants</dt>
          <dd className="mt-1 font-bold text-zinc-950">
            {draft.readiness.missingCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Confirmations restantes</dt>
          <dd className="mt-1 font-bold text-zinc-950">
            {draft.readiness.confirmationCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Faible confiance</dt>
          <dd className="mt-1 font-bold text-zinc-950">
            {draft.readiness.lowConfidenceCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Slug</dt>
          <dd className="mt-1 font-bold text-zinc-950">
            {draft.readiness.slugUniquenessWarning
              ? "Vérification requise"
              : "Vérifié"}
          </dd>
        </div>
      </dl>
      {draft.readiness.blockingIssues.length > 0 ? (
        <ul className="mt-4 grid gap-2 text-sm font-semibold text-zinc-700">
          {draft.readiness.blockingIssues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function QualitySection({ draft }: { draft: PropellerPublicationDraftViewModel }) {
  const quality = draft.quality;

  if (!quality) {
    return null;
  }

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Qualité de la publication
      </h2>
      {quality.blockers.length > 0 ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3">
          <h3 className="text-sm font-bold text-red-950">
            Corrections obligatoires
          </h3>
          <ul className="mt-3 grid gap-3 text-sm text-red-950">
            {quality.blockers.map((issue) => (
              <li key={`${issue.code}-${issue.field ?? "global"}`}>
                <p className="font-semibold">{issue.message}</p>
                {issue.field ? <p>Champ : {issue.field}</p> : null}
                {issue.evidence.length > 0 ? (
                  <p>Evidence : {issue.evidence.join(", ")}</p>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm font-semibold text-red-950">
            La publication est bloquée tant que ces corrections ne sont pas
            effectuées.
          </p>
        </div>
      ) : null}

      {quality.warnings.length > 0 ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <h3 className="text-sm font-bold text-amber-950">
            Points à confirmer
          </h3>
          <ul className="mt-3 grid gap-3 text-sm text-amber-950">
            {quality.warnings.map((issue) => {
              const id = `quality-warning-${issue.code}`;

              return (
                <li key={`${issue.code}-${issue.field ?? "global"}`}>
                  <p className="font-semibold">{issue.message}</p>
                  {issue.field ? <p>Champ : {issue.field}</p> : null}
                  {issue.evidence.length > 0 ? (
                    <p>Evidence : {issue.evidence.join(", ")}</p>
                  ) : null}
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={issue.code}
                      defaultChecked={issue.acknowledged}
                      className="h-4 w-4 rounded border-zinc-400"
                    />
                    <label
                      htmlFor={id}
                      className="ml-2 align-middle font-semibold"
                    >
                      Je confirme avoir vérifié ce point.
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {quality.blockers.length === 0 && quality.warnings.length === 0 ? (
        <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
          Aucun problème de qualité détecté.
        </p>
      ) : null}

      {quality.warnings.length > 0 && quality.missingAcknowledgementCount === 0 ? (
        <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
          Les avertissements qualité affichés ont été confirmés.
        </p>
      ) : null}
    </section>
  );
}

export function PublicationDraftForm({
  initialState,
  action,
  publicationEnabled,
}: {
  initialState: PropellerPublicationDraftActionState;
  action: (
    state: PropellerPublicationDraftActionState,
    formData: FormData,
  ) => Promise<PropellerPublicationDraftActionState>;
  publicationEnabled: boolean;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const [pendingIntent, setPendingIntent] =
    useState<PublicationActionIntent | null>(null);
  const draft = state.draft ?? initialState.draft;

  if (state.status === "published" && state.publication) {
    return (
      <section className="rounded-md border border-emerald-200 bg-emerald-50 p-5">
        <p className="text-sm font-semibold uppercase text-emerald-800">
          Composant publié
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
          Publication enregistrée
        </h2>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-emerald-900">Slug public</dt>
            <dd className="mt-1 break-words font-bold text-zinc-950">
              {state.publication.publicComponentSlug}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-emerald-900">Statut</dt>
            <dd className="mt-1 font-bold text-zinc-950">Publié</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm font-semibold text-emerald-950">
          {"Le prix public n'est pas encore défini. Il sera fourni ultérieurement à partir des offres du marché actif."}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          {state.publication.publicComponentHref ? (
            <Link
              href={state.publication.publicComponentHref}
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Voir le composant public
            </Link>
          ) : null}
          <Link
            href={`/review/${state.publication.providerProductId}`}
            className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la fiche review
          </Link>
        </div>
      </section>
    );
  }

  if (!draft) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900">
        {state.message ?? "Brouillon indisponible."}
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`rounded-md border p-4 text-sm font-semibold ${
            state.status === "error"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {state.message}
        </p>
      ) : null}

      <ReadinessSummary draft={draft} />
      <QualitySection draft={draft} />

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Identité
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {draft.identityFields.map((field) => (
            <DraftField key={field.name} field={field} />
          ))}
        </div>
        {draft.imagePreviewUrl ? (
          <div className="mt-4 max-w-sm overflow-hidden rounded-md border border-zinc-200 bg-white">
            <div
              role="img"
              aria-label="Aperçu image du brouillon"
              className="min-h-56 bg-contain bg-center bg-no-repeat"
              style={{
                backgroundImage: `url(${draft.imagePreviewUrl})`,
              }}
            />
          </div>
        ) : null}
      </section>

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Specifications hélice
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {draft.specificationFields.map((field) => (
            <DraftField key={field.name} field={field} />
          ))}
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">Prix</h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          {draft.priceLabel}
        </p>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Publication
        </h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          {"Cette action crée le composant dans le catalogue public et enregistre la publication fournisseur. Elle ne peut pas être annulée depuis cette page."}
        </p>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          Le composant public sera créé avec un prix vide. Les prix viendront
          plus tard des offres du marché actif.
        </p>
        {publicationEnabled ? (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
            <input
              id="confirm-publication"
              name="confirmPublication"
              type="checkbox"
              className="h-4 w-4 rounded border-zinc-400"
            />
            <label
              htmlFor="confirm-publication"
              className="ml-2 align-middle text-sm font-semibold text-amber-950"
            >
              Je confirme la création et la publication de ce composant dans le
              catalogue public.
            </label>
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-sm font-semibold text-zinc-700">
            Publication désactivée par configuration.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <SubmitButton
          intent="preview"
          label="Recalculer le brouillon"
          pendingLabel="Recalcul en cours"
          pendingIntent={pendingIntent}
          onIntent={setPendingIntent}
        />
        {publicationEnabled ? (
          <SubmitButton
            intent="publish"
            label="Publier le composant"
            pendingLabel="Publication en cours"
            variant="primary"
            pendingIntent={pendingIntent}
            onIntent={setPendingIntent}
            disabledByState={!canSubmitPropellerPublication(draft)}
          />
        ) : null}
      </div>
    </form>
  );
}
