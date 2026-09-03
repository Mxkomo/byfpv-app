"use client";

import { Link } from "../../../../i18n/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

function translateForgotPasswordErrorMessage(message: string) {
  const normalized = message.toLowerCase();

  if (
    normalized.includes("rate limit") ||
    normalized.includes("only request this after")
  ) {
    return "Trop de demandes. Réessaie dans quelques minutes.";
  }

  return message;
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email,
      {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      },
    );

    setIsPending(false);

    if (resetError) {
      setError(translateForgotPasswordErrorMessage(resetError.message));
      return;
    }

    setIsSent(true);
  };

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            Mot de passe oublié
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            Indique ton email, on t’envoie un lien pour choisir un nouveau
            mot de passe.
          </p>
        </div>

        {isSent ? (
          <p
            role="status"
            className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-text)]"
          >
            Un email a été envoyé à <strong>{email}</strong>. Clique sur le
            lien qu’il contient pour choisir un nouveau mot de passe.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="byfpv-builder-panel flex flex-col gap-4 p-6"
          >
            <div className="flex flex-col gap-2">
              <label
                htmlFor="forgot-password-email"
                className="text-sm font-semibold text-[var(--byfpv-text)]"
              >
                Email
              </label>
              <input
                id="forgot-password-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isPending}
              className="byfpv-accent-button mt-2 inline-flex min-h-12 items-center justify-center px-6 text-sm"
            >
              {isPending ? "Un instant…" : "Envoyer le lien"}
            </button>
          </form>
        )}

        <Link
          href="/auth"
          className="text-center text-sm font-semibold !text-[var(--byfpv-muted)] underline-offset-4 hover:!text-[var(--byfpv-text)] hover:underline"
        >
          Retour à la connexion
        </Link>
      </section>
    </main>
  );
}
