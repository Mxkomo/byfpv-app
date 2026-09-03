"use client";

import { useState } from "react";

export function useBuilderShareCopy() {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">(
    "idle",
  );
  const [manualShareUrl, setManualShareUrl] = useState("");

  const copyShareUrl = async (relativePath: string) => {
    const shareUrl = new URL(relativePath, window.location.origin).toString();

    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard API unavailable");
      }

      await navigator.clipboard.writeText(shareUrl);
      setManualShareUrl("");
      setCopyStatus("copied");
    } catch {
      setManualShareUrl(shareUrl);
      setCopyStatus("manual");
    }
  };

  return {
    copyStatus,
    manualShareUrl,
    copyShareUrl,
  };
}
