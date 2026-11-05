"use server";

import { requireCurrentReviewSchema } from "@/server/provider-product-review/local-schema-check";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { decideReviewField, type ReviewFieldAction } from "@/server/review-candidates/review-candidate-decisions";
import { getReviewFieldDefinition } from "@/server/review-candidates/review-candidate-fields";
import { isAioIntegratedPart } from "@/server/review-candidates/review-candidate-integrated";
import { getReviewCandidateRepository } from "@/server/review-candidates/review-candidate-runtime";
import { ReviewCandidateError, type ReviewCandidateDetail } from "@/server/review-candidates/review-candidate-types";
import { getSourcePageFetcher, sourcePageFetchFailure } from "@/server/source-pages/fetch-source-page";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function repositoryOr404() {
  try {
    return getReviewCandidateRepository();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) notFound();
    throw error;
  }
}

function candidateIdFrom(formData: FormData) {
  const id = text(formData, "candidateId");
  if (!UUID.test(id)) notFound();
  return id;
}

function back(id: string, query: Record<string, string>, anchor?: string): never {
  revalidatePath(`/review/candidates/${id}`);
  revalidatePath("/review/candidates");
  const search = new URLSearchParams(query).toString();
  redirect(`/review/candidates/${id}${search ? `?${search}` : ""}${anchor ? `#${anchor}` : ""}`);
}

async function run(id: string, action: () => Promise<void>, anchor?: string) {
  try {
    await action();
  } catch (error) {
    if (error instanceof ReviewCandidateError) back(id, { error: error.code }, anchor);
    throw error;
  }
}

export async function startCandidateReviewAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const repository = repositoryOr404();
  const id = candidateIdFrom(formData);
  await run(id, () => repository.startReview(id));
  back(id, {});
}

// A page added by the reviewer is the manufacturer's when its host is one of
// the fiche's manufacturer sources or carries the brand name.
function roleOf(detail: ReviewCandidateDetail, url: string): "manufacturer" | "retailer" {
  const host = new URL(url).host;
  const brand = String(detail.candidate.identity.brand ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const known = detail.documents.some((document) => document.role === "manufacturer" && document.domain === host);
  return known || (brand.length >= 3 && host.replace(/[^a-z0-9.]/g, "").includes(brand)) ? "manufacturer" : "retailer";
}

export async function decideCandidateFieldAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const repository = repositoryOr404();
  const id = candidateIdFrom(formData);
  const fieldName = text(formData, "field");
  const detail = await repository.getCandidate(id);
  if (!detail) notFound();
  const field = detail.fields.find((candidate) => candidate.field === fieldName);
  const definition = getReviewFieldDefinition(detail.candidate.category, fieldName);
  if (!field || !definition) back(id, { error: "unknown-field" });

  const kind = text(formData, "action");
  let action: ReviewFieldAction;
  switch (kind) {
    case "accept":
    case "accept-variant":
    case "unknown":
    case "not-applicable":
      action = { action: kind };
      break;
    case "accept-candidate":
      action = {
        action: kind,
        claimIndex: Number(text(formData, "claimIndex")),
        confirmed: formData.get("confirmed") === "on",
      };
      break;
    case "unsourced":
      action = { action: kind, rawValue: text(formData, "value"), justification: text(formData, "justification") };
      break;
    case "correct":
      action = {
        action: kind,
        rawValue: text(formData, "value"),
        quote: text(formData, "quote"),
        documentId: text(formData, "documentId"),
        confirmed: formData.get("confirmed") === "on",
      };
      break;
    default:
      back(id, { error: "invalid-action" });
  }

  const result = decideReviewField({ candidate: detail.candidate, definition, field, documents: detail.documents, action });
  if (!result.ok) {
    const draft: Record<string, string> =
      action.action === "correct"
        ? { value: action.rawValue, quote: action.quote, documentId: action.documentId, ...(action.confirmed ? { confirmed: "on" } : {}) }
        : action.action === "unsourced"
          ? { value: action.rawValue, justification: action.justification }
          : {};
    back(id, { fieldError: result.error, field: fieldName, ...(result.detail ? { parsed: result.detail } : {}), ...draft }, `field-${fieldName}`);
  }
  await run(id, () => repository.decideField(id, fieldName, result.write), `field-${fieldName}`);
  back(id, {}, `field-${fieldName}`);
}

// "Ajouter une source par URL", from a field card: the page is downloaded
// politely, stored with the fiche's sources, and the reviewer comes back to
// the field (where its lines are now offered if they state the field).
export async function addCandidateSourceAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const repository = repositoryOr404();
  const id = candidateIdFrom(formData);
  const fieldName = text(formData, "field");
  const sourceUrl = text(formData, "sourceUrl");
  const detail = await repository.getCandidate(id);
  if (!detail) notFound();

  // Every download failure (no text, empty answer, 403/429, robots.txt,
  // timeout, network, unreadable body…) comes back in the form with the URL
  // still typed, never as a runtime error (recognized by name and code, not
  // instanceof: see sourcePageFetchFailure).
  let added: string | null = null;
  let failure: { message: string; detail: string } | null = null;
  try {
    const page = await getSourcePageFetcher()(sourceUrl);
    added = await repository.addDocument(id, { ...page, role: roleOf(detail, page.url) });
  } catch (error) {
    failure = sourcePageFetchFailure(error);
    if (!failure) {
      if (error instanceof ReviewCandidateError || (error as { name?: string } | null)?.name === "ReviewCandidateError") {
        back(id, { error: (error as ReviewCandidateError).code });
      }
      throw error;
    }
  }
  if (!added) {
    back(
      id,
      { fieldError: "source-fetch-failed", field: fieldName, detail: `${failure?.message ?? ""} (${failure?.detail ?? ""})`, sourceUrl },
      `field-${fieldName}`,
    );
  }
  back(id, { added: fieldName }, `field-${fieldName}`);
}

export async function resetCandidateFieldAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const repository = repositoryOr404();
  const id = candidateIdFrom(formData);
  const fieldName = text(formData, "field");
  await run(id, () => repository.resetField(id, fieldName), `field-${fieldName}`);
  back(id, {}, `field-${fieldName}`);
}

// "Pas de VTX intégré" / "Pas de récepteur intégré" on an AIO fiche, and its
// cancellation ("cancel" = "on").
export async function declareAioPartAbsentAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const repository = repositoryOr404();
  const id = candidateIdFrom(formData);
  const part = text(formData, "part");
  if (!isAioIntegratedPart(part)) back(id, { error: "invalid-action" });
  const cancel = text(formData, "cancel") === "on";
  await run(id, () => (cancel ? repository.cancelAioPartAbsent(id, part) : repository.declareAioPartAbsent(id, part)), `part-${part}`);
  back(id, {}, `part-${part}`);
}

export async function finishCandidateReviewAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const repository = repositoryOr404();
  const id = candidateIdFrom(formData);
  const outcome = text(formData, "outcome") === "rejected" ? "rejected" : "validated";
  const note = text(formData, "note") || null;
  await run(id, () => repository.finishReview(id, outcome, note));
  back(id, { finished: outcome });
}
