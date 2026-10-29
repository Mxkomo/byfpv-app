import { describe, expect, it } from "vitest";
import { toFcEscStackBundleItemInsertParameters } from "./postgres-fc-esc-stack-publication-mappers";
import type { PublishableFcEscStack } from "./fc-esc-stack-publication-types";

const base = {
  items: {
    flightController: { role: "flight-controller", specifications: { mcu: "G473" } },
    esc: { role: "esc", specifications: { esc_type: "4in1" } },
  },
} as unknown as PublishableFcEscStack;
const createdAt = new Date("2026-10-29T00:00:00Z");

describe("lignes component_bundle_items d'une stack publiée", () => {
  it("insère FC et ESC pour une stack à deux cartes", () => {
    expect(
      toFcEscStackBundleItemInsertParameters({ stack: base, publicBundleId: "b", createdAt }).map(
        (item) => item.role,
      ),
    ).toEqual(["flight-controller", "esc"]);
  });

  it("ajoute le récepteur et le VTX intégrés d'une AIO", () => {
    const aio = {
      ...base,
      items: {
        ...base.items,
        radioReceiver: { role: "radio-receiver", specifications: { radio_protocol: "ELRS" } },
        videoTransmitter: { role: "video-transmitter", specifications: { video_system: "Analog" } },
      },
    } as unknown as PublishableFcEscStack;

    expect(
      toFcEscStackBundleItemInsertParameters({ stack: aio, publicBundleId: "b", createdAt }).map(
        (item) => item.role,
      ),
    ).toEqual(["flight-controller", "esc", "radio-receiver", "video-transmitter"]);
  });
});
