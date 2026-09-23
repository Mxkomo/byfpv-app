"use server";

import { isBuilderProductRouteSlug } from "../../../features/builder/builder-component-routes";
import { createClient } from "@/lib/supabase/server";
import { isDatabaseRateLimitError } from "../../../server/rate-limit/database-rate-limit";
import { createInMemoryRateLimiter } from "../../../server/rate-limit/in-memory-rate-limiter";

const COMPONENT_SUGGESTIONS_TABLE = "component_suggestions";

// Anti-abus : un utilisateur authentifié ne peut pas saturer
// component_suggestions en boucle.
const SUBMIT_COMPONENT_SUGGESTION_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  maxRequests: 10,
});

const ALIEXPRESS_HOSTNAME_PATTERN = /(^|\.)aliexpress\.com$/i;

function isAliExpressProductUrl(value: string): boolean {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return false;
  }

  return (
    (url.protocol === "https:" || url.protocol === "http:") &&
    ALIEXPRESS_HOSTNAME_PATTERN.test(url.hostname)
  );
}

export type ComponentSuggestionStatus =
  | "pending"
  | "reviewed"
  | "added"
  | "rejected";

export type ComponentSuggestionRecord = {
  id: string;
  productUrl: string;
  suggestedCategory: string;
  comment: string | null;
  status: ComponentSuggestionStatus;
  createdAt: string;
};

type ComponentSuggestionRow = {
  id: string;
  product_url: string;
  suggested_category: string;
  comment: string | null;
  status: ComponentSuggestionStatus;
  created_at: string;
};

export async function loadMyComponentSuggestions(): Promise<
  ComponentSuggestionRecord[]
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from(COMPONENT_SUGGESTIONS_TABLE)
    .select("id, product_url, suggested_category, comment, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data as ComponentSuggestionRow[]).map((row) => ({
    id: row.id,
    productUrl: row.product_url,
    suggestedCategory: row.suggested_category,
    comment: row.comment,
    status: row.status,
    createdAt: row.created_at,
  }));
}

export type SubmitComponentSuggestionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function submitComponentSuggestion({
  productUrl,
  suggestedCategory,
  comment,
}: {
  productUrl: string;
  suggestedCategory: string;
  comment: string | null;
}): Promise<SubmitComponentSuggestionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: "Connecte-toi pour proposer un composant.",
    };
  }

  const trimmedProductUrl = productUrl.trim();

  if (!isAliExpressProductUrl(trimmedProductUrl)) {
    return {
      ok: false,
      error: "Indique un lien produit AliExpress valide.",
    };
  }

  if (!isBuilderProductRouteSlug(suggestedCategory)) {
    return {
      ok: false,
      error: "Choisis une catégorie valide dans la liste.",
    };
  }

  const rateLimitResult =
    SUBMIT_COMPONENT_SUGGESTION_RATE_LIMIT.consume(user.id);

  if (!rateLimitResult.allowed) {
    return {
      ok: false,
      error: "Tu as atteint la limite de 10 suggestions par jour : réessaie demain.",
    };
  }

  const trimmedComment = comment?.trim() ?? "";

  const { error } = await supabase.from(COMPONENT_SUGGESTIONS_TABLE).insert({
    user_id: user.id,
    product_url: trimmedProductUrl,
    suggested_category: suggestedCategory,
    comment: trimmedComment === "" ? null : trimmedComment,
  });

  // Filet de sécurité en base (10 suggestions / 24 h, voir
  // private.enforce_user_insert_rate_limit) : le compteur en mémoire
  // ci-dessus n'est pas partagé entre les instances serverless.
  if (isDatabaseRateLimitError(error)) {
    return {
      ok: false,
      error: "Tu as atteint la limite de 10 suggestions par jour : réessaie demain.",
    };
  }

  if (error) {
    return { ok: false, error: "Échec de l'envoi de la suggestion." };
  }

  return { ok: true };
}
