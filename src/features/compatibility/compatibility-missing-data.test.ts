import { describe, expect, it } from "vitest";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";

describe("findMissingCompatibilityFields", () => {
  it("returns an empty array when every value is present", () => {
    expect(
      findMissingCompatibilityFields([
        { component: "videoTransmitter", field: "antenna_connector", value: "MMCX" },
        { component: "videoAntenna", field: "connector_type", value: "MMCX" },
      ]),
    ).toEqual([]);
  });

  it("reports a null value as missing", () => {
    expect(
      findMissingCompatibilityFields([
        { component: "videoTransmitter", field: "uart_count_required", value: null },
      ]),
    ).toEqual([
      { component: "videoTransmitter", field: "uart_count_required" },
    ]);
  });

  it("reports an undefined value as missing", () => {
    expect(
      findMissingCompatibilityFields([
        { component: "flightController", field: "uart_count", value: undefined },
      ]),
    ).toEqual([{ component: "flightController", field: "uart_count" }]);
  });

  it("does not report zero or an empty string as missing", () => {
    expect(
      findMissingCompatibilityFields([
        { component: "flightController", field: "uart_count", value: 0 },
        { component: "videoTransmitter", field: "antenna_connector", value: "" },
      ]),
    ).toEqual([]);
  });

  it("collects every missing field across both components", () => {
    expect(
      findMissingCompatibilityFields([
        { component: "flightController", field: "uart_count", value: null },
        { component: "videoTransmitter", field: "uart_count_required", value: 2 },
        { component: "videoTransmitter", field: "antenna_connector", value: null },
      ]),
    ).toEqual([
      { component: "flightController", field: "uart_count" },
      { component: "videoTransmitter", field: "antenna_connector" },
    ]);
  });
});
