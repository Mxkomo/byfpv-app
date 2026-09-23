"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { checkUsernameAvailability, completeUserProfile } from "../auth/actions";
import { COUNTRY_OPTIONS, FLYING_STYLE_OPTIONS } from "../auth/profile-field-options";
import {
  getUsernameFormatError,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "../auth/username-format";

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

const USERNAME_CHECK_DEBOUNCE_MS = 400;

export function ProfileForm({
  userId,
  initialUsername,
  initialFlyingStyle,
  initialCountryCode,
}: {
  userId: string;
  initialUsername: string;
  initialFlyingStyle: string;
  initialCountryCode: string;
}) {
  const t = useTranslations("Auth");
  const tFlyingStyles = useTranslations("Auth.flyingStyles");
  const tCountries = useTranslations("Auth.countries");
  const [username, setUsername] = useState(initialUsername);
  const [flyingStyle, setFlyingStyle] = useState(initialFlyingStyle);
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>(
    initialUsername ? "available" : "idle",
  );
  const [usernameError, setUsernameError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [saveError, setSaveError] = useState("");
  const usernameCheckRef = useRef(0);
  const usernameTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    setSaveState("idle");

    if (usernameTimeoutRef.current) {
      clearTimeout(usernameTimeoutRef.current);
    }

    const trimmed = value.trim();

    if (trimmed === initialUsername) {
      setUsernameStatus("available");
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
      const result = await checkUsernameAvailability(trimmed, userId);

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

    if (usernameStatus !== "available") {
      setSaveState("error");
      setSaveError(t("profile.errorChooseUsername"));
      return;
    }

    setSaveState("saving");
    setSaveError("");

    const result = await completeUserProfile({
      username: username.trim(),
      flyingStyle: flyingStyle || null,
      countryCode: countryCode || null,
    });

    if (!result.ok) {
      setSaveState("error");
      setSaveError(result.error);
      return;
    }

    setSaveState("saved");
  };

  const isSubmitDisabled =
    saveState === "saving" || usernameStatus === "checking" || usernameStatus !== "available";

  return (
    <form
      onSubmit={handleSubmit}
      className="byfpv-builder-panel flex flex-col gap-4 p-6"
    >
      <div className="flex flex-col gap-2">
        <label
          htmlFor="profile-username"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          {t("usernameField.label")}
        </label>
        <input
          id="profile-username"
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
        {(usernameStatus === "taken" || usernameStatus === "invalid") && usernameError ? (
          <p className="text-xs font-semibold text-[var(--byfpv-danger)]">
            {usernameError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="profile-flying-style"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          {t("flyingStyleLabel")}
        </label>
        <select
          id="profile-flying-style"
          value={flyingStyle}
          onChange={(event) => {
            setFlyingStyle(event.target.value);
            setSaveState("idle");
          }}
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
          htmlFor="profile-country"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          {t("countryLabel")}
        </label>
        <select
          id="profile-country"
          value={countryCode}
          onChange={(event) => {
            setCountryCode(event.target.value);
            setSaveState("idle");
          }}
          className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
        >
          {COUNTRY_OPTIONS.map((option) => (
            <option key={option.code} value={option.code}>
              {tCountries(option.code)}
            </option>
          ))}
        </select>
      </div>

      {saveState === "error" ? (
        <p
          role="alert"
          className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
        >
          {saveError}
        </p>
      ) : null}

      {saveState === "saved" ? (
        <p
          role="status"
          className="rounded-md border border-[var(--byfpv-success)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-success)]"
        >
          {t("profile.saved")}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitDisabled}
        className="byfpv-accent-button mt-2 inline-flex min-h-12 items-center justify-center px-6 text-sm"
      >
        {saveState === "saving" ? t("profile.saving") : t("profile.saveButton")}
      </button>
    </form>
  );
}
