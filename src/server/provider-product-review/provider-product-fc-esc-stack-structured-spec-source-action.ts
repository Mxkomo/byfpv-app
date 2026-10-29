"use server";

import { revalidatePath } from "next/cache";
import { parseProviderProductFcEscStackPublicationActionInput, ProviderProductFcEscStackPublicationActionInputError } from "./provider-product-fc-esc-stack-publication-action-input";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";
import { ProviderProductStructuredSpecSourceError, saveFcEscStackStructuredSpecSource } from "../provider-product-structured-spec-source";

export type SaveProviderProductFcEscStackStructuredSpecSourceActionResult =
  | Readonly<{ ok: true; extractionId: string; extractorVersion: string; changed: boolean }>
  | Readonly<{ ok: false; code: "invalid-input" | "provider-product-not-found" | "save-failed"; message: string; issues: readonly Readonly<{ field: string; code: string; message: string }>[] }>;

const failure = (code: Extract<SaveProviderProductFcEscStackStructuredSpecSourceActionResult, { ok: false }>["code"], message: string, issues: readonly { field: string; code: string }[] = []): SaveProviderProductFcEscStackStructuredSpecSourceActionResult =>
  Object.freeze({ ok: false, code, message, issues: Object.freeze(issues.map((issue) => Object.freeze({ ...issue, message: "Valeur invalide." }))) });

export async function saveProviderProductFcEscStackStructuredSpecSourceAction(formData: FormData): Promise<SaveProviderProductFcEscStackStructuredSpecSourceActionResult> {
  try {
    const parsed = parseProviderProductFcEscStackPublicationActionInput(formData);
    const fc = parsed.items.find((item) => item.role === "flight-controller");
    const esc = parsed.items.find((item) => item.role === "esc");
    const radioReceiver = parsed.items.find((item) => item.role === "radio-receiver");
    const videoTransmitter = parsed.items.find((item) => item.role === "video-transmitter");
    if (!fc || !esc) return failure("invalid-input", "La source structurée FC/ESC est invalide.");

    const runtime = getProviderProductReviewRuntime();
    const result = await saveFcEscStackStructuredSpecSource({
      repository: runtime.structuredSpecSourceRepository,
      input: {
        providerProductId: parsed.providerProductId,
        draft: {
          draftSourceVersion: "fc-esc-stack-draft-v1",
          bundleType: "fc-esc-stack",
          integrationMode: parsed.integrationMode,
          brand: parsed.brand,
          model: parsed.model,
          slug: parsed.slug,
          description: parsed.description,
          imageUrl: parsed.imageUrl,
          mountPatternMm: parsed.mountPatternMm,
          fcEscConnection: parsed.fcEscConnection,
          stackHeightMm: parsed.stackHeightMm,
          totalWeightGrams: parsed.totalWeightGrams,
          items: {
            flightController: fc.specifications,
            esc: esc.specifications,
            ...(radioReceiver ? { radioReceiver: radioReceiver.specifications } : {}),
            ...(videoTransmitter ? { videoTransmitter: videoTransmitter.specifications } : {}),
          },
        },
      },
    });
    revalidatePath(`/review/${parsed.providerProductId}`);
    revalidatePath(`/review/${parsed.providerProductId}/publication`);
    return Object.freeze({
      ok: true,
      extractionId: result.extractionId,
      extractorVersion: result.extractorVersion,
      changed: result.changed,
    });
  } catch (error) {
    if (error instanceof ProviderProductFcEscStackPublicationActionInputError) return failure("invalid-input", error.message, error.issues);
    if (error instanceof ProviderProductStructuredSpecSourceError) {
      if (error.code === "invalid-input") return failure("invalid-input", error.message, error.issues);
      if (error.code === "provider-product-not-found") return failure("provider-product-not-found", error.message);
    }
    return failure("save-failed", "Sauvegarde de la source structurée impossible pour le moment.");
  }
}
