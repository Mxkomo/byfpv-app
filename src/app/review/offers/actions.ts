"use server";

import { requireCurrentReviewSchema } from "@/server/provider-product-review/local-schema-check";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getOfferMatches, getVariantOfferProposals } from "@/server/offer-matching/offer-matches-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function matchesOr404() {
  try {
    return getOfferMatches();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) notFound();
    throw error;
  }
}

function matchIdFrom(formData: FormData) {
  const id = formData.get("matchId");
  if (typeof id !== "string" || !UUID.test(id)) notFound();
  return id;
}

// Validating a match attaches the listing to the component (listing level).
export async function acceptOfferMatchAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const matches = matchesOr404();
  const id = matchIdFrom(formData);
  await matches.attach(id);
  revalidatePath("/review/offers");
  redirect(`/review/offers#match-${id}`);
}

export async function rejectOfferMatchAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const matches = matchesOr404();
  const id = matchIdFrom(formData);
  await matches.reject(id);
  revalidatePath("/review/offers");
  redirect("/review/offers");
}

// How many parts an attached propeller/motor offer's price buys, read by the
// reviewer on the listing. An empty field clears it: lot content unknown,
// the Builder shows the lot's price without adding it to a total.
export async function setOfferPackUnitCountAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const matches = matchesOr404();
  const id = formData.get("offerId");
  if (typeof id !== "string" || !UUID.test(id)) notFound();
  const raw = formData.get("packUnitCount");
  const text = typeof raw === "string" ? raw.trim() : "";
  const count = text === "" ? null : Number(text);
  if (count !== null && (!Number.isInteger(count) || count < 1 || count > 1000)) notFound();
  await matches.setPackUnitCount(id, count);
  revalidatePath("/review/offers");
  redirect(`/review/offers#pack-${id}`);
}

function proposalsOr404() {
  try {
    return getVariantOfferProposals();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) notFound();
    throw error;
  }
}

function proposalIdFrom(formData: FormData) {
  const id = formData.get("proposalId");
  if (typeof id !== "string" || !UUID.test(id)) notFound();
  return id;
}

// Validating a variant proposal makes the item's offer on that listing a
// variant offer (created, or the listing-level offer converted).
export async function acceptVariantOfferProposalAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const proposals = proposalsOr404();
  const id = proposalIdFrom(formData);
  await proposals.accept(id);
  revalidatePath("/review/offers");
  redirect("/review/offers#variant-proposals");
}

export async function rejectVariantOfferProposalAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const proposals = proposalsOr404();
  const id = proposalIdFrom(formData);
  await proposals.reject(id);
  revalidatePath("/review/offers");
  redirect("/review/offers#variant-proposals");
}
