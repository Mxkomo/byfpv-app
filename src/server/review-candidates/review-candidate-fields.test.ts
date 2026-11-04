import { describe, expect, it } from "vitest";
import {
  formatReviewFieldValue,
  getReviewFieldDefinition,
  inReviewFieldVocabulary,
  parseReviewFieldInput,
  REVIEW_CANDIDATE_FIELDS,
} from "./review-candidate-fields";
import { CATEGORY_FIELDS } from "../spec-quote-verification/fields";

describe("tinywhoop review fields", () => {
  it("reviews every field the pipeline extracts for an AIO board, and only those", () => {
    expect(REVIEW_CANDIDATE_FIELDS.aio.map((definition) => definition.field).sort()).toEqual(
      CATEGORY_FIELDS.aio.map((definition) => definition.name).sort(),
    );
  });

  it("reads a typed 3-screw motor mount next to square patterns", () => {
    const frameMotors = getReviewFieldDefinition("frame", "motorMountPatternsMm")!;
    expect(parseReviewFieldInput(frameMotors, "3xM1.4@6.6")).toEqual(["3xm1.4@6.6"]);
    expect(parseReviewFieldInput(frameMotors, "9x9, 3xm1.4@6.6")).toEqual(["9x9", "3xm1.4@6.6"]);
    expect(parseReviewFieldInput(frameMotors, "16x16, 19x19")).toEqual(["16x16", "19x19"]);
    expect(parseReviewFieldInput(getReviewFieldDefinition("frame", "wheelbaseMm")!, "65,5")).toBe(65.5);
    expect(parseReviewFieldInput(frameMotors, "3-M1.4")).toBeNull();
    const motor = getReviewFieldDefinition("motor", "motorMountPatternMm")!;
    expect(parseReviewFieldInput(motor, "3xm1.4@6.6")).toBe("3xm1.4@6.6");
    expect(inReviewFieldVocabulary("motor", "motorMountPatternMm", "3xm1.4@6.6")).toBe(true);
    expect(inReviewFieldVocabulary("frame", "motorMountPatternsMm", ["3xm1.4@6.6", "9x9"])).toBe(true);
  });

  it("reads and shows a yes/no field", () => {
    const camera = getReviewFieldDefinition("video-transmitter", "includesCamera")!;
    expect(parseReviewFieldInput(camera, "oui")).toBe(true);
    expect(parseReviewFieldInput(camera, "Non")).toBe(false);
    expect(parseReviewFieldInput(camera, "peut-être")).toBeNull();
    expect(formatReviewFieldValue(camera, true)).toBe("oui");
    expect(inReviewFieldVocabulary("video-transmitter", "includesCamera", "yes")).toBe(false);
  });

  it("keeps the battery plug in the engine's spelling", () => {
    const plug = getReviewFieldDefinition("aio", "batteryConnector")!;
    expect(parseReviewFieldInput(plug, "bt2.0")).toBe("BT2.0");
    expect(inReviewFieldVocabulary("aio", "batteryConnector", "BT2")).toBe(false);
  });
});
