import { createBuilderComponentDetailPath } from "../../app/[locale]/builder/builder-component-detail";
import type {
  ProviderProductComponentPublicationActionState,
  ProviderProductComponentPublishedActionState,
} from "../../server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationPresentation,
  ProviderProductComponentPublicationPublishedPresentation,
} from "./provider-product-component-publication-presentation-types";

const PREVIEW_TITLE = "Formulaire validé";
const PREVIEW_MESSAGE =
  "Les valeurs du formulaire sont valides. Le composant n'a pas encore été publié.";
const PUBLISHED_TITLE = "Publication enregistrée";
const PUBLISHED_MESSAGE =
  "Le composant a été publié dans le catalogue public.";
const ERROR_TITLE = "Publication impossible";

function presentPublishedState(
  state: ProviderProductComponentPublishedActionState,
): ProviderProductComponentPublicationPublishedPresentation {
  switch (state.category) {
    case "battery":
      return {
        kind: "published",
        category: "battery",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "battery",
          state.result.slug,
        ),
        result: state.result,
      };
    case "fpv-camera":
      return {
        kind: "published",
        category: "fpv-camera",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "fpv-camera",
          state.result.slug,
        ),
        result: state.result,
      };
    case "video-transmitter":
      return {
        kind: "published",
        category: "video-transmitter",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "video-transmitter",
          state.result.slug,
        ),
        result: state.result,
      };
    case "video-antenna":
      return {
        kind: "published",
        category: "video-antenna",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "video-antenna",
          state.result.slug,
        ),
        result: state.result,
      };
    case "digital-vtx-system":
      return {
        kind: "published",
        category: "digital-vtx-system",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "digital-vtx-system",
          state.result.slug,
        ),
        result: state.result,
      };
    case "radio-receiver":
      return {
        kind: "published",
        category: "radio-receiver",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "radio-receiver",
          state.result.slug,
        ),
        result: state.result,
      };
    case "gps-module":
      return {
        kind: "published",
        category: "gps-module",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "gps-module",
          state.result.slug,
        ),
        result: state.result,
      };
    case "buzzer":
      return {
        kind: "published",
        category: "buzzer",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "buzzer",
          state.result.slug,
        ),
        result: state.result,
      };
    case "esc":
      return {
        kind: "published",
        category: "esc",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath("esc", state.result.slug),
        result: state.result,
      };
    case "flight-controller":
      return {
        kind: "published",
        category: "flight-controller",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "flight-controller",
          state.result.slug,
        ),
        result: state.result,
      };
    case "frame":
      return {
        kind: "published",
        category: "frame",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "frame",
          state.result.slug,
        ),
        result: state.result,
      };
    case "motor":
      return {
        kind: "published",
        category: "motor",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "motor",
          state.result.slug,
        ),
        result: state.result,
      };
    case "propeller":
      return {
        kind: "published",
        category: "propeller",
        title: PUBLISHED_TITLE,
        message: PUBLISHED_MESSAGE,
        publicHref: createBuilderComponentDetailPath(
          "propeller",
          state.result.publicComponentSlug,
        ),
        result: state.result,
      };
    default:
      return assertNever(state);
  }
}

export function presentProviderProductComponentPublicationActionState(
  state: ProviderProductComponentPublicationActionState,
): ProviderProductComponentPublicationPresentation {
  switch (state.kind) {
    case "idle":
      return { kind: "hidden" };
    case "validated-preview":
      switch (state.category) {
        case "battery":
          return {
            kind: "preview",
            category: "battery",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "fpv-camera":
          return {
            kind: "preview",
            category: "fpv-camera",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "video-transmitter":
          return {
            kind: "preview",
            category: "video-transmitter",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "video-antenna":
          return {
            kind: "preview",
            category: "video-antenna",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "digital-vtx-system":
          return {
            kind: "preview",
            category: "digital-vtx-system",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "radio-receiver":
          return {
            kind: "preview",
            category: "radio-receiver",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "gps-module":
          return {
            kind: "preview",
            category: "gps-module",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "buzzer":
          return {
            kind: "preview",
            category: "buzzer",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "esc":
          return {
            kind: "preview",
            category: "esc",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "flight-controller":
          return {
            kind: "preview",
            category: "flight-controller",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "frame":
          return {
            kind: "preview",
            category: "frame",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "motor":
          return {
            kind: "preview",
            category: "motor",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        case "propeller":
          return {
            kind: "preview",
            category: "propeller",
            title: PREVIEW_TITLE,
            message: PREVIEW_MESSAGE,
            parsedForm: state.parsedForm,
          };
        default:
          return assertNever(state);
      }
    case "published":
      return presentPublishedState(state);
    case "error":
      return {
        kind: "error",
        category: state.category,
        title: ERROR_TITLE,
        message: state.message,
        code: state.code,
        issues: state.issues,
      };
    default:
      return assertNever(state);
  }
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported component publication presentation state.");
}
