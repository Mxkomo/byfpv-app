import { describe, expect, it } from "vitest";
import { reviewSecondsFromEvents } from "./postgres-review-candidate-repository";

const at = (seconds: number) => new Date(Date.UTC(2026, 9, 4, 10, 0, seconds));

describe("reviewSecondsFromEvents", () => {
  it("is null until the review is finished", () => {
    expect(reviewSecondsFromEvents([{ event_type: "review-started", created_at: at(0) }])).toBeNull();
  });

  it("sums the started/reopened → finished intervals, ignoring field decisions", () => {
    expect(
      reviewSecondsFromEvents([
        { event_type: "review-started", created_at: at(0) },
        { event_type: "field-decision", created_at: at(10) },
        { event_type: "review-finished", created_at: at(40) },
        { event_type: "review-reopened", created_at: at(50) },
        { event_type: "review-finished", created_at: at(55) },
      ]),
    ).toBe(45);
  });
});
