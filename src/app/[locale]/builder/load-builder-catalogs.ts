import { getBatteries } from "@/features/catalog/get-batteries";
import { getBuzzers } from "@/features/catalog/get-buzzers";
import { getDigitalVtxSystems } from "@/features/catalog/get-digital-vtx-systems";
import { getEscs } from "@/features/catalog/get-escs";
import { getFlightControllers } from "@/features/catalog/get-flight-controllers";
import { getFcEscStacks } from "@/features/catalog/get-fc-esc-stacks";
import { getFpvCameras } from "@/features/catalog/get-fpv-cameras";
import { getFrames } from "@/features/catalog/get-frames";
import { getGpsModules } from "@/features/catalog/get-gps-modules";
import { getMotors } from "@/features/catalog/get-motors";
import { getPropellers } from "@/features/catalog/get-propellers";
import { getRadioReceivers } from "@/features/catalog/get-radio-receivers";
import { getVideoAntennas } from "@/features/catalog/get-video-antennas";
import { getVideoTransmitters } from "@/features/catalog/get-video-transmitters";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";

export async function loadBuilderCatalogs() {
  const market = await getActiveMarketCountryCode();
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
    digitalVtxSystems,
    fcEscStacks,
    historicalFcEscStacks,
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
    getDigitalVtxSystems(),
    getFcEscStacks({ market }),
    getFcEscStacks({ market, catalogStatus: "withdrawn" }),
  ]);

  return {
    frames,
    motors,
    propellers,
    batteries,
    escs,
    flightControllers,
    fcEscStacks,
    historicalFcEscStacks,
    radioReceivers,
    videoTransmitters,
    gpsModules,
    buzzers,
    fpvCameras,
    videoAntennas,
    digitalVtxSystems,
  };
}

export type BuilderCatalogs = Awaited<ReturnType<typeof loadBuilderCatalogs>>;
