import type { ReviewCandidateCategory } from "@/server/review-candidates/review-candidate-fields";
import type { ReviewCandidateStatus, ReviewFieldDecision, ReviewFieldStatus } from "@/server/review-candidates/review-candidate-types";

export const CATEGORY_LABELS: Record<ReviewCandidateCategory, string> = {
  "video-antenna": "Antenne vidéo",
  motor: "Moteur",
  "video-transmitter": "Émetteur vidéo",
  frame: "Frame",
  "flight-controller": "Contrôleur de vol",
  esc: "ESC",
  aio: "Carte AIO",
};

export const CANDIDATE_STATUS_LABELS: Record<ReviewCandidateStatus, string> = {
  pending: "À revoir",
  "in-review": "En cours",
  validated: "Validée",
  rejected: "Rejetée",
};

export const FIELD_STATUS_LABELS: Record<ReviewFieldStatus, string> = {
  "proved-manufacturer": "Prouvé — fabricant",
  "proved-2-sources": "Prouvé — 2 sources",
  "proved-1": "Prouvé — 1 source",
  "rejected-candidate": "Candidat non vérifié",
  conflict: "Conflit entre sources",
  missing: "Manquant",
};

export const FIELD_STATUS_TONES: Record<ReviewFieldStatus, "success" | "accent" | "warning" | "danger" | "neutral"> = {
  "proved-manufacturer": "success",
  "proved-2-sources": "success",
  "proved-1": "accent",
  "rejected-candidate": "warning",
  conflict: "danger",
  missing: "neutral",
};

export const DECISION_LABELS: Record<ReviewFieldDecision, string> = {
  accepted: "Validé",
  corrected: "Corrigé",
  unknown: "Inconnu",
  "not-applicable": "Non applicable",
  unsourced: "Sans source (non vérifiée)",
};

export { rejectionReasonLabel } from "@/server/review-candidates/review-candidate-rejection-reasons";

export function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes} min ${String(rest).padStart(2, "0")} s` : `${rest} s`;
}

export function median(values: readonly number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}
