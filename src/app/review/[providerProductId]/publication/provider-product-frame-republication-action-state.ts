export type ProviderProductFrameRepublicationActionState =
  | Readonly<{ status: "idle" }>
  | Readonly<{ status: "error"; message: string }>
  | Readonly<{
      status: "published";
      message: string;
      canonicalPath: string;
    }>;

export const PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE = {
  status: "idle",
} as const satisfies ProviderProductFrameRepublicationActionState;
