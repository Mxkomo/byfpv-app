// Persiste le brouillon (mode, build source, titre, récit — jamais les
// photos, des File en mémoire non sérialisables) du formulaire /community/new
// le temps d'un aller-retour vers /builder pour composer une nouvelle
// configuration ("Créer une nouvelle configuration"), qui démonte le
// formulaire. sessionStorage : le brouillon ne doit pas survivre au-delà de
// l'onglet courant.
const COMMUNITY_POST_DRAFT_STORAGE_KEY = "byfpv_community_post_draft";

export type CommunityPostDraft = {
  mode: "saved" | "new";
  savedBuildId: string | null;
  title: string;
  story: string;
};

function getSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readCommunityPostDraft(): CommunityPostDraft | null {
  const storage = getSessionStorage();
  const raw = storage?.getItem(COMMUNITY_POST_DRAFT_STORAGE_KEY);

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<CommunityPostDraft>;

    if (
      (parsed.mode !== "saved" && parsed.mode !== "new") ||
      typeof parsed.title !== "string" ||
      typeof parsed.story !== "string"
    ) {
      return null;
    }

    return {
      mode: parsed.mode,
      savedBuildId:
        typeof parsed.savedBuildId === "string" ? parsed.savedBuildId : null,
      title: parsed.title,
      story: parsed.story,
    };
  } catch {
    return null;
  }
}

export function writeCommunityPostDraft(draft: CommunityPostDraft) {
  getSessionStorage()?.setItem(
    COMMUNITY_POST_DRAFT_STORAGE_KEY,
    JSON.stringify(draft),
  );
}

export function clearCommunityPostDraft() {
  getSessionStorage()?.removeItem(COMMUNITY_POST_DRAFT_STORAGE_KEY);
}
