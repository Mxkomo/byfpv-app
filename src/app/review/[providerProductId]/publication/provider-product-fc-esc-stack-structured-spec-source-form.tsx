"use client";

import { useActionState } from "react";
import type { FcEscStackPublicationDraft } from "@/server/fc-esc-stack-publication/fc-esc-stack-publication-types";
import type { SaveProviderProductFcEscStackStructuredSpecSourceActionResult } from "@/server/provider-product-review/provider-product-fc-esc-stack-structured-spec-source-action";
import type { FcEscStackReviewStructuredDraft } from "@/server/provider-product-review/provider-product-fc-esc-stack-review-preparation";
import type { FcEscStackStructuredSpecSourceDraft } from "@/server/provider-product-structured-spec-source";

type StructuredSpecInitialDraft =
  | FcEscStackStructuredSpecSourceDraft
  | Omit<FcEscStackPublicationDraft, "providerProductId">
  | FcEscStackReviewStructuredDraft;

type StructuredSpecSourceItems =
  | FcEscStackStructuredSpecSourceDraft["items"]
  | FcEscStackReviewStructuredDraft["items"];

function hasStructuredSourceItems(
  items: StructuredSpecInitialDraft["items"],
): items is StructuredSpecSourceItems {
  return (
    typeof items === "object" &&
    items !== null &&
    !Array.isArray(items) &&
    "flightController" in items &&
    "esc" in items
  );
}

type Props = Readonly<{
  action(
    formData: FormData,
  ): Promise<SaveProviderProductFcEscStackStructuredSpecSourceActionResult>;
  providerProductId: string;
  initialDraft: StructuredSpecInitialDraft | null;
}>;

const text = (value: unknown) => value === null || value === undefined ? "" : String(value);

type StructuredSpecInputProps = {
  name: string;
  label: string;
  value?: string;
  type?: "text" | "number";
  placeholder?: string;
};

function StructuredSpecInput({
  name,
  label,
  value = "",
  type = "text",
  placeholder,
}: StructuredSpecInputProps) {
  const isRequired =
    name !== "description" &&
    name !== "imageUrl" &&
    name !== "stackHeightMm" &&
    name !== "fcUartCount" &&
    name !== "fcBlackboxStorageMb" &&
    // Optional: burst and power lead are often unpublished (whoop AIO), and
    // the AIO fields below only apply to an AIO.
    name !== "escBurstCurrentAmps" &&
    name !== "escPowerConnectorType" &&
    name !== "fcBatteryConnector" &&
    !name.startsWith("rx") &&
    !name.startsWith("vtx");

  return (
    <label className="grid gap-1 text-sm">
      <span className="font-semibold text-zinc-700">{label}</span>
      <input
        required={isRequired}
        type={type}
        step={type === "number" ? "any" : undefined}
        name={name}
        defaultValue={value}
        placeholder={placeholder}
        className="min-h-10 rounded-md border border-zinc-300 px-3"
      />
    </label>
  );
}

export function ProviderProductFcEscStackStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Props) {
  const [state, formAction, pending] = useActionState(
    async (
      _previous:
        | SaveProviderProductFcEscStackStructuredSpecSourceActionResult
        | null,
      data: FormData,
    ) => action(data),
    null,
  );

  const items = initialDraft?.items;

  const fc =
    items === undefined
      ? undefined
      : hasStructuredSourceItems(items)
        ? (items.flightController as Record<string, unknown>)
        : (items.find(
            (item) => item.role === "flight-controller",
          )?.specifications as Record<string, unknown> | undefined);

  const esc =
    items === undefined
      ? undefined
      : hasStructuredSourceItems(items)
        ? (items.esc as Record<string, unknown>)
        : (items.find(
            (item) => item.role === "esc",
          )?.specifications as Record<string, unknown> | undefined);

  // A whoop AIO's integrated receiver / VTX, when the draft has them.
  const integrated = (role: "radio-receiver" | "video-transmitter", key: "radioReceiver" | "videoTransmitter") =>
    items === undefined
      ? undefined
      : hasStructuredSourceItems(items)
        ? ((items as Record<string, unknown>)[key] as Record<string, unknown> | undefined)
        : (items.find((item) => item.role === role)?.specifications as
            | Record<string, unknown>
            | undefined);
  const rx = integrated("radio-receiver", "radioReceiver");
  const vtx = integrated("video-transmitter", "videoTransmitter");

  // reste du composant
  return <section className="rounded-md border border-zinc-200 bg-white p-5">
    <p className="text-sm font-semibold uppercase text-zinc-500">Source structurée privée</p>
    <h2 className="mt-2 text-2xl font-bold text-zinc-950">Compléter la stack FC + ESC</h2>
    <p className="mt-2 text-sm text-zinc-700">La sauvegarde crée immédiatement une nouvelle extraction canonique. Le payload AliExpress reste inchangé.</p>
    <form action={formAction} className="mt-6 grid gap-6">
      <input type="hidden" name="providerProductId" value={providerProductId}/><input type="hidden" name="bundleType" value="fc-esc-stack"/>
      <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1 text-sm"><span className="font-semibold">Mode</span><select name="integrationMode" defaultValue={initialDraft?.integrationMode ?? "two-board-stack"} className="min-h-10 rounded-md border px-3"><option value="two-board-stack">Deux cartes</option><option value="aio">AIO</option></select></label><StructuredSpecInput name="brand" label="Marque" value={initialDraft?.brand}/><StructuredSpecInput name="model" label="Modèle" value={initialDraft?.model}/><StructuredSpecInput name="slug" label="Slug" value={initialDraft?.slug}/><StructuredSpecInput name="description" label="Description" value={initialDraft?.description ?? ""}/><StructuredSpecInput name="imageUrl" label="URL image" value={initialDraft?.imageUrl ?? ""}/><StructuredSpecInput name="mountPatternMm" label="Montage" value={initialDraft?.mountPatternMm}/><StructuredSpecInput name="fcEscConnection" label="Connexion FC/ESC" value={initialDraft?.fcEscConnection}/><StructuredSpecInput name="stackHeightMm" label="Hauteur stack (mm)" type="number" value={text(initialDraft?.stackHeightMm)}/><StructuredSpecInput name="totalWeightGrams" label="Poids total (g)" type="number" value={text(initialDraft?.totalWeightGrams)}/></div>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg font-bold">Flight Controller</legend><StructuredSpecInput name="fcControllerType" label="Type" value={text(fc?.controller_type)}/><StructuredSpecInput name="fcMcu" label="MCU" value={text(fc?.mcu)}/><StructuredSpecInput name="fcGyro" label="Gyroscope" value={text(fc?.gyro)}/><StructuredSpecInput name="fcUartCount" label="UART" type="number" value={text(fc?.uart_count)} placeholder="Laisser vide si non communiqué"/><StructuredSpecInput name="fcMotorOutputCount" label="Sorties moteur" type="number" value={text(fc?.motor_output_count)}/><StructuredSpecInput name="fcMinBatteryCells" label="Cellules min" type="number" value={text(fc?.min_battery_cells)}/><StructuredSpecInput name="fcMaxBatteryCells" label="Cellules max" type="number" value={text(fc?.max_battery_cells)}/><StructuredSpecInput name="fcMountPatternMm" label="Montage FC" value={text(fc?.mount_pattern_mm)}/><StructuredSpecInput name="fcFirmware" label="Firmware" value={text(fc?.firmware)}/><label><span className="text-sm font-semibold">OSD</span><select name="fcHasOsd" defaultValue={text(fc?.has_osd || false)} className="ml-2 rounded-md border px-3 py-2"><option value="true">Oui</option><option value="false">Non</option></select></label><StructuredSpecInput name="fcBlackboxStorageMb" label="Blackbox (Mo)" type="number" value={text(fc?.blackbox_storage_mb)} placeholder="Laisser vide si non communiqué (ex. slot microSD amovible)"/><label><span className="text-sm font-semibold">Baromètre</span><select name="fcHasBarometer" defaultValue={text(fc?.has_barometer || false)} className="ml-2 rounded-md border px-3 py-2"><option value="true">Oui</option><option value="false">Non</option></select></label><StructuredSpecInput name="fcWeightGrams" label="Poids FC (g)" type="number" value={text(fc?.fc_weight_grams)}/><StructuredSpecInput name="fcBatteryConnector" label="Prise batterie sur la carte (AIO)" value={text(fc?.battery_connector)} placeholder="BT2.0, A30, PH2.0… Vide si alimenté par l’ESC"/></fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg font-bold">ESC</legend><StructuredSpecInput name="escType" label="Type ESC" value={text(esc?.esc_type)}/><StructuredSpecInput name="escMotorOutputCount" label="Sorties moteur" type="number" value={text(esc?.motor_output_count)}/><StructuredSpecInput name="escContinuousCurrentAmps" label="Courant continu (A)" type="number" value={text(esc?.continuous_current_amps)}/><StructuredSpecInput name="escBurstCurrentAmps" label="Courant burst (A)" type="number" value={text(esc?.burst_current_amps)} placeholder="Vide si non communiqué"/><StructuredSpecInput name="escMinBatteryCells" label="Cellules min" type="number" value={text(esc?.min_battery_cells)}/><StructuredSpecInput name="escMaxBatteryCells" label="Cellules max" type="number" value={text(esc?.max_battery_cells)}/><StructuredSpecInput name="escMountPatternMm" label="Montage ESC" value={text(esc?.mount_pattern_mm)}/><StructuredSpecInput name="escFirmware" label="Firmware" value={text(esc?.firmware)}/><StructuredSpecInput name="escPowerConnectorType" label="Connecteur alimentation" value={text(esc?.power_connector_type)}/><StructuredSpecInput name="escWeightGrams" label="Poids ESC (g)" type="number" value={text(esc?.esc_weight_grams)}/></fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg font-bold">Récepteur intégré (AIO seulement)</legend><p className="text-sm text-zinc-600 sm:col-span-2">Laisser le protocole vide s’il n’y a pas de récepteur sur la carte.</p><StructuredSpecInput name="rxRadioProtocol" label="Protocole" value={text(rx?.radio_protocol)} placeholder="ELRS, CRSF…"/><StructuredSpecInput name="rxFrequencyBand" label="Bande" value={text(rx?.frequency_band)} placeholder="2.4 GHz"/><label><span className="text-sm font-semibold">Télémétrie</span><select name="rxTelemetrySupported" defaultValue={text(rx?.telemetry_supported)} className="ml-2 rounded-md border px-3 py-2"><option value="">Non communiqué</option><option value="true">Oui</option><option value="false">Non</option></select></label><StructuredSpecInput name="rxAntennaCount" label="Antennes" type="number" value={text(rx?.antenna_count)} placeholder="Vide si non communiqué"/></fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg font-bold">Émetteur vidéo intégré (AIO seulement)</legend><p className="text-sm text-zinc-600 sm:col-span-2">Laisser le système vidéo vide s’il n’y a pas de VTX sur la carte.</p><StructuredSpecInput name="vtxVideoSystem" label="Système vidéo" value={text(vtx?.video_system)} placeholder="Analog"/><StructuredSpecInput name="vtxFrequencyBand" label="Bande" value={text(vtx?.frequency_band)} placeholder="5.8 GHz"/><StructuredSpecInput name="vtxMaxOutputPowerMw" label="Puissance max (mW)" type="number" value={text(vtx?.max_output_power_mw)}/><StructuredSpecInput name="vtxAntennaConnector" label="Connecteur d’antenne" value={text(vtx?.antenna_connector)} placeholder="U.FL — vide si antenne soudée"/><label><span className="text-sm font-semibold">Antenne soudée</span><select name="vtxIncludesAntenna" defaultValue={text(vtx?.includes_antenna)} className="ml-2 rounded-md border px-3 py-2"><option value="">—</option><option value="true">Oui</option><option value="false">Non</option></select></label></fieldset>
      {state && !state.ok ? <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 font-semibold text-red-900">{state.message}</p> : null}
      {state?.ok ? <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 p-3 font-semibold text-emerald-900">{state.changed ? `Source sauvegardée et extraction ${state.extractorVersion} créée.` : "Aucune modification technique détectée."}</p> : null}
      <button disabled={pending} className="min-h-10 rounded-md bg-zinc-950 px-4 py-2 font-semibold text-white disabled:opacity-50">{pending ? "Sauvegarde…" : "Sauvegarder et ré-extraire"}</button>
    </form>
  </section>;
}
