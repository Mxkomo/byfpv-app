"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  getPasswordPolicyErrorKey,
  getWeakPasswordErrorKey,
  PASSWORD_MIN_LENGTH,
} from "../password-policy";

export default function ResetPasswordPage() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  function translateResetPasswordError(error: {
    message: string;
    code?: string;
    reasons?: readonly string[];
  }) {
    const weakPasswordKey = getWeakPasswordErrorKey(error);
    if (weakPasswordKey) {
      return t(`errors.${weakPasswordKey}`, { min: PASSWORD_MIN_LENGTH });
    }

    const normalized = error.message.toLowerCase();

    if (normalized.includes("should be different")) {
      return t("resetPassword.errorMustDiffer");
    }

    return error.message;
  }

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

    const passwordErrorKey = getPasswordPolicyErrorKey(password);
    if (passwordErrorKey) {
      setError(t(`errors.${passwordErrorKey}`, { min: PASSWORD_MIN_LENGTH }));
      return;
    }

    if (password !== confirmPassword) {
      setError(t("resetPassword.errorMismatch"));
      return;
    }

    setIsPending(true);

    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setIsPending(false);

    if (updateError) {
      setError(translateResetPasswordError(updateError));
      return;
    }

    setIsSuccess(true);
  };

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            {t("resetPassword.title")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("resetPassword.subtitle")}
          </p>
        </div>

        {hasSession === null ? (
          <p className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("resetPassword.checkingLink")}
          </p>
        ) : hasSession === false ? (
          <p
            role="alert"
            className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-danger)]"
          >
            {t("resetPassword.linkExpired")}
          </p>
        ) : isSuccess ? (
          <p
            role="status"
            className="byfpv-builder-panel p-6 text-sm leading-6 text-[var(--byfpv-text)]"
          >
            {t("resetPassword.success")}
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
                {t("resetPassword.newPasswordLabel")}
              </label>
              <input
                id="reset-password-new"
                type="password"
                required
                autoComplete="new-password"
                aria-describedby="reset-password-requirements"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
              />
              <p
                id="reset-password-requirements"
                className="text-xs leading-5 text-[var(--byfpv-muted)]"
              >
                {t("passwordRequirements", { min: PASSWORD_MIN_LENGTH })}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="reset-password-confirm"
                className="text-sm font-semibold text-[var(--byfpv-text)]"
              >
                {t("resetPassword.confirmPasswordLabel")}
              </label>
              <input
                id="reset-password-confirm"
                type="password"
                required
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
              {isPending ? t("pending") : t("resetPassword.submit")}
            </button>
          </form>
        )}

        {hasSession === false ? (
          <Link
            href="/auth/forgot-password"
            className="text-center text-sm font-semibold !text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("resetPassword.requestNewLink")}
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
            {t("backToSignIn")}
          </button>
        )}
      </section>
    </main>
  );
}
