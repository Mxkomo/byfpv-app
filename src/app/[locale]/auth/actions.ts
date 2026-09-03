"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "../../../i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { createInMemoryRateLimiter } from "../../../server/rate-limit/in-memory-rate-limiter";
import { getRequestIp } from "../../../server/rate-limit/request-ip";

// Anti-abus avant l'ouverture publique de ByFPV (voir audit sécurité) :
// une seule IP ne peut pas créer/mettre à jour un profil en boucle.
const COMPLETE_USER_PROFILE_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
});

export async function signOutAction() {
  const supabase = await createClient();

  await supabase.auth.signOut();

  const locale = await getLocale();
  redirect({ href: "/", locale });
}

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 30;

export type CheckUsernameAvailabilityResult =
  | { status: "available" }
  | { status: "taken" }
  | { status: "invalid"; error: string };

export async function checkUsernameAvailability(
  username: string,
  excludeUserId?: string,
): Promise<CheckUsernameAvailabilityResult> {
  const trimmed = username.trim();

  if (
    trimmed.length < USERNAME_MIN_LENGTH ||
    trimmed.length > USERNAME_MAX_LENGTH
  ) {
    return {
      status: "invalid",
      error: `Le pseudo doit contenir entre ${USERNAME_MIN_LENGTH} et ${USERNAME_MAX_LENGTH} caractères.`,
    };
  }

  const supabase = await createClient();
  let query = supabase.from("profiles").select("id").eq("username", trimmed);

  if (excludeUserId) {
    query = query.neq("id", excludeUserId);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    return { status: "invalid", error: "Vérification impossible pour le moment." };
  }

  return data === null ? { status: "available" } : { status: "taken" };
}

export type CompleteUserProfileResult = { ok: true } | { ok: false; error: string };

export async function completeUserProfile({
  username,
  flyingStyle,
  countryCode,
}: {
  username: string;
  flyingStyle: string | null;
  countryCode: string | null;
}): Promise<CompleteUserProfileResult> {
  const requestIp = await getRequestIp();
  const rateLimitResult = COMPLETE_USER_PROFILE_RATE_LIMIT.consume(requestIp);

  if (!rateLimitResult.allowed) {
    return {
      ok: false,
      error: "Trop de tentatives : réessaie dans une minute.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: "Session non disponible — le profil a déjà été prérempli à l'inscription.",
    };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username: username.trim(),
      flying_style: flyingStyle,
      country_code: countryCode,
    })
    .eq("id", user.id);

  if (error) {
    return { ok: false, error: "Impossible d'enregistrer le profil." };
  }

  return { ok: true };
}
