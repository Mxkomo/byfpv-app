// Decision rules of the semi-automatic review, for one field. Pure: the
// server action reads the form, the repository writes the result.
//
//   accept            take the proved (consolidated) value — only when the
//                     pipeline proved it;
//   accept-candidate  take a candidate the verifier rejected, after the
//                     reviewer explicitly confirmed that its quote states the
//                     value for this target (stored as human-confirmed, not
//                     as proved);
//   correct           a value typed by the reviewer with a quote that MUST be
//                     present in one of the candidate's stored source texts
//                     (a source added by URL during the review is stored
//                     first, like the others). The quote is re-read by the
//                     pipeline's parser: same value → verified; another value
//                     or several values → refused; not readable → accepted
//                     only after the same explicit confirmation as a
//                     candidate, and stored as human-confirmed. Then the
//                     pipeline's guards (review-candidate-guards.ts). There is no free-text
//                     "unverified" correction (pilot of 2026-10-05: 13/13 of
//                     them had a quote absent from the source);
//   accept-variant    on a variant axis, the value the source's STRUCTURED
//                     variant titles give the target's variant key
//                     (targetVariantPin) — computed, never typed or chosen;
//   unsourced         a value WITHOUT a source, only on a field the pipeline
//                     found nothing for, with a mandatory justification
//                     (where the value comes from). Field vocabulary checked;
//                     stored as decision "unsourced", never as a proved or
//                     corrected value, to be shown as unverified and treated
//                     as missing data by the compatibility engine;
//   documented erratum  on a retained candidate or a correction, a brand's
//                     exact writing mistake listed in errata.ts ("5.5Hz-6.1GHz"
//                     on a TrueRC fiche) is read as its corrected writing; the
//                     decision keeps the erratum id and its proof (provenance
//                     "erratum documenté"). Exact string and brand only;
//   unknown / not-applicable.

import {
  formatReviewFieldValue,
  parseReviewFieldInput,
  type ReviewCandidateCategory,
  type ReviewFieldDefinition,
} from "./review-candidate-fields";
import { checkQuoteLine, checkReviewerPlacement, fieldStatements, targetVariantPin } from "./review-candidate-guards";
import { verifyReviewerQuote } from "./review-candidate-quotes";
import { rejectionReasonLabel } from "./review-candidate-rejection-reasons";
import { applyErratum, findErratum, type Erratum } from "../spec-quote-verification/errata";
import { CATEGORY_FIELDS, describeFieldVocabulary, inFieldVocabulary } from "../spec-quote-verification/fields";
import type { ReviewCandidateDocument, ReviewCandidateField, ReviewFieldDecisionWrite } from "./review-candidate-types";

export type ReviewFieldAction =
  | { action: "accept" }
  | { action: "accept-candidate"; claimIndex: number; confirmed: boolean }
  | { action: "accept-variant" }
  | { action: "unsourced"; rawValue: string; justification: string }
  | { action: "correct"; rawValue: string; quote: string; documentId: string; confirmed: boolean }
  | { action: "unknown" }
  | { action: "not-applicable" };

export type ReviewFieldDecisionError =
  | "nothing-proved"
  | "out-of-vocabulary"
  | "unknown-candidate"
  | "confirmation-required"
  | "invalid-value"
  | "unknown-document"
  | "quote-too-short"
  | "quote-not-found"
  | "quote-without-value"
  | "quote-not-read"
  | "quote-ambiguous"
  | "value-differs"
  | "quote-line-ambiguous"
  | "quote-line-differs"
  | "guard-rejected"
  | "no-source-statement"
  | "no-target-variant"
  | "unsourced-not-missing"
  | "justification-required"
  | "source-fetch-failed";

export const REVIEW_FIELD_DECISION_ERROR_MESSAGES: Record<ReviewFieldDecisionError, string> = {
  "nothing-proved": "Aucune valeur prouvée à valider pour ce champ.",
  "out-of-vocabulary": "Valeur hors du vocabulaire du champ. Valeurs possibles :",
  "unknown-candidate": "Candidat introuvable.",
  "confirmation-required": "Confirmez que la citation énonce bien cette valeur pour cette cible.",
  "invalid-value": "Valeur illisible pour ce champ.",
  "unknown-document": "Source inconnue pour cette fiche.",
  "quote-too-short":
    "La citation doit contenir la valeur avec son libellé, copiés ensemble du texte (ex. « Shaft Diameter: 5mm », « Polarization: RHCP »).",
  "quote-without-value": "La citation n’écrit pas la valeur saisie : copiez le fragment du texte qui l’énonce.",
  "quote-not-found":
    "La citation ne se trouve pas dans le texte enregistré de la source choisie. Copiez-la depuis ce texte, ajoutez la page qui l’énonce par son URL, ou choisissez « Inconnu ».",
  "quote-not-read":
    "La citation est bien dans la source, mais le programme ne la relit pas pour ce champ : cochez « la citation énonce bien cette valeur » si c’est le cas.",
  "quote-ambiguous": "La citation énonce plusieurs valeurs pour ce champ : elle ne prouve pas celle de la cible.",
  "value-differs": "La citation se relit avec une autre valeur que celle saisie.",
  "quote-line-ambiguous":
    "La ligne de la citation énonce plusieurs valeurs pour ce champ (ex. « LHCP/RHCP ») : elle ne prouve pas celle de la cible, même confirmée.",
  "quote-line-differs": "La ligne de la citation énonce une autre valeur pour ce champ.",
  "guard-rejected": "Refusée par les garde-fous du pipeline :",
  "unsourced-not-missing":
    "« Valeur sans source » n’est possible que sur un champ que le pipeline n’a pas trouvé ; ici, validez, retenez ou corrigez depuis la source.",
  "justification-required": "Justification obligatoire (10 caractères au moins) : d’où vient cette valeur ?",
  "no-target-variant":
    "Aucune variante structurée de la source (titres de variantes Shopify) ne fixe ce champ pour la variante de la fiche.",
  "no-source-statement":
    "Aucune source enregistrée n’énonce ce champ sous une forme que le programme relit : choisissez « Inconnu », ou ajoutez par son URL la page qui l’énonce.",
  "source-fetch-failed": "La page n’a pas pu être ajoutée comme source.",
};

function erratumPayload(erratum: Erratum) {
  return { id: erratum.id, version: erratum.addedOn, exact: erratum.exact, value: erratum.value, proof: erratum.proof };
}

function formatParsed(definition: ReviewFieldDefinition, parsed: unknown) {
  return Array.isArray(parsed) && definition.kind !== "pattern-list" && definition.kind !== "number-list"
    ? parsed.map((value) => formatReviewFieldValue(definition, value)).join(" / ")
    : formatReviewFieldValue(definition, parsed);
}

export function decideReviewField(input: {
  candidate: { category: ReviewCandidateCategory; identity: Record<string, unknown> };
  definition: ReviewFieldDefinition;
  field: ReviewCandidateField;
  documents: readonly ReviewCandidateDocument[];
  action: ReviewFieldAction;
}): { ok: true; write: ReviewFieldDecisionWrite } | { ok: false; error: ReviewFieldDecisionError; detail?: string } {
  const { definition, field, action } = input;
  // Every value kept goes through the field's vocabulary (antenna pilot: the
  // centre frequency 5100 was retained as a band).
  const pipelineField = CATEGORY_FIELDS[input.candidate.category].find((candidate) => candidate.name === definition.field);
  const outOfVocabulary = (value: unknown) =>
    pipelineField && !inFieldVocabulary(pipelineField, value)
      ? ({ ok: false, error: "out-of-vocabulary", detail: describeFieldVocabulary(pipelineField) } as const)
      : null;

  switch (action.action) {
    case "accept": {
      if (field.consolidatedValue === null || field.consolidatedValue === undefined) return { ok: false, error: "nothing-proved" };
      const vocabulary = outOfVocabulary(field.consolidatedValue);
      if (vocabulary) return vocabulary;
      return {
        ok: true,
        write: {
          decision: "accepted",
          decidedValue: field.consolidatedValue,
          humanQuote: null,
          humanQuoteDocumentId: null,
          humanQuoteVerified: null,
          eventPayload: { action: "accept", status: field.consolidatedStatus },
        },
      };
    }
    case "accept-candidate": {
      const claim = field.claims[action.claimIndex];
      if (!claim || claim.value === null || claim.value === undefined) return { ok: false, error: "unknown-candidate" };
      const vocabulary = outOfVocabulary(claim.value);
      if (vocabulary) return vocabulary;
      if (!action.confirmed) return { ok: false, error: "confirmation-required" };
      // A confirmation overrides the pipeline's rejection, never a quote
      // whose line states several values.
      const claimDocument = input.documents.find((document) => document.id === claim.documentId);
      const claimLines = claimDocument?.text.split("\n").filter((candidate) => candidate.includes(claim.quote)).join("\n") ?? "";
      const erratum = findErratum({ brand: input.candidate.identity.brand, field: definition.field, text: `${claim.quote}\n${claimLines}` });
      const read = (text: string) => (erratum ? applyErratum(text, erratum) : text);
      const line = claimDocument ? checkQuoteLine(definition.field, claim.value, read(claim.quote), read(claimDocument.text)) : null;
      if (line) return { ok: false, error: line.reason, detail: formatParsed(definition, line.parsed) };
      return {
        ok: true,
        write: {
          decision: "accepted",
          decidedValue: claim.value,
          humanQuote: claim.quote,
          humanQuoteDocumentId: claim.documentId,
          humanQuoteVerified: false,
          erratumId: erratum?.id ?? null,
          eventPayload: {
            action: "accept-candidate",
            claimIndex: action.claimIndex,
            rejectedBecause: claim.reason,
            ...(erratum ? { provenance: "erratum", erratum: erratumPayload(erratum) } : {}),
          },
        },
      };
    }
    case "accept-variant": {
      const pin = targetVariantPin({
        category: input.candidate.category,
        field: definition.field,
        documents: input.documents,
        identity: input.candidate.identity,
      });
      if (!pin) return { ok: false, error: "no-target-variant" };
      const vocabulary = outOfVocabulary(pin.value);
      if (vocabulary) return vocabulary;
      return {
        ok: true,
        write: {
          decision: "accepted",
          decidedValue: pin.value,
          humanQuote:
            pin.from === "variants" ? `Variante Shopify : ${pin.titles.join(" ; ")}` : `Titre du produit Shopify : ${pin.titles[0]}`,
          humanQuoteDocumentId: pin.documentId,
          humanQuoteVerified: true,
          eventPayload: { action: "accept-variant", from: pin.from, variantTitles: pin.titles },
        },
      };
    }
    case "correct": {
      const value = parseReviewFieldInput(definition, action.rawValue);
      if (value === null) return { ok: false, error: "invalid-value" };
      const vocabulary = outOfVocabulary(value);
      if (vocabulary) return vocabulary;
      const document = input.documents.find((candidate) => candidate.id === action.documentId);
      if (!document) return { ok: false, error: "unknown-document" };
      // A field the pipeline found nothing for: a correction only from a
      // line of the chosen source that the parser reads for this field, and
      // never on confirmation alone.
      const missing = field.consolidatedStatus === "missing";
      if (missing && fieldStatements(definition.field, [document]).length === 0) return { ok: false, error: "no-source-statement" };
      // A documented erratum in the quote: read the quote and its page as
      // corrected (presence is unchanged: the same exact string is replaced
      // on both sides).
      const erratum = findErratum({ brand: input.candidate.identity.brand, field: definition.field, text: action.quote });
      const read = (text: string) => (erratum ? applyErratum(text, erratum) : text);
      const readDocument = erratum ? { ...document, text: read(document.text) } : document;
      const verdict = verifyReviewerQuote({ field: definition.field, value, quote: read(action.quote), documentText: readDocument.text });
      // Only a quote the parser cannot read can be confirmed by hand; one that
      // states several values never proves the target's.
      const humanReadable = !verdict.verified && verdict.reason === "quote-not-read" && !missing;
      if (!verdict.verified && !(humanReadable && action.confirmed)) {
        return {
          ok: false,
          error: verdict.reason,
          detail: "parsed" in verdict && verdict.parsed !== undefined ? formatParsed(definition, verdict.parsed) : undefined,
        };
      }
      // Same guards as a model claim: the quote's whole line, then bounds,
      // variant pinning and attribution.
      const line = checkQuoteLine(definition.field, value, read(action.quote), readDocument.text);
      if (line) return { ok: false, error: line.reason, detail: formatParsed(definition, line.parsed) };
      const placement = checkReviewerPlacement({
        category: input.candidate.category,
        field: definition.field,
        value,
        quote: read(action.quote),
        document: readDocument,
        identity: input.candidate.identity,
      });
      if (placement) return { ok: false, error: "guard-rejected", detail: rejectionReasonLabel(placement.reason) ?? placement.reason };
      return {
        ok: true,
        write: {
          decision: "corrected",
          decidedValue: value,
          humanQuote: action.quote.trim(),
          humanQuoteDocumentId: document.id,
          humanQuoteVerified: verdict.verified,
          erratumId: erratum?.id ?? null,
          eventPayload: {
            action: "correct",
            verified: verdict.verified,
            ...(verdict.verified ? {} : { reason: verdict.reason }),
            ...(erratum ? { provenance: "erratum", erratum: erratumPayload(erratum) } : {}),
          },
        },
      };
    }
    case "unsourced": {
      if (field.consolidatedStatus !== "missing") return { ok: false, error: "unsourced-not-missing" };
      const value = parseReviewFieldInput(definition, action.rawValue);
      if (value === null) return { ok: false, error: "invalid-value" };
      const vocabulary = outOfVocabulary(value);
      if (vocabulary) return vocabulary;
      const justification = action.justification.trim();
      if (justification.length < 10) return { ok: false, error: "justification-required" };
      return {
        ok: true,
        write: {
          decision: "unsourced",
          decidedValue: value,
          humanQuote: null,
          humanQuoteDocumentId: null,
          humanQuoteVerified: null,
          unsourcedJustification: justification,
          eventPayload: { action: "unsourced", provenance: "unsourced", justification },
        },
      };
    }
    case "unknown":
    case "not-applicable":
      return {
        ok: true,
        write: {
          decision: action.action === "unknown" ? "unknown" : "not-applicable",
          decidedValue: null,
          humanQuote: null,
          humanQuoteDocumentId: null,
          humanQuoteVerified: null,
          eventPayload: { action: action.action },
        },
      };
  }
}
