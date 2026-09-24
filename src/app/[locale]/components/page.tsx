import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import { Link } from "../../../i18n/navigation";
import {
  getBatteries,
  type CatalogBattery,
} from "@/features/catalog/get-batteries";
import { getBuzzers, type CatalogBuzzer } from "@/features/catalog/get-buzzers";
import { getEscs, type CatalogEsc } from "@/features/catalog/get-escs";
import {
  getFlightControllers,
  type CatalogFlightController,
} from "@/features/catalog/get-flight-controllers";
import {
  getFpvCameras,
  type CatalogFpvCamera,
} from "@/features/catalog/get-fpv-cameras";
import {
  getGpsModules,
  type CatalogGpsModule,
} from "@/features/catalog/get-gps-modules";
import { getFrames, type CatalogFrame } from "@/features/catalog/get-frames";
import { getMotors, type CatalogMotor } from "@/features/catalog/get-motors";
import {
  getPropellers,
  type CatalogPropeller,
} from "@/features/catalog/get-propellers";
import {
  getRadioReceivers,
  type CatalogRadioReceiver,
} from "@/features/catalog/get-radio-receivers";
import {
  getVideoTransmitters,
  type CatalogVideoTransmitter,
} from "@/features/catalog/get-video-transmitters";
import {
  getVideoAntennas,
  type CatalogVideoAntenna,
} from "@/features/catalog/get-video-antennas";
import {
  getFcEscStacks,
} from "@/features/catalog/get-fc-esc-stacks";
import {
  getDigitalVtxSystems,
  type CatalogDigitalVtxSystem,
} from "@/features/catalog/get-digital-vtx-systems";
import { getCatalogStats } from "@/features/catalog/get-catalog-stats";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { createBuilderComponentDetailPath } from "../builder/builder-component-detail";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import {
  FcEscStackCatalogCard,
  getActiveFcEscStacks,
} from "./fc-esc-stack-catalog-card";
import { CatalogComponentCard } from "./catalog-component-card";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Components");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(await getLocale(), "/components"),
  };
}

function formatNullableText(value: string | null, notSpecified: string) {
  return value ?? notSpecified;
}

function formatNullableUnit(value: number | null, unit: string, notSpecified: string) {
  return value === null ? notSpecified : `${value} ${unit}`;
}

function formatDischargeRate(value: number | null, notSpecified: string) {
  return value === null ? notSpecified : `${value}C`;
}

function formatBatteryCellRange(minCells: number, maxCells: number) {
  return `${minCells}–${maxCells}S`;
}

function formatNullableBatteryCellRange(
  minCells: number | null,
  maxCells: number | null,
  notSpecified: string,
) {
  return minCells === null || maxCells === null
    ? notSpecified
    : formatBatteryCellRange(minCells, maxCells);
}

async function CatalogSection({
  categorySlug,
  countLabel,
  isEmpty,
  children,
}: {
  categorySlug:
    | "frame"
    | "fc-esc-stack"
    | "motor"
    | "propeller"
    | "battery"
    | "esc"
    | "flight-controller"
    | "radio-receiver"
    | "video-transmitter"
    | "gps-module"
    | "buzzer"
    | "fpv-camera"
    | "video-antenna"
    | "digital-vtx-system";
  countLabel: string;
  isEmpty: boolean;
  children: ReactNode;
}) {
  const tCategories = await getTranslations("Builder.categories.plural");
  const tSections = await getTranslations(`Components.sections.${categorySlug}`);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          {tCategories(categorySlug)}
        </h2>
        <p className="max-w-3xl text-base leading-7 text-zinc-700">
          {tSections("description")}
        </p>
        <p className="text-sm font-semibold text-zinc-600">{countLabel}</p>
      </header>

      {isEmpty ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6">
          <h3 className="text-xl font-bold tracking-normal text-zinc-950">
            {tSections("emptyTitle")}
          </h3>
          <p className="mt-3 text-base leading-7 text-zinc-700">
            {tSections("emptyDescription")}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">{children}</div>
      )}
    </section>
  );
}

function offerFor(
  marketOffers: Record<string, BuilderPublicMarketOffer>,
  componentId: string,
) {
  return (
    marketOffers[createBuilderPublicMarketOfferTargetKey("component", componentId)] ??
    null
  );
}

function resolvePriceDisplay({
  marketOffers,
  componentId,
  fallbackPriceCents,
}: {
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  componentId: string;
  fallbackPriceCents: number | null;
}) {
  const offer = offerFor(marketOffers, componentId);
  const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);

  return {
    priceCents: offerPriceCents ?? fallbackPriceCents,
    isListingPrice: offerPriceCents !== null && offer?.scope === "listing",
  };
}

async function FrameCard({
  frame,
  marketOffers,
}: {
  frame: CatalogFrame;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = frame.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: frame.id,
    fallbackPriceCents: frame.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={frame.brand}
      model={frame.model}
      imageUrl={frame.imageUrl}
      imageLabel={t("componentImageAlt", { brand: frame.brand, model: frame.model })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("frame", frame.slug)}
      comparisonProduct={{
        category: "frame",
        slug: frame.slug,
        brand: frame.brand,
        model: frame.model,
      }}
      specs={[
        { label: tSpecs("wheelbase"), value: `${specifications.wheelbase_mm} mm` },
        {
          label: tSpecs("maxPropeller"),
          value: `${specifications.max_prop_size_inches}″`,
        },
        {
          label: tSpecs("weight"),
          value: formatNullableUnit(specifications.frame_weight_grams, "g", notSpecified),
        },
        {
          label: tSpecs("format"),
          value: formatNullableText(specifications.frame_format, notSpecified),
        },
      ]}
    />
  );
}

async function MotorCard({
  motor,
  marketOffers,
}: {
  motor: CatalogMotor;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const specifications = motor.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: motor.id,
    fallbackPriceCents: motor.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={motor.brand}
      model={motor.model}
      imageUrl={motor.imageUrl}
      imageLabel={t("componentImageAlt", { brand: motor.brand, model: motor.model })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("motor", motor.slug)}
      comparisonProduct={{
        category: "motor",
        slug: motor.slug,
        brand: motor.brand,
        model: motor.model,
      }}
      specs={[
        {
          label: tSpecs("stator"),
          value: `${specifications.stator_width_mm}x${specifications.stator_height_mm} mm`,
        },
        { label: tSpecs("kv"), value: `${specifications.kv} KV` },
        {
          label: tSpecs("motorFrameMount"),
          value: `${specifications.mount_pattern_mm} mm`,
        },
        {
          label: tSpecs("weight"),
          value: `${specifications.motor_weight_grams} g`,
        },
      ]}
    />
  );
}

async function PropellerCard({
  propeller,
  marketOffers,
}: {
  propeller: CatalogPropeller;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = propeller.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: propeller.id,
    fallbackPriceCents: propeller.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={propeller.brand}
      model={propeller.model}
      imageUrl={propeller.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: propeller.brand,
        model: propeller.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("propeller", propeller.slug)}
      comparisonProduct={{
        category: "propeller",
        slug: propeller.slug,
        brand: propeller.brand,
        model: propeller.model,
      }}
      specs={[
        { label: tSpecs("diameter"), value: `${specifications.diameter_inches}″` },
        {
          label: tSpecs("pitch"),
          value: formatNullableUnit(specifications.pitch_inches, "″", notSpecified),
        },
        { label: tSpecs("bladeCount"), value: String(specifications.blade_count) },
        { label: tSpecs("material"), value: specifications.material },
      ]}
    />
  );
}

async function BatteryCard({
  battery,
  marketOffers,
}: {
  battery: CatalogBattery;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = battery.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: battery.id,
    fallbackPriceCents: battery.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={battery.brand}
      model={battery.model}
      imageUrl={battery.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: battery.brand,
        model: battery.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("battery", battery.slug)}
      comparisonProduct={{
        category: "battery",
        slug: battery.slug,
        brand: battery.brand,
        model: battery.model,
      }}
      specs={[
        { label: tSpecs("cellCount"), value: `${specifications.cell_count}S` },
        { label: tSpecs("capacity"), value: `${specifications.capacity_mah} mAh` },
        {
          label: tSpecs("dischargeContinuous"),
          value: formatDischargeRate(specifications.continuous_discharge_c, notSpecified),
        },
        {
          label: tSpecs("weight"),
          value: `${specifications.battery_weight_grams} g`,
        },
      ]}
    />
  );
}

async function EscCard({
  esc,
  marketOffers,
}: {
  esc: CatalogEsc;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const specifications = esc.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: esc.id,
    fallbackPriceCents: esc.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={esc.brand}
      model={esc.model}
      imageUrl={esc.imageUrl}
      imageLabel={t("componentImageAlt", { brand: esc.brand, model: esc.model })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("esc", esc.slug)}
      comparisonProduct={{
        category: "esc",
        slug: esc.slug,
        brand: esc.brand,
        model: esc.model,
      }}
      specs={[
        { label: tSpecs("type"), value: specifications.esc_type },
        {
          label: tSpecs("continuousCurrent"),
          value: `${specifications.continuous_current_amps} A`,
        },
        {
          label: tSpecs("battery"),
          value: `${specifications.min_battery_cells}S-${specifications.max_battery_cells}S`,
        },
        { label: tSpecs("weight"), value: `${specifications.esc_weight_grams} g` },
      ]}
    />
  );
}

async function FlightControllerCard({
  flightController,
  marketOffers,
}: {
  flightController: CatalogFlightController;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = flightController.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: flightController.id,
    fallbackPriceCents: flightController.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={flightController.brand}
      model={flightController.model}
      imageUrl={flightController.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: flightController.brand,
        model: flightController.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "flight-controller",
        flightController.slug,
      )}
      comparisonProduct={{
        category: "flight-controller",
        slug: flightController.slug,
        brand: flightController.brand,
        model: flightController.model,
      }}
      specs={[
        { label: tSpecs("mcu"), value: specifications.mcu },
        {
          label: tSpecs("uart"),
          value:
            specifications.uart_count === null
              ? notSpecified
              : String(specifications.uart_count),
        },
        {
          label: tSpecs("mount"),
          value: `${specifications.mount_pattern_mm} mm`,
        },
        { label: tSpecs("weight"), value: `${specifications.fc_weight_grams} g` },
      ]}
    />
  );
}

async function RadioReceiverCard({
  radioReceiver,
  marketOffers,
}: {
  radioReceiver: CatalogRadioReceiver;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const specifications = radioReceiver.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: radioReceiver.id,
    fallbackPriceCents: radioReceiver.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={radioReceiver.brand}
      model={radioReceiver.model}
      imageUrl={radioReceiver.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: radioReceiver.brand,
        model: radioReceiver.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "radio-receiver",
        radioReceiver.slug,
      )}
      comparisonProduct={{
        category: "radio-receiver",
        slug: radioReceiver.slug,
        brand: radioReceiver.brand,
        model: radioReceiver.model,
      }}
      specs={[
        { label: tSpecs("protocol"), value: specifications.radio_protocol },
        { label: tSpecs("frequency"), value: specifications.frequency_band },
        { label: tSpecs("fcConnection"), value: specifications.fc_connection },
        {
          label: tSpecs("uartRequired"),
          value: String(specifications.uart_count_required),
        },
      ]}
    />
  );
}

async function VideoTransmitterCard({
  videoTransmitter,
  marketOffers,
}: {
  videoTransmitter: CatalogVideoTransmitter;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = videoTransmitter.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: videoTransmitter.id,
    fallbackPriceCents: videoTransmitter.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={videoTransmitter.brand}
      model={videoTransmitter.model}
      imageUrl={videoTransmitter.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: videoTransmitter.brand,
        model: videoTransmitter.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "video-transmitter",
        videoTransmitter.slug,
      )}
      comparisonProduct={{
        category: "video-transmitter",
        slug: videoTransmitter.slug,
        brand: videoTransmitter.brand,
        model: videoTransmitter.model,
      }}
      specs={[
        { label: tSpecs("videoSystemFull"), value: specifications.video_system },
        {
          label: tSpecs("maxPowerShort"),
          value: `${specifications.max_output_power_mw} mW`,
        },
        { label: tSpecs("frequency"), value: specifications.frequency_band },
        {
          label: tSpecs("weight"),
          value: formatNullableUnit(specifications.vtx_weight_grams, "g", notSpecified),
        },
      ]}
    />
  );
}

async function GpsModuleCard({
  gpsModule,
  marketOffers,
}: {
  gpsModule: CatalogGpsModule;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = gpsModule.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: gpsModule.id,
    fallbackPriceCents: gpsModule.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={gpsModule.brand}
      model={gpsModule.model}
      imageUrl={gpsModule.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: gpsModule.brand,
        model: gpsModule.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("gps-module", gpsModule.slug)}
      comparisonProduct={{
        category: "gps-module",
        slug: gpsModule.slug,
        brand: gpsModule.brand,
        model: gpsModule.model,
      }}
      specs={[
        { label: tSpecs("type"), value: specifications.module_type },
        {
          label: tSpecs("uartRequired"),
          value: String(specifications.uart_count_required),
        },
        {
          label: tSpecs("constellations"),
          value: specifications.supported_constellations,
        },
        {
          label: tSpecs("weight"),
          value:
            specifications.gps_weight_grams === null
              ? notSpecified
              : `${specifications.gps_weight_grams} g`,
        },
      ]}
    />
  );
}

async function BuzzerCard({
  buzzer,
  marketOffers,
}: {
  buzzer: CatalogBuzzer;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = buzzer.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: buzzer.id,
    fallbackPriceCents: buzzer.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={buzzer.brand}
      model={buzzer.model}
      imageUrl={buzzer.imageUrl}
      imageLabel={t("componentImageAlt", { brand: buzzer.brand, model: buzzer.model })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("buzzer", buzzer.slug)}
      comparisonProduct={{
        category: "buzzer",
        slug: buzzer.slug,
        brand: buzzer.brand,
        model: buzzer.model,
      }}
      specs={[
        { label: tSpecs("type"), value: specifications.buzzer_type },
        {
          label: tSpecs("cellCount"),
          value: formatNullableBatteryCellRange(
            specifications.min_battery_cells,
            specifications.max_battery_cells,
            notSpecified,
          ),
        },
        {
          label: tSpecs("soundLevel"),
          value:
            specifications.sound_level_db === null
              ? notSpecified
              : `${specifications.sound_level_db} dB`,
        },
        {
          label: tSpecs("weight"),
          value:
            specifications.buzzer_weight_grams === null
              ? notSpecified
              : `${specifications.buzzer_weight_grams} g`,
        },
      ]}
    />
  );
}

async function FpvCameraCard({
  fpvCamera,
  marketOffers,
}: {
  fpvCamera: CatalogFpvCamera;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = fpvCamera.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: fpvCamera.id,
    fallbackPriceCents: fpvCamera.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={fpvCamera.brand}
      model={fpvCamera.model}
      imageUrl={fpvCamera.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: fpvCamera.brand,
        model: fpvCamera.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("fpv-camera", fpvCamera.slug)}
      comparisonProduct={{
        category: "fpv-camera",
        slug: fpvCamera.slug,
        brand: fpvCamera.brand,
        model: fpvCamera.model,
      }}
      specs={[
        { label: tSpecs("videoSystemFull"), value: specifications.video_system },
        { label: tSpecs("resolution"), value: specifications.video_resolution },
        {
          label: tSpecs("format"),
          value: formatNullableText(specifications.camera_format, notSpecified),
        },
        {
          label: tSpecs("weight"),
          value: formatNullableUnit(specifications.camera_weight_grams, "g", notSpecified),
        },
      ]}
    />
  );
}

async function VideoAntennaCard({
  videoAntenna,
  marketOffers,
}: {
  videoAntenna: CatalogVideoAntenna;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const specifications = videoAntenna.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: videoAntenna.id,
    fallbackPriceCents: videoAntenna.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={videoAntenna.brand}
      model={videoAntenna.model}
      imageUrl={videoAntenna.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: videoAntenna.brand,
        model: videoAntenna.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "video-antenna",
        videoAntenna.slug,
      )}
      comparisonProduct={{
        category: "video-antenna",
        slug: videoAntenna.slug,
        brand: videoAntenna.brand,
        model: videoAntenna.model,
      }}
      specs={[
        { label: tSpecs("frequency"), value: specifications.frequency_band },
        { label: tSpecs("connector"), value: specifications.connector_type },
        { label: tSpecs("polarization"), value: specifications.polarization },
        { label: tSpecs("gain"), value: `${specifications.gain_dbi} dBi` },
      ]}
    />
  );
}

async function DigitalVtxSystemCard({
  digitalVtxSystem,
  marketOffers,
}: {
  digitalVtxSystem: CatalogDigitalVtxSystem;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = await getTranslations("Common");
  const tSpecs = await getTranslations("Builder.specs");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const specifications = digitalVtxSystem.specifications;
  const price = resolvePriceDisplay({
    marketOffers,
    componentId: digitalVtxSystem.id,
    fallbackPriceCents: digitalVtxSystem.priceCents,
  });

  return (
    <CatalogComponentCard
      brand={digitalVtxSystem.brand}
      model={digitalVtxSystem.model}
      imageUrl={digitalVtxSystem.imageUrl}
      imageLabel={t("componentImageAlt", {
        brand: digitalVtxSystem.brand,
        model: digitalVtxSystem.model,
      })}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "digital-vtx-system",
        digitalVtxSystem.slug,
      )}
      comparisonProduct={{
        category: "digital-vtx-system",
        slug: digitalVtxSystem.slug,
        brand: digitalVtxSystem.brand,
        model: digitalVtxSystem.model,
      }}
      specs={[
        { label: tSpecs("systemGeneration"), value: specifications.system_generation },
        { label: tSpecs("maxResolution"), value: specifications.max_resolution },
        {
          label: tSpecs("latency"),
          value: formatNullableUnit(specifications.latency_ms, "ms", notSpecified),
        },
        {
          label: tSpecs("weight"),
          value: formatNullableUnit(specifications.weight_grams, "g", notSpecified),
        },
      ]}
    />
  );
}

/** market resolves near-instantly (see getActiveMarketCountryCode) but
 * loadBestBuilderPublicMarketOffers is a real query — it must run
 * alongside the category catalog queries below, not after them, to avoid
 * two sequential network round-trip phases on every page load. */
async function loadMarketOffersSafely(
  market: Awaited<ReturnType<typeof getActiveMarketCountryCode>>,
): Promise<Record<string, BuilderPublicMarketOffer>> {
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    return await loadBestBuilderPublicMarketOffers({
      repository: runtime.repository,
      market,
    });
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
    return {};
  }
}

export default async function ComponentsPage() {
  const t = await getTranslations("Components");
  const activeMarket = await getActiveMarketCountryCode();
  const [
    frames,
    motors,
    propellers,
    batteries,
    escs,
    flightControllers,
    radioReceivers,
    videoTransmitters,
    gpsModules,
    buzzers,
    fpvCameras,
    videoAntennas,
    fcEscStacks,
    digitalVtxSystems,
    catalogStats,
    marketOffers,
  ] = await Promise.all([
    getFrames(),
    getMotors(),
    getPropellers(),
    getBatteries(),
    getEscs(),
    getFlightControllers(),
    getRadioReceivers(),
    getVideoTransmitters(),
    getGpsModules(),
    getBuzzers(),
    getFpvCameras(),
    getVideoAntennas(),
    getFcEscStacks({ market: activeMarket }),
    getDigitalVtxSystems(),
    getCatalogStats(),
    loadMarketOffersSafely(activeMarket),
  ]);
  const activeFcEscStacks = getActiveFcEscStacks(fcEscStacks);
  const catalogEntryCount = catalogStats.componentCount;

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-10">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          {t("backToHome")}
        </Link>

        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            {t("kicker")}
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            {t("description")}
          </p>
          <p className="mt-4 text-sm font-semibold text-zinc-600">
            {t("availableCount", { count: catalogEntryCount })}
          </p>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
          <p className="text-sm text-[var(--byfpv-muted)]">
            {t("suggestBanner.text")}
          </p>
          <Link
            href="/suggest"
            className="shrink-0 text-sm font-semibold !text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("suggestBanner.cta")}
          </Link>
        </div>

        <CatalogSection
          categorySlug="frame"
          countLabel={t("componentCount", { count: frames.length })}
          isEmpty={frames.length === 0}
        >
          {frames.map((frame) => (
            <FrameCard key={frame.id} frame={frame} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="fc-esc-stack"
          countLabel={t("stackCount", { count: activeFcEscStacks.length })}
          isEmpty={activeFcEscStacks.length === 0}
        >
          {activeFcEscStacks.map((stack) => (
            <FcEscStackCatalogCard
              key={"id" in stack ? stack.id : stack.flightController.id}
              stack={stack}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="motor"
          countLabel={t("componentCount", { count: motors.length })}
          isEmpty={motors.length === 0}
        >
          {motors.map((motor) => (
            <MotorCard key={motor.id} motor={motor} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="propeller"
          countLabel={t("componentCount", { count: propellers.length })}
          isEmpty={propellers.length === 0}
        >
          {propellers.map((propeller) => (
            <PropellerCard
              key={propeller.id}
              propeller={propeller}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="battery"
          countLabel={t("componentCount", { count: batteries.length })}
          isEmpty={batteries.length === 0}
        >
          {batteries.map((battery) => (
            <BatteryCard
              key={battery.id}
              battery={battery}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="esc"
          countLabel={t("componentCount", { count: escs.length })}
          isEmpty={escs.length === 0}
        >
          {escs.map((esc) => (
            <EscCard key={esc.id} esc={esc} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="flight-controller"
          countLabel={t("componentCount", { count: flightControllers.length })}
          isEmpty={flightControllers.length === 0}
        >
          {flightControllers.map((flightController) => (
            <FlightControllerCard
              key={flightController.id}
              flightController={flightController}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="radio-receiver"
          countLabel={t("componentCount", { count: radioReceivers.length })}
          isEmpty={radioReceivers.length === 0}
        >
          {radioReceivers.map((radioReceiver) => (
            <RadioReceiverCard
              key={radioReceiver.id}
              radioReceiver={radioReceiver}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="video-transmitter"
          countLabel={t("componentCount", { count: videoTransmitters.length })}
          isEmpty={videoTransmitters.length === 0}
        >
          {videoTransmitters.map((videoTransmitter) => (
            <VideoTransmitterCard
              key={videoTransmitter.id}
              videoTransmitter={videoTransmitter}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="gps-module"
          countLabel={t("componentCount", { count: gpsModules.length })}
          isEmpty={gpsModules.length === 0}
        >
          {gpsModules.map((gpsModule) => (
            <GpsModuleCard
              key={gpsModule.id}
              gpsModule={gpsModule}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="buzzer"
          countLabel={t("componentCount", { count: buzzers.length })}
          isEmpty={buzzers.length === 0}
        >
          {buzzers.map((buzzer) => (
            <BuzzerCard key={buzzer.id} buzzer={buzzer} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="fpv-camera"
          countLabel={t("componentCount", { count: fpvCameras.length })}
          isEmpty={fpvCameras.length === 0}
        >
          {fpvCameras.map((fpvCamera) => (
            <FpvCameraCard
              key={fpvCamera.id}
              fpvCamera={fpvCamera}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="video-antenna"
          countLabel={t("componentCount", { count: videoAntennas.length })}
          isEmpty={videoAntennas.length === 0}
        >
          {videoAntennas.map((videoAntenna) => (
            <VideoAntennaCard
              key={videoAntenna.id}
              videoAntenna={videoAntenna}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          categorySlug="digital-vtx-system"
          countLabel={t("componentCount", { count: digitalVtxSystems.length })}
          isEmpty={digitalVtxSystems.length === 0}
        >
          {digitalVtxSystems.map((digitalVtxSystem) => (
            <DigitalVtxSystemCard
              key={digitalVtxSystem.id}
              digitalVtxSystem={digitalVtxSystem}
              marketOffers={marketOffers}
            />
          ))}
        </CatalogSection>
      </section>
    </main>
  );
}
