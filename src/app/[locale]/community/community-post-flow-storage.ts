// Signale au Builder qu'une sélection en cours sert à composer un post
// communautaire (voir /community/new, option "Créer une nouvelle
// configuration") : le Builder affiche alors un bandeau "Continuer vers mon
// post" au lieu de rester silencieux. sessionStorage (pas localStorage) :
// le flag ne doit pas survivre à la fermeture de l'onglet/navigateur.
const COMMUNITY_POST_FLOW_FLAG_KEY = "byfpv_community_post_flow";

function getSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function markCommunityPostFlowActive() {
  getSessionStorage()?.setItem(COMMUNITY_POST_FLOW_FLAG_KEY, "1");
}

export function clearCommunityPostFlowActive() {
  getSessionStorage()?.removeItem(COMMUNITY_POST_FLOW_FLAG_KEY);
}

export function isCommunityPostFlowActive(): boolean {
  return getSessionStorage()?.getItem(COMMUNITY_POST_FLOW_FLAG_KEY) === "1";
}
