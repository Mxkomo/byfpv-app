"use client";

import { Link } from "../../../../i18n/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

function translateResetPasswordErrorMessage(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes("password should be at least")) {
    return "Le mot de passe est trop court.";
  }

  if (normalized.includes("should be different")) {
    return "Le nouveau mot de passe doit être différent de l’ancien.";
  }

  return message;
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    let isActive = true;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (isActive) {
        setHasSession(Boolean(user));
      }
    });

    return () => {
      isActive = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setIsPending(true);

    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setIsPending(false);

    if (updateError) {
      setError(translateResetPasswordErrorMessage(updateError.message));
      return;
    }

    setIsSuccess(true);
  };

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            Nouveau mot de passe
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            Choisis un nouveau mot de passe pour ton compte.
          </p>
        </div>

        {hasSession === null ? (
          <p className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-muted)]">
            Vérification du lien…
          </p>
        ) : hasSession === false ? (
          <p
            role="alert"
            className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-danger)]"
          >
            Ce lien a expiré ou est invalide. Demande un nouveau lien de
            réinitialisation.
          </p>
        ) : isSuccess ? (
          <p
            role="status"
            className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-text)]"
          >
            Mot de passe mis à jour. Tu peux maintenant te connecter avec ton
            nouveau mot de passe.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="byfpv-builder-panel flex flex-col gap-4 p-6"
          >
            <div className="flex flex-col gap-2">
              <label
                htmlFor="reset-password-new"
                className="text-sm font-semibold text-[var(--byfpv-text)]"
              >
                Nouveau mot de passe
              </label>
              <input
                id="reset-password-new"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="reset-password-confirm"
                className="text-sm font-semibold text-[var(--byfpv-text)]"
              >
                Confirme le mot de passe
              </label>
              <input
                id="reset-password-confirm"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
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
              {isPending ? "Un instant…" : "Mettre à jour le mot de passe"}
            </button>
          </form>
        )}

        {hasSession === false ? (
          <Link
            href="/auth/forgot-password"
            className="text-center text-sm font-semibold !text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
          >
            Demander un nouveau lien
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              router.push("/auth");
              router.refresh();
            }}
            className="text-center text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            Retour à la connexion
          </button>
        )}
      </section>
    </main>
  );
}
