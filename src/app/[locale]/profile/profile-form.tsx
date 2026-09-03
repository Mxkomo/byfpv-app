"use client";

import { useRef, useState, type FormEvent } from "react";
import { checkUsernameAvailability, completeUserProfile } from "../auth/actions";
import { COUNTRY_OPTIONS, FLYING_STYLE_OPTIONS } from "../auth/profile-field-options";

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

    if (trimmed.length < 3 || trimmed.length > 30) {
      setUsernameStatus("invalid");
      setUsernameError("Le pseudo doit contenir entre 3 et 30 caractères.");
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
        setUsernameError("Ce pseudo est déjà pris.");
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
      setSaveError("Choisis un pseudo disponible avant d'enregistrer.");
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
          Pseudo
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
            Vérification de la disponibilité…
          </p>
        ) : null}
        {usernameStatus === "available" ? (
          <p className="text-xs font-semibold text-[var(--byfpv-success)]">
            Pseudo disponible.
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
          Style de vol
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
          htmlFor="profile-country"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          Pays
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
              {option.label}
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
          Profil enregistré.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitDisabled}
        className="byfpv-accent-button mt-2 inline-flex min-h-12 items-center justify-center px-6 text-sm"
      >
        {saveState === "saving" ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
