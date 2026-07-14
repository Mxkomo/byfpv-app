import type { ProductClassificationInput } from "../fpv-product-classifier";

export const anonymizedFpvProductClassificationFixtures = {
  nazgulFrameWithMotors: {
    title:
      "New IFlight Nazgul V2 5inch Frame with 6mm Arm With 4PCS XING 2207 Motors Pro",
  },
  motor2207: {
    title: "2207 1750KV brushless motor for 5 inch FPV racing drone",
  },
  propellers5Inch: {
    title: "Gemfan 5 inch tri-blade propellers set",
  },
  lipo6s: {
    title: "LiPo 6S 1300mAh FPV battery pack",
  },
  esc4in1: {
    title: "60A 4in1 ESC electronic speed controller",
  },
  flightControllerF722: {
    title: "F722 flight controller for FPV racing drone",
  },
  elrsReceiver: {
    title: "ELRS receiver 2.4G ExpressLRS nano RX",
  },
  vtx58: {
    title: "5.8GHz VTX video transmitter 800mW",
  },
  fpvNanoCamera: {
    title: "Nano FPV camera low latency",
  },
  rhcpAntenna: {
    title: "5.8GHz RHCP FPV antenna",
  },
  gpsM10: {
    title: "M10 GPS GNSS module for FPV",
  },
  selfPoweredBuzzer: {
    title: "Self-powered lost model buzzer beeper",
  },
} as const satisfies Record<string, ProductClassificationInput>;
