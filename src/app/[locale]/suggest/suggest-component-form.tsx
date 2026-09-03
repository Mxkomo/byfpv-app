"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { submitComponentSuggestion } from "./component-suggestion-actions";

type SubmitState = "idle" | "submitting" | "submitted" | "error";

export function SuggestComponentForm({
  categories,
}: {
  categories: { slug: string; title: string }[];
}) {
  const router = useRouter();
  const [productUrl, setProductUrl] = useState("");
  const [suggestedCategory, setSuggestedCategory] = useState("");
  const [comment, setComment] = useState("");
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (suggestedCategory === "") {
      setSubmitState("error");
      setErrorMessage("Choisis une catégorie.");
      return;
    }

    setSubmitState("submitting");
    setErrorMessage("");

    const result = await submitComponentSuggestion({
      productUrl,
      suggestedCategory,
      comment: comment.trim() === "" ? null : comment,
    });

    if (!result.ok) {
      setSubmitState("error");
      setErrorMessage(result.error);
      return;
    }

    setProductUrl("");
    setComment("");
    setSubmitState("submitted");
    router.refresh();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="byfpv-builder-panel flex flex-col gap-4 p-6"
    >
      <div className="flex flex-col gap-2">
        <label
          htmlFor="suggest-product-url"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          Lien du produit AliExpress
        </label>
        <input
          id="suggest-product-url"
          type="text"
          required
          placeholder="https://www.aliexpress.com/item/..."
          value={productUrl}
          onChange={(event) => {
            setProductUrl(event.target.value);
            setSubmitState("idle");
          }}
          className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="suggest-category"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          Catégorie
        </label>
        <select
          id="suggest-category"
          required
          value={suggestedCategory}
          onChange={(event) => {
            setSuggestedCategory(event.target.value);
            setSubmitState("idle");
          }}
          className="min-h-12 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
        >
          <option value="" disabled>
            Choisis une catégorie
          </option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.title}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="suggest-comment"
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          Commentaire (optionnel)
        </label>
        <textarea
          id="suggest-comment"
          rows={3}
          placeholder="Pourquoi ce composant mériterait d'être ajouté ?"
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setSubmitState("idle");
          }}
          className="w-full resize-y rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
        />
      </div>

      {submitState === "error" ? (
        <p
          role="alert"
          className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
        >
          {errorMessage}
        </p>
      ) : null}

      {submitState === "submitted" ? (
        <p
          role="status"
          className="rounded-md border border-[var(--byfpv-success)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-success)]"
        >
          Merci ! Ta suggestion a bien été envoyée.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitState === "submitting"}
        className="byfpv-accent-button mt-2 inline-flex min-h-12 items-center justify-center px-6 text-sm"
      >
        {submitState === "submitting" ? "Envoi…" : "Proposer ce composant"}
      </button>
    </form>
  );
}
