import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "./auth/actions";

export async function HeaderAuthStatus() {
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

  return (
    <div className="flex items-center gap-3">
      <span className="hidden max-w-[180px] truncate text-sm text-[var(--byfpv-muted)] sm:inline">
        {user.email ?? "Connecté"}
      </span>
      <form action={signOutAction}>
        <button
          type="submit"
          className="rounded-[10px] border border-[var(--byfpv-border)] px-3 py-2.5 text-sm font-semibold text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent)]"
        >
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
