"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../i18n/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkUsernameAvailability, completeUserProfile } from "./actions";
import { COUNTRY_OPTIONS, FLYING_STYLE_OPTIONS } from "./profile-field-options";
import {
  getPasswordPolicyErrorKey,
  getWeakPasswordErrorKey,
  PASSWORD_MIN_LENGTH,
} from "./password-policy";
import {
  getUsernameFormatError,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "./username-format";

type AuthMode = "sign-in" | "sign-up";
type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

const USERNAME_CHECK_DEBOUNCE_MS = 400;

// Redirect reasons a protected page can pass here via ?reason=...
// (see /suggest, which redirects signed-out visitors).
const AUTH_REDIRECT_REASON_KEYS: Record<string, string> = {
  suggest: "suggest",
};

function AuthPageContent() {
  const t = useTranslations("Auth");
  const tFlyingStyles = useTranslations("Auth.flyingStyles");
  const tCountries = useTranslations("Auth.countries");
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectReasonKey =
    AUTH_REDIRECT_REASON_KEYS[searchParams.get("reason") ?? ""] ?? null;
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

  function translateAuthError(error: {
    message: string;
    code?: string;
    reasons?: readonly string[];
  }) {
    const weakPasswordKey = getWeakPasswordErrorKey(error);
    if (weakPasswordKey) {
      return t(`errors.${weakPasswordKey}`, { min: PASSWORD_MIN_LENGTH });
    }

    const normalized = error.message.toLowerCase();

    if (normalized.includes("invalid login credentials")) {
      return t("errors.invalidCredentials");
    }

    if (normalized.includes("user already registered")) {
      return t("errors.alreadyRegistered");
    }

    if (normalized.includes("email not confirmed")) {
      return t("errors.emailNotConfirmed");
    }

    return error.message;
  }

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

    const formatError = getUsernameFormatError(trimmed);

    if (formatError) {
      setUsernameStatus("invalid");
      setUsernameError(
        t(`usernameField.${formatError}`, {
          min: USERNAME_MIN_LENGTH,
          max: USERNAME_MAX_LENGTH,
        }),
      );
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
        setUsernameError(t("usernameField.taken"));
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
        setError(translateAuthError(signInError));
        return;
      }

      router.push("/builder");
      router.refresh();
      return;
    }

    if (usernameStatus !== "available") {
      setError(t("errors.chooseAvailableUsername"));
      return;
    }

    const passwordErrorKey = getPasswordPolicyErrorKey(password);
    if (passwordErrorKey) {
      setError(t(`errors.${passwordErrorKey}`, { min: PASSWORD_MIN_LENGTH }));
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
      setError(translateAuthError(signUpError));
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
    setInfo(t("confirmationSent", { email }));
  };

  const isSignUpSubmitDisabled =
    mode === "sign-up" && (isPending || usernameStatus !== "available");

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            {mode === "sign-in" ? t("signIn.title") : t("signUp.title")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {mode === "sign-in" ? t("signIn.subtitle") : t("signUp.subtitle")}
          </p>
        </div>

        {redirectReasonKey ? (
          <p
            role="status"
            className="rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-3 text-center text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {t(`redirectReasons.${redirectReasonKey}`)}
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
              {t("emailLabel")}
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
              {t("passwordLabel")}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              autoComplete={
                mode === "sign-in" ? "current-password" : "new-password"
              }
              aria-describedby={
                mode === "sign-up" ? "auth-password-requirements" : undefined
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
            />
            {/* Pas de règle à la connexion : un compte créé avant le
                passage à 8 caractères doit pouvoir se connecter. */}
            {mode === "sign-up" ? (
              <p
                id="auth-password-requirements"
                className="text-xs leading-5 text-[var(--byfpv-muted)]"
              >
                {t("passwordRequirements", { min: PASSWORD_MIN_LENGTH })}
              </p>
            ) : null}
          </div>

          {mode === "sign-up" ? (
            <>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="auth-username"
                  className="text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  {t("usernameField.label")}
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
                    {t("usernameField.checking")}
                  </p>
                ) : null}
                {usernameStatus === "available" ? (
                  <p className="text-xs font-semibold text-[var(--byfpv-success)]">
                    {t("usernameField.available")}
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
                  {t("flyingStyleLabel")}
                </label>
                <select
                  id="auth-flying-style"
                  value={flyingStyle}
                  onChange={(event) => setFlyingStyle(event.target.value)}
                  className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                >
                  <option value="">{t("unspecifiedOption")}</option>
                  {FLYING_STYLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {tFlyingStyles(option.value)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="auth-country"
                  className="text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  {t("countryLabel")}
                </label>
                <select
                  id="auth-country"
                  value={countryCode}
                  onChange={(event) => setCountryCode(event.target.value)}
                  className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                >
                  {COUNTRY_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>
                      {tCountries(option.code)}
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
              {t("forgotPasswordLink")}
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
              ? t("pending")
              : mode === "sign-in"
                ? t("signIn.submit")
                : t("signUp.submit")}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--byfpv-muted)]">
          {mode === "sign-in" ? (
            <>
              {t("noAccountPrompt")}{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("sign-up");
                  setError(null);
                  setInfo(null);
                }}
                className="font-semibold text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
              >
                {t("signUp.title")}
              </button>
            </>
          ) : (
            <>
              {t("hasAccountPrompt")}{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("sign-in");
                  setError(null);
                  setInfo(null);
                }}
                className="font-semibold text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
              >
                {t("signIn.submit")}
              </button>
            </>
          )}
        </p>

        <Link
          href="/builder"
          className="text-center text-sm font-semibold !text-[var(--byfpv-muted)] underline-offset-4 hover:!text-[var(--byfpv-text)] hover:underline"
        >
          {t("continueWithoutAccount")}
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
