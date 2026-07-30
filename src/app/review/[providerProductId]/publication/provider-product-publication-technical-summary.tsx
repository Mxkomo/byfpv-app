type TechnicalSummaryField = Readonly<{
  name: string;
  label: string;
  inputType?: "text" | "number";
  unit?: string;
  min?: string;
  step?: string;
}>;

function displayValue(value: unknown, unit?: string) {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : "Non renseigné";
  }

  if (typeof value === "boolean") {
    return value ? "Oui" : "Non";
  }

  if (value === null || value === undefined || value === "") {
    return "Non renseigné";
  }

  const serialized = String(value);
  return unit ? `${serialized} ${unit}` : serialized;
}

function serializedValues(value: unknown): readonly string[] {
  if (Array.isArray(value)) {
    return value.map(String);
  }

  if (typeof value === "boolean") {
    return [value ? "true" : "false"];
  }

  return [value === null || value === undefined ? "" : String(value)];
}

export function ProviderProductPublicationTechnicalSummary({
  fields,
  values,
  structuredSourceRevision,
}: Readonly<{
  fields: readonly TechnicalSummaryField[];
  values: Readonly<Record<string, unknown>>;
  structuredSourceRevision: number | null;
}>) {
  return (
    <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-normal text-zinc-950">
            Données techniques publiées
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-700">
            Ces valeurs sont lues depuis la source technique de référence. Elles
            ne sont pas modifiables dans le formulaire de publication.
          </p>
        </div>
        <p className="shrink-0 text-xs font-semibold uppercase text-zinc-500">
          {structuredSourceRevision === null
            ? "Source non enregistrée"
            : `Révision ${structuredSourceRevision}`}
        </p>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div
            key={field.name}
            className="rounded-md border border-zinc-200 bg-white px-3 py-2"
          >
            <dt className="text-xs font-semibold uppercase text-zinc-500">
              {field.label}
            </dt>
            <dd className="mt-1 break-words text-sm font-semibold text-zinc-900">
              {displayValue(values[field.name], field.unit)}
            </dd>
            {serializedValues(values[field.name]).map((value, index) => (
              <input
                key={`${field.name}-${index}`}
                aria-hidden="true"
                tabIndex={-1}
                className="sr-only"
                name={field.name}
                type={field.inputType ?? "text"}
                min={field.min}
                step={field.step}
                value={value}
                readOnly
              />
            ))}
          </div>
        ))}
      </dl>

      {structuredSourceRevision === null ? (
        <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
          Enregistrez d’abord les données techniques de référence pour activer
          l’aperçu et la publication.
        </p>
      ) : null}
    </section>
  );
}
