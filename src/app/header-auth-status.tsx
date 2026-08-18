import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "./auth/actions";

const DESKTOP_SIGN_OUT_BUTTON_CLASSNAME =
  "text-sm font-medium !text-[var(--byfpv-muted)] underline-offset-4 transition-colors hover:!text-[var(--byfpv-text)] hover:underline";
const MOBILE_SIGN_OUT_BUTTON_CLASSNAME =
  "rounded-[8px] border border-white/30 px-3 py-2 text-sm font-medium !text-white transition-colors hover:border-white/70";

export async function HeaderAuthStatus({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile";
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Link
        href="/auth"
        className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm"
      >
        Se connecter
      </Link>
    );
  }

  if (variant === "desktop") {
    return (
      <form action={signOutAction}>
        <button type="submit" className={DESKTOP_SIGN_OUT_BUTTON_CLASSNAME}>
          Se déconnecter
        </button>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="max-w-[180px] truncate text-sm !text-[var(--byfpv-muted)]">
        {user.email ?? "Connecté"}
      </span>
      <form action={signOutAction}>
        <button type="submit" className={MOBILE_SIGN_OUT_BUTTON_CLASSNAME}>
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
