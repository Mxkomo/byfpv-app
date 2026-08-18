import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "./auth/actions";

const DESKTOP_SIGN_OUT_BUTTON_CLASSNAME =
  "rounded-[8px] border border-[var(--byfpv-border)] px-2.5 py-1 text-xs font-medium !text-[var(--byfpv-muted)] transition-colors hover:!text-[var(--byfpv-text)]";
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

  const isDesktop = variant === "desktop";

  return (
    <div
      className={
        isDesktop
          ? "flex items-center gap-2"
          : "flex flex-wrap items-center gap-3"
      }
    >
      <span
        className={`max-w-[180px] truncate !text-[var(--byfpv-muted)] ${
          isDesktop ? "text-xs" : "text-sm"
        }`}
      >
        {user.email ?? "Connecté"}
      </span>
      <form action={signOutAction}>
        <button
          type="submit"
          className={
            isDesktop
              ? DESKTOP_SIGN_OUT_BUTTON_CLASSNAME
              : MOBILE_SIGN_OUT_BUTTON_CLASSNAME
          }
        >
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
