import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { decideReviewField, REVIEW_FIELD_DECISION_ERROR_MESSAGES } from "@/server/review-candidates/review-candidate-decisions";
import { ERRATA, findErratum } from "@/server/spec-quote-verification/errata";
import {
  formatReviewFieldValue,
  getReviewFieldDefinition,
  type ReviewFieldDefinition,
} from "@/server/review-candidates/review-candidate-fields";
import { quoteContext } from "@/server/review-candidates/review-candidate-quotes";
import { fieldStatements, targetVariantPin } from "@/server/review-candidates/review-candidate-guards";
import {
  AIO_INTEGRATED_PART_NAMES,
  AIO_INTEGRATED_PARTS,
  aioIntegratedPartState,
  type AioIntegratedPartState,
} from "@/server/review-candidates/review-candidate-integrated";
import { getReviewCandidateRepository } from "@/server/review-candidates/review-candidate-runtime";
import type {
  ReviewCandidateClaim,
  ReviewCandidateDetail,
  ReviewCandidateDocument,
  ReviewCandidateField,
} from "@/server/review-candidates/review-candidate-types";
import { ReviewBadge, ReviewPanel } from "../../review-ui-components";
import {
  addCandidateSourceAction,
  declareAioPartAbsentAction,
  decideCandidateFieldAction,
  finishCandidateReviewAction,
  resetCandidateFieldAction,
  startCandidateReviewAction,
} from "../actions";
import {
  CANDIDATE_STATUS_LABELS,
  CATEGORY_LABELS,
  DECISION_LABELS,
  FIELD_STATUS_LABELS,
  FIELD_STATUS_TONES,
  formatDuration,
  rejectionReasonLabel,
} from "../review-candidate-ui";
import { ReviewShortcuts } from "./review-shortcuts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fiche candidate | Revue ByFPV",
  robots: { index: false, follow: false },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BUTTON =
  "inline-flex min-h-10 items-center justify-center rounded-lg border px-3 py-1.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]";
const PRIMARY = `${BUTTON} border-[var(--byfpv-accent)] bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)] hover:brightness-110`;
const SECONDARY = `${BUTTON} border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)]`;
const INPUT =
  "min-h-10 w-full rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] px-3 py-2 text-sm text-[var(--byfpv-text)] outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]";

const GLOBAL_ERRORS: Record<string, string> = {
  "not-in-review": "La revue de cette fiche n’est pas en cours : cliquez sur « Commencer la revue ».",
  "rejection-note-required": "Le motif du rejet est obligatoire : dites ce qui ne va pas dans la fiche (page invalide, mauvais produit, valeurs fausses…).",
  "fields-undecided":
    "Chaque champ prouvé ou avec un candidat doit avoir une décision avant de valider la fiche (les champs manquants passent seuls en « Inconnu »).",
  "unknown-field": "Champ inconnu.",
  "aio-part-has-values":
    "Un champ de cet élément intégré garde une valeur retenue : annulez cette décision avant de le déclarer absent.",
  "aio-part-partly-absent":
    "Récepteur ou VTX intégré « Non applicable » sur une partie de ses champs seulement : déclarez-le absent en entier (« Pas de … intégré »), ou annulez ces « Non applicable ».",
  "invalid-action": "Action inconnue.",
  "not-found": "Fiche introuvable.",
};

function repositoryOr404() {
  try {
    return getReviewCandidateRepository();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) notFound();
    throw error;
  }
}

function Evidence({ claim, document }: { claim: ReviewCandidateClaim; document: ReviewCandidateDocument | undefined }) {
  const context =
    document && claim.quoteStart !== null && claim.quoteEnd !== null
      ? quoteContext(document.text, claim.quoteStart, claim.quoteEnd)
      : null;

  return (
    <figure className="min-w-0 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] p-3">
      <figcaption className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[var(--byfpv-muted)]">
        <span className="font-semibold text-[var(--byfpv-text)]">{document?.domain ?? "source inconnue"}</span>
        {document ? <ReviewBadge tone={document.role === "manufacturer" ? "success" : "neutral"}>{document.role === "manufacturer" ? "fabricant" : "revendeur"}</ReviewBadge> : null}
        <span>
          valeur lue : <strong className="text-[var(--byfpv-text)]">{JSON.stringify(claim.value)}</strong>
        </span>
        {claim.verdict === "rejected" ? (
          <span className="text-amber-300">non vérifiée — {rejectionReasonLabel(claim.reason)}</span>
        ) : (
          <span className="text-[var(--byfpv-success)]">vérifiée</span>
        )}
      </figcaption>
      <blockquote className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--byfpv-muted)]">
        {context ? (
          <>
            {context.truncatedBefore ? "… " : ""}
            {context.before}
            <mark className="rounded bg-amber-300/30 px-0.5 font-semibold text-[var(--byfpv-text)]">{context.quote}</mark>
            {context.after}
            {context.truncatedAfter ? " …" : ""}
          </>
        ) : (
          <>
            « {claim.quote} » <em>(citation non localisée dans le texte)</em>
          </>
        )}
      </blockquote>
    </figure>
  );
}

type FieldError = { code: string; parsed?: string; detail?: string };
// What the reviewer typed in the correction form, sent back with an error.
type CorrectionDraft = { value: string; quote: string; documentId: string; confirmed: boolean; sourceUrl: string; justification: string };

function FieldCard({
  detail,
  field,
  definition,
  inReview,
  error,
  draft,
}: {
  detail: ReviewCandidateDetail;
  field: ReviewCandidateField;
  definition: ReviewFieldDefinition;
  inReview: boolean;
  error: FieldError | null;
  draft: CorrectionDraft | null;
}) {
  const id = detail.candidate.id;
  const documentsById = new Map(detail.documents.map((document) => [document.id, document]));
  const proved = field.consolidatedValue !== null && field.consolidatedValue !== undefined;
  // "Retenir" is only offered when the server would accept it once confirmed:
  // a candidate whose line is known to be refused (the "5.5Hz-6.1GHz" typo, a
  // line listing several values, a value out of the field's vocabulary) shows
  // the reason instead.
  const claimErratum = (quote: string) => findErratum({ brand: detail.candidate.identity.brand, field: field.field, text: quote });
  const retainRefusal = (claimIndex: number) => {
    const result = decideReviewField({
      candidate: detail.candidate,
      definition,
      field,
      documents: detail.documents,
      action: { action: "accept-candidate", claimIndex, confirmed: true },
    });
    if (result.ok) return null;
    const message = REVIEW_FIELD_DECISION_ERROR_MESSAGES[result.error];
    return `${message}${result.detail ? ` (${result.error === "out-of-vocabulary" ? "" : "valeur relue : "}${result.detail})` : ""}`;
  };
  // Nothing found by the pipeline: a correction only from a stored line the
  // parser reads for this field (same rule as the server).
  const missing = field.consolidatedStatus === "missing";
  const statements = missing ? fieldStatements(definition.field, detail.documents) : [];
  const variantPin =
    inReview && field.decision === null && !proved
      ? targetVariantPin({ category: detail.candidate.category, field: field.field, documents: detail.documents, identity: detail.candidate.identity })
      : null;
  const correctionDocuments = missing
    ? detail.documents.filter((document) => statements.some((statement) => statement.documentId === document.id))
    : detail.documents;
  const hidden = (
    <>
      <input type="hidden" name="candidateId" value={id} />
      <input type="hidden" name="field" value={field.field} />
    </>
  );

  return (
    <ReviewPanel as="article" className="scroll-mt-6">
      <div id={`field-${field.field}`} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--byfpv-text)]">
            {definition.label}
            {definition.unit ? <span className="ml-1 text-sm font-semibold text-[var(--byfpv-muted)]">({definition.unit})</span> : null}
          </h3>
          {definition.help ? <p className="mt-1 max-w-prose text-xs text-[var(--byfpv-muted)]">{definition.help}</p> : null}
          <p className="mt-1 text-2xl font-bold text-[var(--byfpv-text)]">
            {formatReviewFieldValue(definition, field.consolidatedValue)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {definition.compatibility ? <ReviewBadge tone="accent">compatibilité</ReviewBadge> : null}
          <ReviewBadge tone={FIELD_STATUS_TONES[field.consolidatedStatus]}>{FIELD_STATUS_LABELS[field.consolidatedStatus]}</ReviewBadge>
        </div>
      </div>

      {field.claims.length ? (
        <div className="mt-4 grid gap-3">
          {field.claims.map((claim, index) => (
            <div key={index} className="grid gap-2">
              <Evidence claim={claim} document={documentsById.get(claim.documentId)} />
              {inReview && field.decision === null && claim.verdict === "rejected" && claim.value !== null && retainRefusal(index) ? (
                <p className="text-sm text-[var(--byfpv-muted)]">
                  <span className="font-semibold text-amber-300">Ce candidat ne peut pas être retenu :</span> {retainRefusal(index)} Voies possibles :
                  ajouter par URL une page qui énonce la valeur (ci-dessous), ou choisir « Inconnu ».
                </p>
              ) : inReview && field.decision === null && claim.verdict === "rejected" && claim.value !== null ? (
                <form action={decideCandidateFieldAction} className="flex flex-wrap items-center gap-3 text-sm text-[var(--byfpv-muted)]">
                  {hidden}
                  <input type="hidden" name="action" value="accept-candidate" />
                  <input type="hidden" name="claimIndex" value={index} />
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" name="confirmed" className="size-4" />
                    La citation énonce bien {formatReviewFieldValue(definition, claim.value)} pour cette cible
                  </label>
                  <button type="submit" className={SECONDARY}>
                    Retenir {formatReviewFieldValue(definition, claim.value)}
                    {claimErratum(claim.quote) ? " (erratum documenté)" : ""}
                  </button>
                  {claimErratum(claim.quote) ? (
                    <span className="basis-full text-xs text-sky-300">
                      « {claimErratum(claim.quote)!.exact} » est une coquille documentée de {claimErratum(claim.quote)!.brand}, lue «{" "}
                      {claimErratum(claim.quote)!.corrected} ». Preuve : « {claimErratum(claim.quote)!.proof.quote} » (
                      {claimErratum(claim.quote)!.proof.url}).
                    </span>
                  ) : null}
                </form>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-[var(--byfpv-muted)]">Aucune citation proposée par le pipeline pour ce champ.</p>
      )}

      {error ? (
        <p role="alert" className="mt-4 rounded-lg border border-[color:var(--byfpv-danger)]/40 bg-[color:var(--byfpv-danger)]/10 p-3 text-sm font-semibold text-[var(--byfpv-danger)]">
          {REVIEW_FIELD_DECISION_ERROR_MESSAGES[error.code as keyof typeof REVIEW_FIELD_DECISION_ERROR_MESSAGES] ?? error.code}
          {error.parsed ? ` (valeur relue : ${error.parsed})` : ""}
          {error.detail ? ` ${error.detail}` : ""}
        </p>
      ) : null}

      {field.decision ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[var(--byfpv-surface-raised)] p-3 text-sm">
          <ReviewBadge tone={field.decision === "accepted" || field.decision === "corrected" ? "success" : field.decision === "unsourced" ? "warning" : "neutral"}>
            {DECISION_LABELS[field.decision]}
          </ReviewBadge>
          <span className="font-semibold text-[var(--byfpv-text)]">{formatReviewFieldValue(definition, field.decidedValue)}</span>
          {field.erratumId ? (
            <span className="text-sky-300">
              Erratum documenté ({field.erratumId}) — preuve : « {ERRATA.find((erratum) => erratum.id === field.erratumId)?.proof.quote} »,{" "}
              {ERRATA.find((erratum) => erratum.id === field.erratumId)?.proof.url}
            </span>
          ) : null}
          {field.decision === "unsourced" ? (
            <span className="text-amber-300">
              Justification : « {field.unsourcedJustification} » — valeur non vérifiée : à publier comme telle, et comme donnée manquante pour
              le moteur de compatibilité.
            </span>
          ) : null}
          {field.humanQuote ? (
            <span className="text-[var(--byfpv-muted)]">
              « {field.humanQuote} » —{" "}
              {field.humanQuoteVerified
                ? "citation vérifiée"
                : field.humanQuoteDocumentId
                  ? "citation présente dans la source, valeur confirmée par vous (non relue par le parseur)"
                  : "confirmée par vous, non vérifiée par programme"}
            </span>
          ) : null}
          {inReview ? (
            <form action={resetCandidateFieldAction} className="ml-auto">
              {hidden}
              <button type="submit" className={SECONDARY}>
                Annuler la décision
              </button>
            </form>
          ) : null}
        </div>
      ) : inReview ? (
        <div className="mt-4 grid gap-3">
          {variantPin ? (
            <form action={decideCandidateFieldAction} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--byfpv-border)] p-3 text-sm text-[var(--byfpv-muted)]">
              {hidden}
              <input type="hidden" name="action" value="accept-variant" />
              <button type="submit" className={SECONDARY}>
                Retenir {formatReviewFieldValue(definition, variantPin.value)} (variante de la fiche)
              </button>
              <span>
                {variantPin.from === "variants"
                  ? `Lu dans les variantes structurées de ${documentsById.get(variantPin.documentId)?.domain} : `
                  : `Lu dans le titre du produit (${documentsById.get(variantPin.documentId)?.domain}), ses variantes ne portant pas ce champ : `}
                {variantPin.titles.map((title) => `« ${title} »`).join(", ")}
              </span>
            </form>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {proved ? (
              <form action={decideCandidateFieldAction}>
                {hidden}
                <input type="hidden" name="action" value="accept" />
                <button type="submit" className={PRIMARY}>
                  Valider {formatReviewFieldValue(definition, field.consolidatedValue)}
                </button>
              </form>
            ) : null}
            <form action={decideCandidateFieldAction} data-review-shortcut="unknown">
              {hidden}
              <input type="hidden" name="action" value="unknown" />
              <button type="submit" className={proved ? SECONDARY : PRIMARY} aria-keyshortcuts="I">
                Inconnu <kbd className="ml-2 rounded border border-current px-1 text-xs opacity-70">I</kbd>
              </button>
            </form>
            <form action={decideCandidateFieldAction}>
              {hidden}
              <input type="hidden" name="action" value="not-applicable" />
              <button type="submit" className={SECONDARY}>
                Non applicable
              </button>
            </form>
          </div>
          {missing && statements.length === 0 ? (
            <p className="text-sm text-[var(--byfpv-muted)]">
              Aucune source enregistrée n’énonce ce champ sous une forme que le programme relit : choisissez « Inconnu », ou ajoutez
              ci-dessous la page qui l’énonce. Une valeur lue sur une image, une traduction ou la page en ligne ne compte pas.
            </p>
          ) : (
            <details className="rounded-xl border border-[var(--byfpv-border)] p-3" open={draft !== null && (draft.value !== "" || draft.quote !== "")}>
              <summary className="cursor-pointer text-sm font-semibold text-[var(--byfpv-text)]">Corriger ou saisir la valeur</summary>
              <p className="mt-2 text-xs text-[var(--byfpv-muted)]">
                La citation doit être copiée du texte enregistré d’une source, libellé et valeur ensemble (pas de la page en ligne, ni d’une
                image ou d’une traduction).
              </p>
              {missing ? (
                <ul className="mt-2 grid gap-1 text-xs text-[var(--byfpv-muted)]">
                  {statements.map((statement, index) => (
                    <li key={index}>
                      <span className="font-semibold text-[var(--byfpv-text)]">{documentsById.get(statement.documentId)?.domain}</span> : « {statement.line} »
                    </li>
                  ))}
                </ul>
              ) : null}
              <form action={decideCandidateFieldAction} className="mt-3 grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
                {hidden}
                <input type="hidden" name="action" value="correct" />
                <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)]">
                  Valeur{definition.options ? ` (${definition.options.join(", ")})` : ""}
                  <input name="value" required className={INPUT} autoComplete="off" defaultValue={draft?.value} />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)]">
                  Citation copiée du texte de la source : libellé et valeur (ex. « Shaft Diameter: 5mm »)
                  <input name="quote" required className={INPUT} autoComplete="off" defaultValue={draft?.quote} />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)] sm:col-span-2">
                  Source enregistrée
                  <select name="documentId" className={INPUT} defaultValue={draft?.documentId || correctionDocuments[0]?.id}>
                    {correctionDocuments.map((document) => (
                      <option key={document.id} value={document.id}>
                        {document.domain} ({document.sourceKey}, {document.text.length} caractères)
                      </option>
                    ))}
                  </select>
                </label>
                {missing ? null : (
                  <label className="inline-flex items-center gap-2 text-sm text-[var(--byfpv-muted)] sm:col-span-2">
                    <input type="checkbox" name="confirmed" className="size-4" defaultChecked={draft?.confirmed} />
                    La citation énonce bien cette valeur pour cette cible (à cocher seulement si le programme ne la relit pas)
                  </label>
                )}
                <div className="sm:col-span-2">
                  <button type="submit" className={PRIMARY}>
                    Enregistrer la correction
                  </button>
                </div>
              </form>
            </details>
          )}
          {missing ? (
            <details className="rounded-xl border border-amber-300/40 p-3" open={draft !== null && draft.justification !== ""}>
              <summary className="cursor-pointer text-sm font-semibold text-amber-300">Valeur sans source (non vérifiée)</summary>
              <p className="mt-2 text-xs text-[var(--byfpv-muted)]">
                Dernier recours, quand aucune source enregistrée ni ajoutée n’énonce ce champ. La valeur sera enregistrée comme « non
                sourcée » et comptée par lot pour être remplacée dès qu’une source est trouvée. À la publication, elle devra être affichée
                comme non vérifiée et traitée comme une donnée manquante par le moteur de compatibilité.
              </p>
              <form action={decideCandidateFieldAction} className="mt-3 grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
                {hidden}
                <input type="hidden" name="action" value="unsourced" />
                <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)]">
                  Valeur{definition.options ? ` (${definition.options.join(", ")})` : ""}
                  <input name="value" required className={INPUT} autoComplete="off" defaultValue={draft?.justification ? draft.value : undefined} />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)]">
                  Justification : d’où vient la valeur ? (obligatoire)
                  <textarea name="justification" required minLength={10} rows={2} className={INPUT} defaultValue={draft?.justification} />
                </label>
                <div className="sm:col-span-2">
                  <button type="submit" className={SECONDARY}>
                    Enregistrer comme non sourcée
                  </button>
                </div>
              </form>
            </details>
          ) : null}
          <details className="rounded-xl border border-[var(--byfpv-border)] p-3" open={draft !== null && draft.sourceUrl !== ""}>
            <summary className="cursor-pointer text-sm font-semibold text-[var(--byfpv-text)]">Ajouter une source par URL</summary>
            <form action={addCandidateSourceAction} className="mt-3 grid gap-3">
              {hidden}
              <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)]">
                URL d’une page qui énonce ce champ en texte (téléchargée en respectant robots.txt, puis enregistrée ; compter ~10 à 20 s)
                <input name="sourceUrl" type="url" required className={INPUT} autoComplete="off" placeholder="https://" defaultValue={draft?.sourceUrl} />
              </label>
              <div>
                <button type="submit" className={SECONDARY}>
                  Ajouter la source
                </button>
              </div>
            </form>
          </details>
        </div>
      ) : null}
    </ReviewPanel>
  );
}

// AIO fiche: does the board integrate a receiver / a VTX? Declared once per
// part (a 3in1 has no VTX), which marks its fields « Non applicable ».
const AIO_PART_STATE_LABELS: Record<AioIntegratedPartState, string> = {
  absent: "déclaré absent",
  present: "présent",
  undetermined: "à déterminer",
  inconsistent: "« Non applicable » sur une partie des champs",
};

function AioIntegratedParts({ detail, inReview }: { detail: ReviewCandidateDetail; inReview: boolean }) {
  return (
    <ReviewPanel>
      <h2 className="text-lg font-bold text-[var(--byfpv-text)]">Éléments intégrés à la carte</h2>
      <p className="mt-1 max-w-prose text-xs text-[var(--byfpv-muted)]">
        Une carte sans récepteur ou sans VTX (3in1 pour un système numérique) le déclare ici : ses champs passent en « Non applicable » et le
        Builder demandera l’élément séparé.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {AIO_INTEGRATED_PART_NAMES.map((part) => {
          const state = aioIntegratedPartState(detail.fields, part);
          return (
            <div key={part} id={`part-${part}`} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--byfpv-border)] p-3 text-sm">
              <span className="font-semibold text-[var(--byfpv-text)]">{AIO_INTEGRATED_PARTS[part].label}</span>
              <ReviewBadge tone={state === "absent" ? "neutral" : state === "present" ? "success" : "warning"}>{AIO_PART_STATE_LABELS[state]}</ReviewBadge>
              {inReview ? (
                <form action={declareAioPartAbsentAction} className="ml-auto">
                  <input type="hidden" name="candidateId" value={detail.candidate.id} />
                  <input type="hidden" name="part" value={part} />
                  {state === "absent" ? <input type="hidden" name="cancel" value="on" /> : null}
                  <button type="submit" className={SECONDARY}>
                    {state === "absent" ? "Annuler la déclaration" : AIO_INTEGRATED_PARTS[part].absentLabel}
                  </button>
                </form>
              ) : null}
            </div>
          );
        })}
      </div>
    </ReviewPanel>
  );
}

export default async function ReviewCandidatePage({
  params,
  searchParams,
}: {
  params: Promise<{ candidateId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { candidateId } = await params;
  if (!UUID.test(candidateId)) notFound();
  const repository = repositoryOr404();
  const query = await searchParams;
  const detail = await repository.getCandidate(candidateId);
  if (!detail) notFound();

  const { candidate } = detail;
  const inReview = candidate.status === "in-review";
  const done = candidate.status === "validated" || candidate.status === "rejected";
  const globalError = typeof query.error === "string" ? (GLOBAL_ERRORS[query.error] ?? query.error) : null;
  const param = (name: string) => (typeof query[name] === "string" ? query[name] : undefined);
  const fieldError =
    param("fieldError") && param("field")
      ? { field: param("field")!, code: param("fieldError")!, parsed: param("parsed"), detail: param("detail") }
      : null;
  const draft: CorrectionDraft | null =
    fieldError &&
    (param("value") !== undefined || param("quote") !== undefined || param("sourceUrl") !== undefined || param("justification") !== undefined)
      ? {
          value: param("value") ?? "",
          quote: param("quote") ?? "",
          documentId: param("documentId") ?? "",
          confirmed: param("confirmed") === "on",
          sourceUrl: param("sourceUrl") ?? "",
          justification: param("justification") ?? "",
        }
      : null;
  const siblings = await repository.listCandidates(candidate.batch);
  const next = siblings.find((sibling) => sibling.id !== candidate.id && (sibling.status === "pending" || sibling.status === "in-review"));
  const undecidedFields = detail.fields.filter((field) => field.decision === null);
  const autoUnknown = undecidedFields.filter((field) => field.consolidatedStatus === "missing").length;
  const undecided = undecidedFields.length - autoUnknown;

  return (
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <nav className="text-sm">
          <Link href={`/review/candidates?batch=${encodeURIComponent(candidate.batch)}`} className="font-semibold text-[var(--byfpv-accent-text)] hover:underline">
            ← Lot {candidate.batch}
          </Link>
        </nav>

        <ReviewPanel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-bold uppercase tracking-[0.1em] text-[var(--byfpv-accent-text)]">{CATEGORY_LABELS[candidate.category]}</p>
              <h1 className="mt-2 text-2xl font-bold text-[var(--byfpv-text)] sm:text-3xl">{candidate.targetLabel}</h1>
              <p className="mt-2 text-sm text-[var(--byfpv-muted)]">
                {candidate.provedCount}/{candidate.fieldCount} champs prouvés par le pipeline · temps de revue {formatDuration(candidate.reviewSeconds)}
              </p>
            </div>
            <ReviewBadge tone={candidate.status === "validated" ? "success" : candidate.status === "rejected" ? "danger" : inReview ? "accent" : "neutral"}>
              {CANDIDATE_STATUS_LABELS[candidate.status]}
            </ReviewBadge>
          </div>

          <ul className="mt-4 grid gap-2 text-sm">
            {detail.documents.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center gap-2 text-[var(--byfpv-muted)]">
                <ReviewBadge tone={document.role === "manufacturer" ? "success" : "neutral"}>{document.role === "manufacturer" ? "fabricant" : "revendeur"}</ReviewBadge>
                <a href={document.url} target="_blank" rel="noreferrer" className="break-all font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:underline">
                  {document.url}
                </a>
                <span>
                  HTTP {document.httpStatus} · {document.text.length} caractères · collecté le {document.fetchedAt.toISOString().slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>

          {globalError ? (
            <p role="alert" className="mt-4 rounded-lg border border-[color:var(--byfpv-danger)]/40 bg-[color:var(--byfpv-danger)]/10 p-3 text-sm font-semibold text-[var(--byfpv-danger)]">
              {globalError}
            </p>
          ) : null}

          {!inReview ? (
            <form action={startCandidateReviewAction} className="mt-5 flex flex-wrap items-center gap-3">
              <input type="hidden" name="candidateId" value={candidate.id} />
              <button type="submit" className={PRIMARY}>
                {done ? "Rouvrir la revue" : "Commencer la revue"}
              </button>
              <span className="text-sm text-[var(--byfpv-muted)]">Le chronomètre démarre au clic et s’arrête à la validation ou au rejet de la fiche.</span>
            </form>
          ) : null}
        </ReviewPanel>

        {query.finished ? (
          <ReviewPanel>
            <p className="text-sm font-semibold text-[var(--byfpv-text)]" role="status">
              Fiche {query.finished === "rejected" ? "rejetée" : "validée"} en {formatDuration(candidate.reviewSeconds)}.
            </p>
            {next ? (
              <Link href={`/review/candidates/${next.id}`} className={`${PRIMARY} mt-3`}>
                Fiche suivante : {next.targetLabel}
              </Link>
            ) : (
              <p className="mt-2 text-sm text-[var(--byfpv-muted)]">Toutes les fiches du lot ont été revues.</p>
            )}
          </ReviewPanel>
        ) : null}

        {inReview ? <ReviewShortcuts /> : null}

        {candidate.category === "aio" ? <AioIntegratedParts detail={detail} inReview={inReview} /> : null}

        <section className="grid gap-4" aria-label="Champs">
          {detail.fields.map((field) => {
            const definition = getReviewFieldDefinition(candidate.category, field.field);
            return definition ? (
              <FieldCard
                key={field.id}
                detail={detail}
                field={field}
                definition={definition}
                inReview={inReview}
                error={fieldError?.field === field.field ? fieldError : null}
                draft={fieldError?.field === field.field ? draft : null}
              />
            ) : null;
          })}
        </section>

        {inReview ? (
          <ReviewPanel>
            <div className="flex flex-wrap items-end gap-4">
              <form action={finishCandidateReviewAction}>
                <input type="hidden" name="candidateId" value={candidate.id} />
                <input type="hidden" name="outcome" value="validated" />
                <button type="submit" className={PRIMARY}>
                  Valider la fiche{undecided ? ` (${undecided} champ${undecided > 1 ? "s" : ""} sans décision)` : ""}
                </button>
                {autoUnknown ? (
                  <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
                    {autoUnknown} champ{autoUnknown > 1 ? "s" : ""} manquant{autoUnknown > 1 ? "s" : ""} sans décision {autoUnknown > 1 ? "passeront" : "passera"} en « Inconnu ».
                  </p>
                ) : null}
              </form>
              <form action={finishCandidateReviewAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="candidateId" value={candidate.id} />
                <input type="hidden" name="outcome" value="rejected" />
                <label className="grid gap-1 text-xs font-semibold text-[var(--byfpv-muted)]">
                  Motif du rejet (obligatoire)
                  <input name="note" required minLength={3} className={INPUT} autoComplete="off" />
                </label>
                <button type="submit" className={SECONDARY}>
                  Rejeter la fiche
                </button>
              </form>
            </div>
          </ReviewPanel>
        ) : null}
      </div>
    </main>
  );
}
