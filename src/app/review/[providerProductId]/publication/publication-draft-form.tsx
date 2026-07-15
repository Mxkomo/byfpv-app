"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type {
  PropellerPublicationDraftActionState,
  PropellerPublicationDraftFieldViewModel,
  PropellerPublicationDraftViewModel,
} from "./provider-publication-draft-ui";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-wait disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Recalcul en cours" : "Recalculer le brouillon"}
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

export function PublicationDraftForm({
  initialState,
  action,
}: {
  initialState: PropellerPublicationDraftActionState;
  action: (
    state: PropellerPublicationDraftActionState,
    formData: FormData,
  ) => Promise<PropellerPublicationDraftActionState>;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const draft = state.draft ?? initialState.draft;

  if (!draft) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900">
        {state.message ?? "Brouillon indisponible."}
      </p>
    );
  }

  return (
    <form key={`${state.status}-${draft.readiness.status}`} action={formAction} className="flex flex-col gap-6">
      {state.message ? (
        <p
          role="status"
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

      <div className="flex flex-col gap-2 sm:flex-row">
        <SubmitButton />
      </div>
    </form>
  );
}
