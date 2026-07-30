import { notFound } from "next/navigation";
import Link from "next/link";
import { loadBuilderCatalogs } from "../../../load-builder-catalogs";
import { formatComponentPrice } from "@/features/builder/format-component-price";

export default async function FcEscStackDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalogs = await loadBuilderCatalogs();
  const stack = catalogs.fcEscStacks.find((item) => item.slug === slug);
  if (!stack) notFound();
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  return <main className="byfpv-builder-page px-5 py-8 sm:px-8"><article className="byfpv-builder-container max-w-5xl">
    <Link href="/builder/select/fc-esc-stack" className="text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:underline">Retour aux stacks</Link>
    <header className="mt-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-[var(--byfpv-accent)]">Stack FC + ESC</p>
      <h1 className="mt-2 text-[30px] font-bold sm:text-[34px]">{stack.brand} — {stack.model}</h1>
      {stack.description ? <p className="mt-3 max-w-3xl leading-7 text-[var(--byfpv-muted)]">{stack.description}</p> : null}
      <p className="mt-4 text-lg font-semibold">{formatComponentPrice(stack.priceCents)} · {stack.totalWeightGrams} g</p>
    </header>
    <div className="mt-8 grid gap-5 md:grid-cols-3">
      <section className="byfpv-builder-panel p-5"><h2 className="text-xl font-bold">Bundle</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{stack.mountPatternMm} · {stack.fcEscConnection} · {stack.stackHeightMm ?? "Hauteur non renseignée"} mm</p></section>
      <section className="byfpv-builder-panel p-5"><h2 className="text-xl font-bold">Flight Controller</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{fc.mcu} · {fc.gyro} · {fc.uart_count} UART · {fc.motor_output_count} sorties · {fc.firmware}</p></section>
      <section className="byfpv-builder-panel p-5"><h2 className="text-xl font-bold">ESC</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{esc.esc_type} · {esc.continuous_current_amps} A · {esc.burst_current_amps} A · {esc.firmware}</p></section>
    </div>
  </article></main>;
}
