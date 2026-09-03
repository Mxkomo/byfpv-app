"use client";

import { Link } from "../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../i18n/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkUsernameAvailability, completeUserProfile } from "./actions";
import { COUNTRY_OPTIONS, FLYING_STYLE_OPTIONS } from "./profile-field-options";

type AuthMode = "sign-in" | "sign-up";
type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

const USERNAME_CHECK_DEBOUNCE_MS = 400;

// Messages affichés quand une page protégée redirige ici avec ?reason=...
// (voir /suggest, qui redirige les visiteurs non connectés).
const AUTH_REDIRECT_REASON_MESSAGES: Record<string, string> = {
  suggest: "Connecte-toi pour proposer un composant.",
};

function translateAuthErrorMessage(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Email ou mot de passe incorrect.";
  }

  if (normalized.includes("user already registered")) {
    return "Un compte existe déjà avec cet email.";
  }

  if (normalized.includes("password should be at least")) {
    return "Le mot de passe est trop court.";
  }

  if (normalized.includes("email not confirmed")) {
    return "Confirme ton email avant de te connecter (vérifie ta boîte mail).";
  }

  return message;
}

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectReasonMessage =
    AUTH_REDIRECT_REASON_MESSAGES[searchParams.get("reason") ?? ""] ?? null;
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [flyingStyle, setFlyingStyle] = useState("");
  const [countryCode, setCountryCode] = useState("FR");
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [usernameError, setUsernameError] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const usernameCheckRef = useRef(0);
  const usernameTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (usernameTimeoutRef.current) {
        clearTimeout(usernameTimeoutRef.current);
      }
    };
  }, []);

  const handleUsernameChange = (value: string) => {
    setUsername(value);

    if (usernameTimeoutRef.current) {
      clearTimeout(usernameTimeoutRef.current);
    }

    const trimmed = value.trim();

    if (trimmed.length === 0) {
      setUsernameStatus("idle");
      setUsernameError("");
      return;
    }

    if (trimmed.length < 3 || trimmed.length > 30) {
      setUsernameStatus("invalid");
      setUsernameError("Le pseudo doit contenir entre 3 et 30 caractères.");
      return;
    }

    setUsernameStatus("checking");
    setUsernameError("");

    const requestId = ++usernameCheckRef.current;
    usernameTimeoutRef.current = setTimeout(async () => {
      const result = await checkUsernameAvailability(trimmed);

      if (usernameCheckRef.current !== requestId) {
        return;
      }

      if (result.status === "available") {
        setUsernameStatus("available");
      } else if (result.status === "taken") {
        setUsernameStatus("taken");
        setUsernameError("Ce pseudo est déjà pris.");
      } else {
        setUsernameStatus("invalid");
        setUsernameError(result.error);
      }
    }, USERNAME_CHECK_DEBOUNCE_MS);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const supabase = createClient();

    if (mode === "sign-in") {
      setIsPending(true);
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      setIsPending(false);

      if (signInError) {
        setError(translateAuthErrorMessage(signInError.message));
        return;
      }

      router.push("/builder");
      router.refresh();
      return;
    }

    if (usernameStatus !== "available") {
      setError("Choisis un pseudo disponible avant de continuer.");
      return;
    }

    setIsPending(true);

    const trimmedUsername = username.trim();
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: {
          username: trimmedUsername,
          flying_style: flyingStyle || null,
          country_code: countryCode || null,
        },
      },
    });

    if (signUpError) {
      setIsPending(false);
      setError(translateAuthErrorMessage(signUpError.message));
      return;
    }

    if (signUpData.session) {
      await completeUserProfile({
        username: trimmedUsername,
        flyingStyle: flyingStyle || null,
        countryCode: countryCode || null,
      });
    }

    setIsPending(false);
    setInfo(
      `Un email de confirmation a été envoyé à ${email}. Clique sur le lien pour activer ton compte.`,
    );
  };

  const isSignUpSubmitDisabled =
    mode === "sign-up" && (isPending || usernameStatus !== "available");

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            {mode === "sign-in" ? "Connexion" : "Créer un compte"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {mode === "sign-in"
              ? "Retrouve tes configurations enregistrées."
              : "Sauvegarde tes configurations et retrouve-les sur tous tes appareils."}
          </p>
        </div>

        {redirectReasonMessage ? (
          <p
            role="status"
            className="rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-3 text-center text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {redirectReasonMessage}
          </p>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="byfpv-builder-panel flex flex-col gap-4 p-6"
        >
          <div className="flex flex-col gap-2">
            <label
              htmlFor="auth-email"
              className="text-sm font-semibold text-[var(--byfpv-text)]"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="auth-password"
              className="text-sm font-semibold text-[var(--byfpv-text)]"
            >
              Mot de passe
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={
                mode === "sign-in" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
            />
          </div>

          {mode === "sign-up" ? (
            <>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="auth-username"
                  className="text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  Pseudo
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  autoComplete="username"
                  value={username}
                  onChange={(event) => handleUsernameChange(event.target.value)}
                  className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                />
                {usernameStatus === "checking" ? (
                  <p className="text-xs font-semibold text-[var(--byfpv-muted)]">
                    Vérification de la disponibilité…
                  </p>
                ) : null}
                {usernameStatus === "available" ? (
                  <p className="text-xs font-semibold text-[var(--byfpv-success)]">
                    Pseudo disponible.
                  </p>
                ) : null}
                {(usernameStatus === "taken" || usernameStatus === "invalid") &&
                usernameError ? (
                  <p className="text-xs font-semibold text-[var(--byfpv-danger)]">
                    {usernameError}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="auth-flying-style"
                  className="text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  Style de vol
                </label>
                <select
                  id="auth-flying-style"
                  value={flyingStyle}
                  onChange={(event) => setFlyingStyle(event.target.value)}
                  className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                >
                  <option value="">Non renseigné</option>
                  {FLYING_STYLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="auth-country"
                  className="text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  Pays
                </label>
                <select
                  id="auth-country"
                  value={countryCode}
                  onChange={(event) => setCountryCode(event.target.value)}
                  className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                >
                  {COUNTRY_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : null}

          {mode === "sign-in" ? (
            <Link
              href="/auth/forgot-password"
              className="self-end text-sm font-semibold !text-[var(--byfpv-muted)] underline-offset-4 hover:!text-[var(--byfpv-text)] hover:underline"
            >
              Mot de passe oublié ?
            </Link>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
            >
              {error}
            </p>
          ) : null}

          {info ? (
            <p
              role="status"
              className="rounded-md border border-[var(--byfpv-success)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-success)]"
            >
              {info}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={mode === "sign-in" ? isPending : isSignUpSubmitDisabled}
            className="byfpv-accent-button mt-2 inline-flex min-h-12 items-center justify-center px-6 text-sm"
          >
            {isPending
              ? "Un instant…"
              : mode === "sign-in"
                ? "Se connecter"
                : "Créer mon compte"}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--byfpv-muted)]">
          {mode === "sign-in" ? (
            <>
              Pas encore de compte ?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("sign-up");
                  setError(null);
                  setInfo(null);
                }}
                className="font-semibold text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
              >
                Créer un compte
              </button>
            </>
          ) : (
            <>
              Déjà un compte ?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("sign-in");
                  setError(null);
                  setInfo(null);
                }}
                className="font-semibold text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
              >
                Se connecter
              </button>
            </>
          )}
        </p>

        <Link
          href="/builder"
          className="text-center text-sm font-semibold !text-[var(--byfpv-muted)] underline-offset-4 hover:!text-[var(--byfpv-text)] hover:underline"
        >
          Continuer sans compte
        </Link>
      </section>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={null}>
      <AuthPageContent />
    </Suspense>
  );
}
