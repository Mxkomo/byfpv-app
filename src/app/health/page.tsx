import { getSupabaseEnvStatus } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default function HealthPage() {
  const supabaseStatus = getSupabaseEnvStatus();

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-3xl flex-col justify-center gap-8">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Diagnostic
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950">
            Santé de l’application
          </h1>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">Next.js</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-950">
              fonctionne
            </p>
          </div>

          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">Supabase</p>
            <p className="mt-2 text-2xl font-semibold text-zinc-950">
              {supabaseStatus.isConfigured ? "configuré" : "non configuré"}
            </p>
          </div>
        </div>

        {!supabaseStatus.isConfigured ? (
          <p className="text-base leading-7 text-zinc-700">
            Les variables publiques Supabase attendues ne sont pas encore toutes
            présentes dans l’environnement local.
          </p>
        ) : null}
      </section>
    </main>
  );
}
