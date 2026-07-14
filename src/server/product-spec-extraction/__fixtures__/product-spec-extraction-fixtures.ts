import type { ProductSpecExtractionInput } from "../product-spec-types";

export const productSpecExtractionFixtures = {
  motor2207: {
    category: "motor",
    title: "2207 1750KV brushless motor for 5 inch FPV racing drone",
  },
  motorAt3520: {
    category: "motor",
    title: "2026 AT3520 Brushless Motor for Heavy Lift FPV Drones 900KV",
  },
  battery6s: {
    category: "battery",
    title: "LiPo 6S 1300mAh FPV Battery",
  },
  esc4in1: {
    category: "esc",
    title: "60A 4in1 ESC 3-6S",
  },
  flightControllerF722: {
    category: "flight-controller",
    title: "F722 flight controller BMI270 gyro 30.5x30.5mm mounting 3-6S",
  },
  propellerTriBlade: {
    category: "propeller",
    title: "Gemfan 5 inch pitch 4.3 tri-blade propeller",
  },
  frame5Inch: {
    category: "frame",
    title: "5 inch freestyle frame 225mm wheelbase",
  },
} as const satisfies Record<string, ProductSpecExtractionInput>;
