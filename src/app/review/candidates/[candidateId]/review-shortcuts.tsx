"use client";

import { useEffect } from "react";

// Keyboard shortcut of the candidate review: I = "Inconnu" on the first field
// still without a decision (its form carries data-review-shortcut="unknown").
// Ignored while typing in a form control.
export function ReviewShortcuts() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "i" || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const form = document.querySelector<HTMLFormElement>("form[data-review-shortcut='unknown']");
      if (!form) return;
      event.preventDefault();
      form.requestSubmit();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <p className="text-sm text-[var(--byfpv-muted)]">
      Raccourci : <kbd className="rounded border border-[var(--byfpv-border)] px-1.5 text-xs font-semibold text-[var(--byfpv-text)]">I</kbd> = «
      Inconnu » pour le premier champ sans décision.
    </p>
  );
}
