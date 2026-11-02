"use client";

import { useEffect, useRef, useState } from "react";

/** Champ saisi au clavier (recherche, bornes de plage) : la valeur tapée
 * est gardée localement et transmise après un délai. Quand la valeur
 * extérieure change pour une autre raison que notre propre envoi (retour
 * arrière, « Tout effacer »), le brouillon la reprend — sans jamais écraser
 * une frappe en cours par une valeur plus ancienne. */
export function useDebouncedDraft(value: string, commit: (next: string) => void, delayMs: number) {
  const [draft, setDraft] = useState(value);
  const [lastSeen, setLastSeen] = useState(value);
  const [lastCommitted, setLastCommitted] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Le délai écoulé, l'envoi doit partir de l'état le plus récent (un filtre
  // coché entre-temps ne doit pas être perdu) : on garde le dernier `commit`.
  const latestCommit = useRef(commit);
  useEffect(() => {
    latestCommit.current = commit;
  });

  if (value !== lastSeen) {
    setLastSeen(value);
    if (value !== lastCommitted) {
      setDraft(value);
      setLastCommitted(value);
    }
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const change = (next: string) => {
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setLastCommitted(next);
      latestCommit.current(next);
    }, delayMs);
  };

  /** Envoi immédiat (Entrée, perte du focus). */
  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (draft !== lastCommitted) {
      setLastCommitted(draft);
      commit(draft);
    }
  };

  return { draft, change, flush };
}
