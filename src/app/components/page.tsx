import type { ReactNode } from "react";
import Link from "next/link";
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
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { createBuilderComponentDetailPath } from "@/app/builder/builder-component-detail";
import { formatComponentPrice } from "@/features/builder/format-component-price";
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

function CatalogDetailLink({ href }: { href: string | null }) {
  return (
    <Link
      href={href ?? "#"}
      className="flex min-h-10 w-full items-center justify-center rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
    >
      Voir la fiche
    </Link>
  );
}

function formatCount(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatNullableText(value: string | null) {
  return value ?? "Non communiqué";
}

function formatNullableUnit(value: number | null, unit: string) {
  return value === null ? "Non communiqué" : `${value} ${unit}`;
}

function formatDischargeRate(value: number | null) {
  return value === null ? "Non communiqué" : `${value}C`;
}

function formatBatteryCellRange(minCells: number, maxCells: number) {
  return `${minCells}–${maxCells}S`;
}

function formatNullableBatteryCellRange(
  minCells: number | null,
  maxCells: number | null,
) {
  return minCells === null || maxCells === null
    ? "Non communiqué"
    : formatBatteryCellRange(minCells, maxCells);
}

type CatalogCardSpec = { label: string; value: string };

function CatalogCardImage({
  imageUrl,
  label,
}: {
  imageUrl: string | null;
  label: string;
}) {
  return (
    <div
      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--byfpv-bg)] bg-cover bg-center"
      role={imageUrl ? "img" : undefined}
      aria-label={imageUrl ? label : undefined}
      style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : {}}
    >
      {imageUrl ? (
        <span className="sr-only">{label}</span>
      ) : (
        <span className="flex h-full items-center justify-center px-1 text-center text-[10px] font-medium leading-tight text-[var(--byfpv-muted)]">
          Image à venir
        </span>
      )}
    </div>
  );
}

function CatalogComponentCard({
  categoryLabel,
  brand,
  model,
  imageUrl,
  imageLabel,
  priceCents,
  isListingPrice,
  specs,
  detailHref,
}: {
  categoryLabel?: string;
  brand: string;
  model: string;
  imageUrl: string | null;
  imageLabel: string;
  priceCents: number | null;
  isListingPrice: boolean;
  specs: CatalogCardSpec[];
  detailHref: string | null;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4">
      <div className="flex gap-3">
        <CatalogCardImage imageUrl={imageUrl} label={imageLabel} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
            {categoryLabel ? `${categoryLabel} · ${brand}` : brand}
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-base font-bold text-[var(--byfpv-text)]">
            {model}
          </h3>

          <div className="mt-2 flex items-baseline gap-2">
            {priceCents === null ? (
              <span className="text-lg font-bold text-[var(--byfpv-muted)]">—</span>
            ) : (
              <span className="text-lg font-bold text-[var(--byfpv-accent)]">
                {formatComponentPrice(priceCents)}
              </span>
            )}
          </div>
          {isListingPrice ? (
            <p className="text-xs text-[var(--byfpv-muted)]">Prix de l’annonce</p>
          ) : null}
        </div>
      </div>

      {specs.length > 0 ? (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[var(--byfpv-border)] pt-3 text-xs">
          {specs.map((spec) => (
            <div key={spec.label} className="min-w-0">
              <dt className="truncate text-[var(--byfpv-muted)]">{spec.label}</dt>
              <dd className="truncate font-semibold text-[var(--byfpv-text)]">
                {spec.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <CatalogDetailLink href={detailHref} />
    </article>
  );
}

function CatalogSection({
  title,
  description,
  countLabel,
  emptyTitle,
  emptyDescription,
  isEmpty,
  children,
}: {
  title: string;
  description: string;
  countLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  isEmpty: boolean;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          {title}
        </h2>
        <p className="max-w-3xl text-base leading-7 text-zinc-700">
          {description}
        </p>
        <p className="text-sm font-semibold text-zinc-600">{countLabel}</p>
      </header>

      {isEmpty ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6">
          <h3 className="text-xl font-bold tracking-normal text-zinc-950">
            {emptyTitle}
          </h3>
          <p className="mt-3 text-base leading-7 text-zinc-700">
            {emptyDescription}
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

function FrameCard({
  frame,
  marketOffers,
}: {
  frame: CatalogFrame;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de la frame ${frame.brand} ${frame.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("frame", frame.slug)}
      specs={[
        { label: "Empattement", value: `${specifications.wheelbase_mm} mm` },
        {
          label: "Hélice max",
          value: `${specifications.max_prop_size_inches}″`,
        },
        {
          label: "Poids",
          value: formatNullableUnit(specifications.frame_weight_grams, "g"),
        },
        {
          label: "Format",
          value: formatNullableText(specifications.frame_format),
        },
      ]}
    />
  );
}

function MotorCard({
  motor,
  marketOffers,
}: {
  motor: CatalogMotor;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image du moteur ${motor.brand} ${motor.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("motor", motor.slug)}
      specs={[
        {
          label: "Stator",
          value: `${specifications.stator_width_mm}x${specifications.stator_height_mm} mm`,
        },
        { label: "KV", value: `${specifications.kv} KV` },
        {
          label: "Montage frame",
          value: `${specifications.mount_pattern_mm} mm`,
        },
        {
          label: "Poids",
          value: `${specifications.motor_weight_grams} g`,
        },
      ]}
    />
  );
}

function PropellerCard({
  propeller,
  marketOffers,
}: {
  propeller: CatalogPropeller;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de l'hélice ${propeller.brand} ${propeller.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("propeller", propeller.slug)}
      specs={[
        { label: "Diamètre", value: `${specifications.diameter_inches}″` },
        {
          label: "Pas",
          value: formatNullableUnit(specifications.pitch_inches, "″"),
        },
        { label: "Pales", value: String(specifications.blade_count) },
        { label: "Matériau", value: specifications.material },
      ]}
    />
  );
}

function BatteryCard({
  battery,
  marketOffers,
}: {
  battery: CatalogBattery;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de la batterie ${battery.brand} ${battery.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("battery", battery.slug)}
      specs={[
        { label: "Cellules", value: `${specifications.cell_count}S` },
        { label: "Capacité", value: `${specifications.capacity_mah} mAh` },
        {
          label: "Décharge continue",
          value: formatDischargeRate(specifications.continuous_discharge_c),
        },
        {
          label: "Poids",
          value: `${specifications.battery_weight_grams} g`,
        },
      ]}
    />
  );
}

function EscCard({
  esc,
  marketOffers,
}: {
  esc: CatalogEsc;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de l'ESC ${esc.brand} ${esc.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("esc", esc.slug)}
      specs={[
        { label: "Type", value: specifications.esc_type },
        {
          label: "Courant continu",
          value: `${specifications.continuous_current_amps} A`,
        },
        {
          label: "Batterie",
          value: `${specifications.min_battery_cells}S-${specifications.max_battery_cells}S`,
        },
        { label: "Poids", value: `${specifications.esc_weight_grams} g` },
      ]}
    />
  );
}

function FlightControllerCard({
  flightController,
  marketOffers,
}: {
  flightController: CatalogFlightController;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image du contrôleur de vol ${flightController.brand} ${flightController.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "flight-controller",
        flightController.slug,
      )}
      specs={[
        { label: "MCU", value: specifications.mcu },
        {
          label: "UART",
          value:
            specifications.uart_count === null
              ? "Non communiqué"
              : String(specifications.uart_count),
        },
        {
          label: "Montage",
          value: `${specifications.mount_pattern_mm} mm`,
        },
        { label: "Poids", value: `${specifications.fc_weight_grams} g` },
      ]}
    />
  );
}

function RadioReceiverCard({
  radioReceiver,
  marketOffers,
}: {
  radioReceiver: CatalogRadioReceiver;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image du récepteur radio ${radioReceiver.brand} ${radioReceiver.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "radio-receiver",
        radioReceiver.slug,
      )}
      specs={[
        { label: "Protocole", value: specifications.radio_protocol },
        { label: "Fréquence", value: specifications.frequency_band },
        { label: "Connexion FC", value: specifications.fc_connection },
        {
          label: "UART requis",
          value: String(specifications.uart_count_required),
        },
      ]}
    />
  );
}

function VideoTransmitterCard({
  videoTransmitter,
  marketOffers,
}: {
  videoTransmitter: CatalogVideoTransmitter;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de l'émetteur vidéo ${videoTransmitter.brand} ${videoTransmitter.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "video-transmitter",
        videoTransmitter.slug,
      )}
      specs={[
        { label: "Système vidéo", value: specifications.video_system },
        {
          label: "Puissance max",
          value: `${specifications.max_output_power_mw} mW`,
        },
        { label: "Fréquence", value: specifications.frequency_band },
        {
          label: "Poids",
          value: formatNullableUnit(specifications.vtx_weight_grams, "g"),
        },
      ]}
    />
  );
}

function GpsModuleCard({
  gpsModule,
  marketOffers,
}: {
  gpsModule: CatalogGpsModule;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image du module GPS ${gpsModule.brand} ${gpsModule.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("gps-module", gpsModule.slug)}
      specs={[
        { label: "Type", value: specifications.module_type },
        {
          label: "UART requis",
          value: String(specifications.uart_count_required),
        },
        {
          label: "Constellations",
          value: specifications.supported_constellations,
        },
        {
          label: "Poids",
          value:
            specifications.gps_weight_grams === null
              ? "Non communiqué"
              : `${specifications.gps_weight_grams} g`,
        },
      ]}
    />
  );
}

function BuzzerCard({
  buzzer,
  marketOffers,
}: {
  buzzer: CatalogBuzzer;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image du buzzer ${buzzer.brand} ${buzzer.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("buzzer", buzzer.slug)}
      specs={[
        { label: "Type", value: specifications.buzzer_type },
        {
          label: "Cellules",
          value: formatNullableBatteryCellRange(
            specifications.min_battery_cells,
            specifications.max_battery_cells,
          ),
        },
        {
          label: "Niveau sonore",
          value:
            specifications.sound_level_db === null
              ? "Non communiqué"
              : `${specifications.sound_level_db} dB`,
        },
        {
          label: "Poids",
          value:
            specifications.buzzer_weight_grams === null
              ? "Non communiqué"
              : `${specifications.buzzer_weight_grams} g`,
        },
      ]}
    />
  );
}

function FpvCameraCard({
  fpvCamera,
  marketOffers,
}: {
  fpvCamera: CatalogFpvCamera;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de la caméra FPV ${fpvCamera.brand} ${fpvCamera.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath("fpv-camera", fpvCamera.slug)}
      specs={[
        { label: "Système vidéo", value: specifications.video_system },
        { label: "Résolution", value: specifications.video_resolution },
        {
          label: "Format",
          value: formatNullableText(specifications.camera_format),
        },
        {
          label: "Poids",
          value: formatNullableUnit(specifications.camera_weight_grams, "g"),
        },
      ]}
    />
  );
}

function VideoAntennaCard({
  videoAntenna,
  marketOffers,
}: {
  videoAntenna: CatalogVideoAntenna;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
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
      imageLabel={`Image de l'antenne vidéo ${videoAntenna.brand} ${videoAntenna.model}`}
      priceCents={price.priceCents}
      isListingPrice={price.isListingPrice}
      detailHref={createBuilderComponentDetailPath(
        "video-antenna",
        videoAntenna.slug,
      )}
      specs={[
        { label: "Fréquence", value: specifications.frequency_band },
        { label: "Connecteur", value: specifications.connector_type },
        { label: "Polarisation", value: specifications.polarization },
        { label: "Gain", value: `${specifications.gain_dbi} dBi` },
      ]}
    />
  );
}

export default async function ComponentsPage() {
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
  ]);
  let marketOffers: Record<string, BuilderPublicMarketOffer> = {};
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    marketOffers = await loadBestBuilderPublicMarketOffers({
      repository: runtime.repository,
      market: activeMarket,
    });
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
  }
  const activeFcEscStacks = getActiveFcEscStacks(fcEscStacks);
  const componentCount =
    frames.length +
    motors.length +
    propellers.length +
    batteries.length +
    escs.length +
    flightControllers.length +
    radioReceivers.length +
    videoTransmitters.length +
    gpsModules.length +
    buzzers.length +
    fpvCameras.length +
    videoAntennas.length;
  const catalogEntryCount = componentCount + activeFcEscStacks.length;

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-10">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          Retour à l’accueil
        </Link>

        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Catalogue FPV
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Composants disponibles
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Consulte les frames, moteurs, hélices, batteries, ESC, contrôleurs
            de vol, récepteurs radio, émetteurs vidéo, modules GPS, buzzers,
            caméras FPV et antennes vidéo disponibles pour préparer une
            configuration de drone FPV compatible.
          </p>
          <p className="mt-4 text-sm font-semibold text-zinc-600">
            {formatCount(
              catalogEntryCount,
              "composant disponible",
              "composants disponibles",
            )}
          </p>
        </header>

        <CatalogSection
          title="Frames"
          description="Les châssis définissent la taille maximale des hélices, les formats de montage moteur et les contraintes physiques principales."
          countLabel={formatCount(
            frames.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune frame disponible"
          emptyDescription="La catégorie frame existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={frames.length === 0}
        >
          {frames.map((frame) => (
            <FrameCard key={frame.id} frame={frame} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Stacks FC + ESC"
          description="Les stacks regroupent un contrôleur de vol et un ESC compatibles, avec un prix et un poids comptés une seule fois."
          countLabel={formatCount(activeFcEscStacks.length, "stack", "stacks")}
          emptyTitle="Aucune stack FC + ESC disponible"
          emptyDescription="Aucune stack active n’est encore publiée dans le catalogue."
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
          title="Moteurs"
          description="Les moteurs indiquent leur motif de montage frame, leur type de montage d’hélice et leur plage de batterie."
          countLabel={formatCount(
            motors.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun moteur disponible"
          emptyDescription="La catégorie motor existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={motors.length === 0}
        >
          {motors.map((motor) => (
            <MotorCard key={motor.id} motor={motor} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Hélices"
          description="Les hélices décrivent leur diamètre, leur pas, leur nombre de pales et leur type de montage."
          countLabel={formatCount(
            propellers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune hélice disponible"
          emptyDescription="La catégorie propeller existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="Batteries"
          description="Les batteries indiquent leur chimie, leur nombre de cellules, leur capacité, leurs taux de décharge et leur connecteur."
          countLabel={formatCount(
            batteries.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune batterie disponible"
          emptyDescription="La catégorie battery existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="ESC"
          description="Les ESC indiquent leur type, leur courant accepté, leur plage de batterie, leur motif de montage et leur connecteur d’alimentation."
          countLabel={formatCount(escs.length, "composant", "composants")}
          emptyTitle="Aucun ESC disponible"
          emptyDescription="La catégorie esc existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={escs.length === 0}
        >
          {escs.map((esc) => (
            <EscCard key={esc.id} esc={esc} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Contrôleurs de vol"
          description="Les contrôleurs de vol indiquent leur MCU, leur gyroscope, leurs sorties moteur, leur plage de batterie et leur format de montage."
          countLabel={formatCount(
            flightControllers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun contrôleur de vol disponible"
          emptyDescription="La catégorie flight-controller existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="Récepteurs radio"
          description="Les récepteurs radio indiquent leur protocole, leur bande de fréquence, leur connexion au contrôleur de vol et leurs besoins en UART."
          countLabel={formatCount(
            radioReceivers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun récepteur radio disponible"
          emptyDescription="La catégorie radio-receiver existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="Émetteurs vidéo"
          description="Les émetteurs vidéo indiquent leur système vidéo, leur bande de fréquence, leur plage de batterie, leur puissance et leurs besoins en UART."
          countLabel={formatCount(
            videoTransmitters.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun émetteur vidéo disponible"
          emptyDescription="La catégorie video-transmitter existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="Modules GPS"
          description="Les modules GPS indiquent leur connexion au contrôleur de vol, leurs besoins en UART, leurs constellations et leurs caractéristiques de réception."
          countLabel={formatCount(
            gpsModules.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun module GPS disponible"
          emptyDescription="La catégorie gps-module existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="Buzzers"
          description="Les buzzers indiquent leur plage de cellules batterie, leur interface de commande, leur batterie de secours et leurs alarmes."
          countLabel={formatCount(
            buzzers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun buzzer disponible"
          emptyDescription="La catégorie buzzer existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={buzzers.length === 0}
        >
          {buzzers.map((buzzer) => (
            <BuzzerCard key={buzzer.id} buzzer={buzzer} marketOffers={marketOffers} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Caméras FPV"
          description="Les caméras FPV indiquent leur système vidéo, leur capteur, leur résolution, leur format mécanique et leur plage de tension."
          countLabel={formatCount(
            fpvCameras.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune caméra FPV disponible"
          emptyDescription="La catégorie fpv-camera existe, mais aucun composant n’est encore publié dans le catalogue."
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
          title="Antennes vidéo"
          description="Les antennes vidéo indiquent leur bande de fréquence, leur polarisation, leur connecteur, leur gain et leurs contraintes physiques."
          countLabel={formatCount(
            videoAntennas.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune antenne vidéo disponible"
          emptyDescription="La catégorie video-antenna existe, mais aucun composant n’est encore publié dans le catalogue."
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
      </section>
    </main>
  );
}
