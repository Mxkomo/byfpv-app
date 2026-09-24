"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

const BUTTON_CLASSNAME =
  "byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm";
const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent-text)]";

function toAbsoluteUrl(path: string) {
  return new URL(path, window.location.origin).toString();
}

/**
 * "Open all offers" + "Copy all links". Every window.open() call happens
 * synchronously inside the click handler, in a single tight loop — no
 * setTimeout stagger. Browsers only treat window.open() as user-initiated
 * (and skip the popup blocker) while it runs inside the synchronous
 * execution of a trusted click handler; scheduling later calls via
 * setTimeout drops that "user activation" context and gets every call
 * after the first blocked, which would make a delay-based stagger *worse*
 * than opening everything at once. Blocked windows (window.open returning
 * null) are still detected and surfaced, with "Copy all links" as the
 * always-available, delay-independent fallback.
 */
export function OpenAllOffersButton({
  offerPaths,
}: {
  offerPaths: readonly string[];
}) {
  const t = useTranslations("Builder.openAllOffers");
  const [openStatus, setOpenStatus] = useState<
    "idle" | "opened" | "blocked"
  >("idle");
  const [blockedCount, setBlockedCount] = useState(0);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">(
    "idle",
  );
  const [manualLinks, setManualLinks] = useState("");

  if (offerPaths.length === 0) {
    return null;
  }

  const handleOpenAll = () => {
    let blocked = 0;

    for (const path of offerPaths) {
      const opened = window.open(path, "_blank", "noopener,noreferrer");
      if (!opened) {
        blocked += 1;
      }
    }

    setBlockedCount(blocked);
    setOpenStatus(blocked > 0 ? "blocked" : "opened");
  };

  const handleCopyAll = async () => {
    const linksText = offerPaths.map(toAbsoluteUrl).join("\n");

    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard API unavailable");
      }

      await navigator.clipboard.writeText(linksText);
      setManualLinks("");
      setCopyStatus("copied");
    } catch {
      setManualLinks(linksText);
      setCopyStatus("manual");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={handleOpenAll} className={BUTTON_CLASSNAME}>
          {t("openButton", { count: offerPaths.length })}
        </button>
        <button
          type="button"
          onClick={handleCopyAll}
          className={SECONDARY_BUTTON_CLASSNAME}
        >
          {t("copyAllButton")}
        </button>
      </div>
      <p aria-live="polite" className="text-sm font-semibold text-[var(--byfpv-text)]">
        {openStatus === "opened" ? t("openedAll") : null}
        {openStatus === "blocked"
          ? t("popupBlockedWarning", { count: blockedCount })
          : null}
        {copyStatus === "copied" ? t("copiedAllLinks") : null}
      </p>
      {copyStatus === "manual" ? (
        <textarea
          readOnly
          value={manualLinks}
          onFocus={(event) => event.currentTarget.select()}
          rows={Math.min(offerPaths.length, 6)}
          className="min-h-24 w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-4 py-2 text-sm outline-none focus:border-[var(--byfpv-accent)]"
          aria-label={t("manualLinksLabel")}
        />
      ) : null}
    </div>
  );
}
