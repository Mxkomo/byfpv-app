import { createClient } from "@/lib/supabase/server";

export type CurrentUserProfile = {
  id: string;
  email: string | null;
  username: string | null;
  flyingStyle: string | null;
  countryCode: string | null;
};

export async function getCurrentUserProfile(): Promise<CurrentUserProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select("username, flying_style, country_code")
    .eq("id", user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? null,
    username: data?.username ?? null,
    flyingStyle: data?.flying_style ?? null,
    countryCode: data?.country_code ?? null,
  };
}
