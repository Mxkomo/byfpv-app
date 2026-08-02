"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import type {
  FrameRepublicationPreparation,
} from "@/server/frame-republication/index";
import type {
  ProviderProductFrameRepublicationActionState,
} from "./provider-product-frame-republication-action-state";

type Action = (
  state: ProviderProductFrameRepublicationActionState,
  formData: FormData,
) => Promise<ProviderProductFrameRepublicationActionState>;

function SubmitButton({ enabled }: { enabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={!enabled || pending}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Republication en cours" : "Republier le composant"}
    </button>
  );
}

function Confirmation({
  id,
  name,
  checked,
  onChange,
  children,
}: {
  id: string;
  name: string;
  checked: boolean;
  onChange(value: boolean): void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-zinc-700 bg-zinc-950/70 p-3">
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-zinc-100">
        <input
          id={id}
          name={name}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.currentTarget.checked)}
          className="mt-0.5 size-4 rounded border-zinc-500 bg-zinc-950 text-emerald-500 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        />
        <span>{children}</span>
      </label>
    </div>
  );
}

export function ProviderProductFrameRepublicationForm({
  action,
  initialState,
  preparation,
}: {
  action: Action;
  initialState: ProviderProductFrameRepublicationActionState;
  preparation: FrameRepublicationPreparation;
}) {
  const [state, formAction] = useActionState(action, initialState);
  const [confirmSpecifications, setConfirmSpecifications] = useState(false);
  const [confirmIdentity, setConfirmIdentity] = useState(false);
  const [confirmRepublication, setConfirmRepublication] = useState(false);
  const snapshot = preparation.snapshot;
  const component = snapshot.component;
  const publication = snapshot.publication;
  const source = snapshot.source;
  const resolution = snapshot.resolution;
  const specifications = preparation.specifications;

  if (!preparation.eligible || !component || !publication || !source || !resolution || !specifications) {
    return (
      <section className="rounded-md border border-amber-700 bg-zinc-950 p-5 text-zinc-100">
        <h1 className="text-2xl font-bold">Republication bloquée</h1>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-amber-100">
          {preparation.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
        </ul>
      </section>
    );
  }

  if (state.status === "published") {
    return (
      <section className="rounded-md border border-emerald-700 bg-zinc-950 p-5 text-zinc-100">
        <h1 className="text-2xl font-bold">Composant republié</h1>
        <p role="status" className="mt-3 text-sm text-emerald-200">{state.message}</p>
        <Link href={state.canonicalPath} className="mt-4 inline-flex text-sm font-semibold underline focus-visible:ring-2 focus-visible:ring-emerald-300">
          Ouvrir le composant public
        </Link>
      </section>
    );
  }

  const allConfirmed = confirmSpecifications && confirmIdentity && confirmRepublication;
  const currentName = `${component.brand} ${component.model}`;

  return (
    <section className="rounded-md border border-zinc-700 bg-zinc-900 p-5 text-zinc-100">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-300">Publication retirée</p>
      <h1 className="mt-2 text-3xl font-bold">Republier le composant corrigé</h1>
      <div className="mt-5 grid gap-3 rounded-md border border-zinc-700 bg-zinc-950/60 p-4 text-sm sm:grid-cols-2">
        <p>Publication : <strong>{publication.id}</strong></p>
        <p>Composant : <strong>{component.id}</strong></p>
        <p>Configuration : <strong>{resolution.selectedConfiguration === "wide-x" ? "Wide X" : "DC"}</strong></p>
        <p>Révision résolution : <strong>{resolution.revision}</strong></p>
        <p>Révision source : <strong>{source.revision}</strong></p>
        <p>Snapshot : <strong className="break-all">{source.sourceSnapshotId}</strong></p>
        <p>Ancien nom : <strong>{currentName}</strong></p>
        <p>Ancien slug : <strong>{component.slug}</strong></p>
      </div>

      <dl className="mt-5 grid gap-2 rounded-md border border-zinc-700 bg-zinc-950/60 p-4 text-sm sm:grid-cols-2">
        {Object.entries(specifications).map(([key, value]) => (
          <div key={key}><dt className="text-zinc-400">{key}</dt><dd className="font-semibold">{Array.isArray(value) ? value.join(", ") : String(value)}</dd></div>
        ))}
      </dl>

      {state.status === "error" ? (
        <p role="alert" className="mt-4 rounded-md border border-red-700 bg-red-950/40 p-3 text-sm text-red-100">{state.message}</p>
      ) : null}

      <form action={formAction} className="mt-5 grid gap-4">
        <input type="hidden" name="expectedPublicationId" value={publication.id} />
        <input type="hidden" name="expectedPublicComponentId" value={component.id} />
        <input type="hidden" name="expectedStructuredSourceRevision" value={source.revision} />
        <input type="hidden" name="expectedSourceSnapshotId" value={source.sourceSnapshotId ?? ""} />
        <input type="hidden" name="expectedFrameConfigurationResolutionRevision" value={resolution.revision} />
        <input type="hidden" name="expectedOldSlug" value={component.slug} />

        <div>
          <label htmlFor="frame-republication-public-name" className="text-sm font-semibold">Nom public</label>
          <input
            id="frame-republication-public-name"
            name="publicName"
            type="text"
            required
            defaultValue={currentName}
            onChange={() => setConfirmIdentity(false)}
            className="mt-2 min-h-10 w-full rounded-md border border-zinc-600 bg-zinc-950 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          />
        </div>
        <div>
          <label htmlFor="frame-republication-public-slug" className="text-sm font-semibold">Slug public</label>
          <input
            id="frame-republication-public-slug"
            name="publicSlug"
            type="text"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            required
            defaultValue={component.slug}
            onChange={() => setConfirmIdentity(false)}
            className="mt-2 min-h-10 w-full rounded-md border border-zinc-600 bg-zinc-950 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          />
        </div>

        <Confirmation id="confirm-frame-republication-specifications" name="confirmSpecifications" checked={confirmSpecifications} onChange={setConfirmSpecifications}>
          Je confirme que les spécifications et la configuration commerciale affichées correspondent à la source structurée courante.
        </Confirmation>
        <Confirmation id="confirm-frame-republication-identity" name="confirmIdentity" checked={confirmIdentity} onChange={setConfirmIdentity}>
          Je confirme l’identité publique et le slug affichés.
        </Confirmation>
        <Confirmation id="confirm-frame-republication-now" name="confirmRepublication" checked={confirmRepublication} onChange={setConfirmRepublication}>
          Je confirme que cette publication précédemment retirée doit être réactivée immédiatement.
        </Confirmation>
        <SubmitButton enabled={allConfirmed} />
      </form>
    </section>
  );
}
