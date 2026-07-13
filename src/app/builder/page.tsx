import Link from "next/link";
import { getBatteries } from "@/features/catalog/get-batteries";
import { getBuzzers } from "@/features/catalog/get-buzzers";
import { getEscs } from "@/features/catalog/get-escs";
import { getFlightControllers } from "@/features/catalog/get-flight-controllers";
import { getFpvCameras } from "@/features/catalog/get-fpv-cameras";
import { getFrames } from "@/features/catalog/get-frames";
import { getGpsModules } from "@/features/catalog/get-gps-modules";
import { getMotors } from "@/features/catalog/get-motors";
import { getPropellers } from "@/features/catalog/get-propellers";
import { getRadioReceivers } from "@/features/catalog/get-radio-receivers";
import { getVideoAntennas } from "@/features/catalog/get-video-antennas";
import { getVideoTransmitters } from "@/features/catalog/get-video-transmitters";
import { FrameMotorPropellerBuilder } from "./frame-motor-propeller-builder";

export default async function BuilderPage() {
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
  ]);

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          Retour à l’accueil
        </Link>

        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Configurateur FPV
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Vérifier une frame, une hélice, un moteur, une batterie, un ESC et
            un contrôleur de vol avec un récepteur radio, un émetteur vidéo et
            un module GPS, puis un buzzer, une caméra FPV et une antenne vidéo
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Sélectionne douze composants du catalogue de démonstration pour
            composer les vérifications de compatibilité disponibles.
          </p>
        </header>

        <FrameMotorPropellerBuilder
          frames={frames}
          motors={motors}
          propellers={propellers}
          batteries={batteries}
          escs={escs}
          flightControllers={flightControllers}
          radioReceivers={radioReceivers}
          videoTransmitters={videoTransmitters}
          gpsModules={gpsModules}
          buzzers={buzzers}
          fpvCameras={fpvCameras}
          videoAntennas={videoAntennas}
        />

        <Link
          href="/components"
          className="text-sm font-medium text-zinc-600 underline-offset-4 hover:underline"
        >
          Voir le catalogue des frames
        </Link>
      </section>
    </main>
  );
}
