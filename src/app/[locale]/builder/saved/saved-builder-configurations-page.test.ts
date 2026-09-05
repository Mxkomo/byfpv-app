import { describe, expect, it } from "vitest";
import { formatSavedBuildDate } from "./format-saved-build-date";

describe("formatSavedBuildDate", () => {
  it("formats using the active locale instead of a hardcoded French format", () => {
    const value = "2026-08-18T10:00:00.000Z";

    expect(formatSavedBuildDate(value, "fr")).toContain("août");
    expect(formatSavedBuildDate(value, "en")).not.toContain("août");
    expect(formatSavedBuildDate(value, "en")).toMatch(/aug/i);
  });
});
