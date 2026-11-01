"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { GenericPublicationFieldDefinition } from "@/server/generic-component-publication";
import { formatListFieldValue } from "@/features/catalog/list-field-text";

export type GenericStructuredSpecSourceActionResult =
  | Readonly<{
      ok: true;
      extractionId: string;
      extractorVersion: string;
      changed: boolean;
    }>
  | Readonly<{
      ok: false;
      code: "invalid-input" | "provider-product-not-found" | "save-failed";
      message: string;
      issues: readonly Readonly<{ field: string; code: string; message: string }>[];
    }>;

type SaveAction = (
  formData: FormData,
) => Promise<GenericStructuredSpecSourceActionResult>;

const INITIAL_STATE: GenericStructuredSpecSourceActionResult = Object.freeze({
  ok: false,
  code: "invalid-input",
  message: "",
  issues: Object.freeze([]),
});

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-10 rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Sauvegarde en cours" : "Enregistrer les données techniques"}
    </button>
  );
}

function fieldDefaultValue(
  field: GenericPublicationFieldDefinition,
  initialDraft: Readonly<Record<string, unknown>> | null,
) {
  const value = initialDraft ? initialDraft[field.name] : undefined;
  return formatListFieldValue(value);
}

export function GenericStructuredSpecSourceForm({
  action,
  providerProductId,
  categoryDisplayName,
  fields,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  categoryDisplayName: string;
  fields: readonly GenericPublicationFieldDefinition[];
  initialDraft: Readonly<Record<string, unknown>> | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: GenericStructuredSpecSourceActionResult,
      formData: FormData,
    ) => action(formData),
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      className="rounded-md border border-zinc-200 bg-white p-5"
    >
      <input type="hidden" name="providerProductId" value={providerProductId} />
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          Source privée versionnée
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-normal text-zinc-950">
          Données techniques de référence — {categoryDisplayName}
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Ces valeurs constituent la source technique unique utilisée par le
          catalogue et le configurateur. La publication les reprend sans
          seconde copie éditable.
        </p>
      </div>

      {state.ok ? (
        <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
          {state.changed
            ? `Source ${categoryDisplayName} sauvegardée.`
            : "Aucune modification détectée."}
        </div>
      ) : state.message ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-950">
          {state.message}
        </div>
      ) : null}

      {!state.ok && state.issues.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-900">
          {state.issues.map((issue) => (
            <li key={`${issue.field}-${issue.code}`}>
              {issue.field} : {issue.message}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {fields.map((field) => {
          const id = `generic-structured-source-${field.name}`;
          const placeholder =
            field.inputType === "list"
              ? "Séparer les valeurs par « ; » (ex. 20x20; 25.5x25.5)"
              : field.nullable
                ? "Laisser vide si non communiqué"
                : undefined;

          return (
            <div key={field.name}>
              <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
                {field.label}
              </label>
              {field.inputType === "boolean" ? (
                <select
                  id={id}
                  name={field.name}
                  defaultValue={fieldDefaultValue(field, initialDraft)}
                  required={!field.nullable}
                  className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                >
                  <option value="" disabled={!field.nullable}>
                    {field.nullable ? "Non communiqué" : "Sélectionner"}
                  </option>
                  <option value="true">Oui</option>
                  <option value="false">Non</option>
                </select>
              ) : (
                <input
                  id={id}
                  name={field.name}
                  type={field.inputType === "number" ? "number" : "text"}
                  step={field.inputType === "number" ? "any" : undefined}
                  placeholder={placeholder}
                  defaultValue={fieldDefaultValue(field, initialDraft)}
                  required={!field.nullable}
                  className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5">
        <SubmitButton />
      </div>
    </form>
  );
}
