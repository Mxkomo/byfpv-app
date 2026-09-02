import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import {
  loadMyComponentSuggestions,
  submitComponentSuggestion,
} from "./component-suggestion-actions";

const validInput = {
  productUrl: "https://www.aliexpress.com/item/1005001234567890.html",
  suggestedCategory: "motor",
  comment: null as string | null,
};

function mockSupabaseForSubmit({
  userId = "user-1",
  insertError = null as unknown,
}: {
  userId?: string | null;
  insertError?: unknown;
} = {}) {
  const insert = vi.fn().mockResolvedValue({ error: insertError });

  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi
        .fn()
        .mockResolvedValue({ data: { user: userId ? { id: userId } : null } }),
    },
    from: vi.fn().mockReturnValue({ insert }),
  } as never);

  return { insert };
}

describe("submitComponentSuggestion", () => {
  it("refuses when no user is authenticated", async () => {
    mockSupabaseForSubmit({ userId: null });

    const result = await submitComponentSuggestion(validInput);

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour proposer un composant.",
    });
  });

  it("inserts a valid suggestion for the authenticated user", async () => {
    const { insert } = mockSupabaseForSubmit();

    const result = await submitComponentSuggestion(validInput);

    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({
      user_id: "user-1",
      product_url: validInput.productUrl,
      suggested_category: "motor",
      comment: null,
    });
  });

  it("trims the product URL and converts a blank comment to null", async () => {
    const { insert } = mockSupabaseForSubmit();

    await submitComponentSuggestion({
      productUrl: `  ${validInput.productUrl}  `,
      suggestedCategory: "motor",
      comment: "   ",
    });

    expect(insert).toHaveBeenCalledWith({
      user_id: "user-1",
      product_url: validInput.productUrl,
      suggested_category: "motor",
      comment: null,
    });
  });

  it("keeps a real comment, trimmed", async () => {
    const { insert } = mockSupabaseForSubmit();

    await submitComponentSuggestion({
      ...validInput,
      comment: "  Très bon rapport qualité/prix  ",
    });

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ comment: "Très bon rapport qualité/prix" }),
    );
  });

  it.each([
    "not-a-url",
    "ftp://www.aliexpress.com/item/123.html",
    "https://www.notaliexpress.com/item/123.html",
    "https://aliexpress.com.evil.example/item/123.html",
    "https://evil.example/aliexpress.com",
  ])("refuses an invalid or non-AliExpress URL: %s", async (productUrl) => {
    const { insert } = mockSupabaseForSubmit();

    const result = await submitComponentSuggestion({
      ...validInput,
      productUrl,
    });

    expect(result).toEqual({
      ok: false,
      error: "Indique un lien produit AliExpress valide.",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    "https://www.aliexpress.com/item/1.html",
    "https://aliexpress.com/item/1.html",
    "https://fr.aliexpress.com/item/1.html",
    "https://s.click.aliexpress.com/e/_abc123",
    "https://m.aliexpress.com/item/1.html",
  ])("accepts AliExpress subdomains: %s", async (productUrl) => {
    const { insert } = mockSupabaseForSubmit();

    const result = await submitComponentSuggestion({
      ...validInput,
      productUrl,
    });

    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalled();
  });

  it("refuses an unknown category", async () => {
    const { insert } = mockSupabaseForSubmit();

    const result = await submitComponentSuggestion({
      ...validInput,
      suggestedCategory: "not-a-real-category",
    });

    expect(result).toEqual({
      ok: false,
      error: "Choisis une catégorie valide dans la liste.",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("accepts the fc-esc-stack category", async () => {
    const { insert } = mockSupabaseForSubmit();

    const result = await submitComponentSuggestion({
      ...validInput,
      suggestedCategory: "fc-esc-stack",
    });

    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalled();
  });

  it("returns an error when the insert fails", async () => {
    mockSupabaseForSubmit({ insertError: new Error("boom") });

    const result = await submitComponentSuggestion(validInput);

    expect(result).toEqual({
      ok: false,
      error: "Échec de l'envoi de la suggestion.",
    });
  });

  it("rate-limits repeated submissions beyond 10 per day for the same user", async () => {
    const { insert } = mockSupabaseForSubmit({ userId: "user-rate-limit-target" });

    for (let i = 0; i < 10; i += 1) {
      const result = await submitComponentSuggestion(validInput);
      expect(result).toEqual({ ok: true });
    }

    const result = await submitComponentSuggestion(validInput);

    expect(result).toEqual({
      ok: false,
      error: "Tu as atteint la limite de 10 suggestions par jour : réessaie demain.",
    });
    expect(insert).toHaveBeenCalledTimes(10);
  });

  it("does not rate-limit a different user after another user is limited", async () => {
    mockSupabaseForSubmit({ userId: "user-rate-limit-other" });
    for (let i = 0; i < 10; i += 1) {
      await submitComponentSuggestion(validInput);
    }
    expect((await submitComponentSuggestion(validInput)).ok).toBe(false);

    const { insert } = mockSupabaseForSubmit({ userId: "user-not-limited" });
    const result = await submitComponentSuggestion(validInput);

    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalled();
  });
});

describe("loadMyComponentSuggestions", () => {
  it("returns an empty list when no user is authenticated", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);

    expect(await loadMyComponentSuggestions()).toEqual([]);
  });

  it("maps rows for the authenticated user into suggestion records", async () => {
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: "suggestion-1",
          product_url: "https://www.aliexpress.com/item/1.html",
          suggested_category: "motor",
          comment: "Super moteur",
          status: "pending",
          created_at: "2026-01-01T00:00:00.000Z",
        },
      ],
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue({ select }),
    } as never);

    const result = await loadMyComponentSuggestions();

    expect(result).toEqual([
      {
        id: "suggestion-1",
        productUrl: "https://www.aliexpress.com/item/1.html",
        suggestedCategory: "motor",
        comment: "Super moteur",
        status: "pending",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    expect(eq).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("returns an empty list when the query fails", async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: new Error("boom") });
    const eq = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue({ select }),
    } as never);

    expect(await loadMyComponentSuggestions()).toEqual([]);
  });
});
