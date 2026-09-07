import type { Sql } from "postgres";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  BatteryPublicationSourceReader,
} from "../battery-publication";
import type { EscPublicationSourceReader } from "../esc-publication";
import type { FlightControllerPublicationSourceReader } from "../flight-controller-publication";
import type {
  FramePublicationSourceReader,
} from "../frame-publication";
import type {
  MotorPublicationSourceReader,
} from "../motor-publication";
import type {
  ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import type {
  ProviderPublicationReadinessRepository,
} from "../provider-publication-readiness";
import type {
  ProviderProductComponentPublicationEvaluationDependencies,
  ProviderProductComponentPublicationEvaluationService,
} from "./provider-product-component-publication-evaluation-types";
import type {
  ProviderProductComponentPublicationEvaluatorDependencies,
} from "./provider-product-component-publication-evaluators";

const moduleMocks = vi.hoisted(() => ({
  createBatteryReadModel: vi.fn(),
  loadBatterySource: vi.fn(),
  narrowBatteryExtraction: vi.fn(),
  toBatteryDraftProviderProduct: vi.fn(),
  evaluateBatteryQuality: vi.fn(),
  createFpvCameraReadModel: vi.fn(),
  loadFpvCameraSource: vi.fn(),
  narrowFpvCameraExtraction: vi.fn(),
  toFpvCameraDraftProviderProduct: vi.fn(),
  evaluateFpvCameraQuality: vi.fn(),
  createEscReadModel: vi.fn(),
  loadEscSource: vi.fn(),
  narrowEscExtraction: vi.fn(),
  toEscDraftProviderProduct: vi.fn(),
  evaluateEscQuality: vi.fn(),
  createFlightControllerReadModel: vi.fn(),
  loadFlightControllerSource: vi.fn(),
  narrowFlightControllerExtraction: vi.fn(),
  toFlightControllerDraftProviderProduct: vi.fn(),
  evaluateFlightControllerQuality: vi.fn(),
  createFrameReadModel: vi.fn(),
  loadFrameSource: vi.fn(),
  narrowFrameExtraction: vi.fn(),
  toFrameDraftProviderProduct: vi.fn(),
  evaluateFrameQuality: vi.fn(),
  createMotorReadModel: vi.fn(),
  loadMotorSource: vi.fn(),
  narrowMotorExtraction: vi.fn(),
  toMotorDraftProviderProduct: vi.fn(),
  evaluateMotorQuality: vi.fn(),
  prepareBatteryDraft: vi.fn(),
  prepareFpvCameraDraft: vi.fn(),
  prepareEscDraft: vi.fn(),
  prepareFlightControllerDraft: vi.fn(),
  prepareFrameDraft: vi.fn(),
  prepareMotorDraft: vi.fn(),
  createPropellerRepository: vi.fn(),
  loadPropellerDraftWithSource: vi.fn(),
  evaluatePropellerQuality: vi.fn(),
  createEvaluators: vi.fn<
    (
      dependencies:
        ProviderProductComponentPublicationEvaluatorDependencies,
    ) => ProviderProductComponentPublicationEvaluationDependencies["evaluators"]
  >(),
  createService: vi.fn<
    (
      dependencies:
        ProviderProductComponentPublicationEvaluationDependencies,
    ) => ProviderProductComponentPublicationEvaluationService
  >(),
}));

vi.mock("../battery-publication/battery-publication-source", () => ({
  createPostgresBatteryPublicationSourceReadModel:
    moduleMocks.createBatteryReadModel,
  loadBatteryPublicationSource: moduleMocks.loadBatterySource,
  narrowBatteryPublicationExtraction:
    moduleMocks.narrowBatteryExtraction,
  toBatteryPublicationDraftProviderProduct:
    moduleMocks.toBatteryDraftProviderProduct,
}));

vi.mock("../battery-publication-quality", () => ({
  evaluateBatteryPublicationQuality:
    moduleMocks.evaluateBatteryQuality,
}));

vi.mock("../fpv-camera-publication/fpv-camera-publication-source", () => ({
  createPostgresFpvCameraPublicationSourceReadModel:
    moduleMocks.createFpvCameraReadModel,
  loadFpvCameraPublicationSource: moduleMocks.loadFpvCameraSource,
  narrowFpvCameraPublicationExtraction:
    moduleMocks.narrowFpvCameraExtraction,
  toFpvCameraPublicationDraftProviderProduct:
    moduleMocks.toFpvCameraDraftProviderProduct,
}));

vi.mock("../fpv-camera-publication-quality", () => ({
  evaluateFpvCameraPublicationQuality:
    moduleMocks.evaluateFpvCameraQuality,
}));

vi.mock("../esc-publication", () => ({
  createPostgresEscPublicationSourceReadModel: moduleMocks.createEscReadModel,
  loadEscPublicationSource: moduleMocks.loadEscSource,
  narrowEscPublicationExtraction: moduleMocks.narrowEscExtraction,
  toEscPublicationDraftProviderProduct: moduleMocks.toEscDraftProviderProduct,
}));

vi.mock("../esc-publication-quality", () => ({
  evaluateEscPublicationQuality: moduleMocks.evaluateEscQuality,
}));

vi.mock("../flight-controller-publication", () => ({
  createPostgresFlightControllerPublicationSourceReadModel:
    moduleMocks.createFlightControllerReadModel,
  loadFlightControllerPublicationSource:
    moduleMocks.loadFlightControllerSource,
  narrowFlightControllerPublicationExtraction:
    moduleMocks.narrowFlightControllerExtraction,
  toFlightControllerPublicationDraftProviderProduct:
    moduleMocks.toFlightControllerDraftProviderProduct,
}));

vi.mock("../flight-controller-publication-quality", () => ({
  evaluateFlightControllerPublicationQuality:
    moduleMocks.evaluateFlightControllerQuality,
}));

vi.mock("../frame-publication", () => ({
  createPostgresFramePublicationSourceReadModel:
    moduleMocks.createFrameReadModel,
  loadFramePublicationSource: moduleMocks.loadFrameSource,
  narrowFramePublicationExtraction:
    moduleMocks.narrowFrameExtraction,
  toFramePublicationDraftProviderProduct:
    moduleMocks.toFrameDraftProviderProduct,
}));

vi.mock("../frame-publication-quality", () => ({
  evaluateFramePublicationQuality: moduleMocks.evaluateFrameQuality,
}));

vi.mock("../motor-publication", () => ({
  createPostgresMotorPublicationSourceReadModel:
    moduleMocks.createMotorReadModel,
  loadMotorPublicationSource: moduleMocks.loadMotorSource,
  narrowMotorPublicationExtraction:
    moduleMocks.narrowMotorExtraction,
  toMotorPublicationDraftProviderProduct:
    moduleMocks.toMotorDraftProviderProduct,
}));

vi.mock(
  "../motor-publication-quality/evaluate-motor-publication-quality",
  () => ({
    evaluateMotorPublicationQuality:
      moduleMocks.evaluateMotorQuality,
  }),
);

vi.mock("../provider-publication-readiness", () => ({
  loadPropellerPublicationReadinessDraftWithSource:
    moduleMocks.loadPropellerDraftWithSource,
  prepareBatteryPublicationDraft: moduleMocks.prepareBatteryDraft,
  prepareFpvCameraPublicationDraft: moduleMocks.prepareFpvCameraDraft,
  prepareEscPublicationDraft: moduleMocks.prepareEscDraft,
  prepareFlightControllerPublicationDraft:
    moduleMocks.prepareFlightControllerDraft,
  prepareFramePublicationDraft: moduleMocks.prepareFrameDraft,
}));

vi.mock(
  "../provider-publication-readiness/motor-publication-draft",
  () => ({
    prepareMotorPublicationDraft: moduleMocks.prepareMotorDraft,
  }),
);

vi.mock(
  "../provider-publication-readiness/postgres-provider-publication-readiness-repository",
  () => ({
    createPostgresProviderPublicationReadinessRepository:
      moduleMocks.createPropellerRepository,
  }),
);

vi.mock("../propeller-publication-quality", () => ({
  evaluatePropellerPublicationQuality:
    moduleMocks.evaluatePropellerQuality,
}));

vi.mock(
  "./provider-product-component-publication-evaluators",
  () => ({
    createProviderProductComponentPublicationEvaluators:
      moduleMocks.createEvaluators,
  }),
);

vi.mock(
  "./provider-product-component-publication-evaluation",
  () => ({
    createProviderProductComponentPublicationEvaluationService:
      moduleMocks.createService,
  }),
);

import {
  createPostgresProviderProductComponentPublicationEvaluationService,
} from "./postgres-provider-product-component-publication-evaluation";

function createOpaqueSql() {
  const begin = vi.fn();
  const end = vi.fn();
  const query = vi.fn();

  return {
    begin,
    end,
    sql: Object.assign(query, { begin, end }) as unknown as Sql,
  };
}

const config: ProductIngestionDatabaseConfig = {
  databaseUrl: "postgres://not-used.example/byfpv",
};
const batteryReadModel: BatteryPublicationSourceReader = Object.freeze({
  getBatteryPublicationSource: vi.fn(async () => null),
});
const escReadModel: EscPublicationSourceReader = Object.freeze({
  getEscPublicationSource: vi.fn(async () => null),
});
const flightControllerReadModel: FlightControllerPublicationSourceReader =
  Object.freeze({
    getFlightControllerPublicationSource: vi.fn(async () => null),
  });
const frameReadModel: FramePublicationSourceReader = Object.freeze({
  getFramePublicationSource: vi.fn(async () => null),
});
const motorReadModel: MotorPublicationSourceReader = Object.freeze({
  getMotorPublicationSource: vi.fn(async () => null),
});
const propellerRepository: ProviderPublicationReadinessRepository =
  Object.freeze({
    getPropellerReadinessSource: vi.fn(async () => null),
  });
const evaluators:
  ProviderProductComponentPublicationEvaluationDependencies["evaluators"] =
  Object.freeze({
    battery: vi.fn(async () => {
      throw new Error("battery evaluator sentinel");
    }),
    "fpv-camera": vi.fn(async () => {
      throw new Error("fpv camera evaluator sentinel");
    }),
    "video-transmitter": vi.fn(async () => {
      throw new Error("video transmitter evaluator sentinel");
    }),
    "video-antenna": vi.fn(async () => {
      throw new Error("video antenna evaluator sentinel");
    }),
    "digital-vtx-system": vi.fn(async () => {
      throw new Error("digital vtx system evaluator sentinel");
    }),
    "radio-receiver": vi.fn(async () => {
      throw new Error("radio receiver evaluator sentinel");
    }),
    "gps-module": vi.fn(async () => {
      throw new Error("gps module evaluator sentinel");
    }),
    buzzer: vi.fn(async () => {
      throw new Error("buzzer evaluator sentinel");
    }),
    esc: vi.fn(async () => {
      throw new Error("esc evaluator sentinel");
    }),
    "flight-controller": vi.fn(async () => {
      throw new Error("flight controller evaluator sentinel");
    }),
    frame: vi.fn(async () => {
      throw new Error("frame evaluator sentinel");
    }),
    motor: vi.fn(async () => {
      throw new Error("motor evaluator sentinel");
    }),
    propeller: vi.fn(async () => {
      throw new Error("propeller evaluator sentinel");
    }),
  });
const service: ProviderProductComponentPublicationEvaluationService =
  Object.freeze({
    async evaluate() {
      throw new Error("service sentinel");
    },
  });

function capturedEvaluatorDependencies() {
  const call = moduleMocks.createEvaluators.mock.calls[0];

  if (!call) {
    throw new Error("evaluator dependencies were not captured");
  }

  return call[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  moduleMocks.createBatteryReadModel.mockReturnValue(batteryReadModel);
  moduleMocks.createEscReadModel.mockReturnValue(escReadModel);
  moduleMocks.createFlightControllerReadModel.mockReturnValue(
    flightControllerReadModel,
  );
  moduleMocks.createFrameReadModel.mockReturnValue(frameReadModel);
  moduleMocks.createMotorReadModel.mockReturnValue(motorReadModel);
  moduleMocks.createPropellerRepository.mockReturnValue(
    propellerRepository,
  );
  moduleMocks.createEvaluators.mockReturnValue(evaluators);
  moduleMocks.createService.mockReturnValue(service);
});

describe("PostgreSQL publication evaluation wiring", () => {
  it("passes the shared Sql by identity to every direct read model", () => {
    const { sql } = createOpaqueSql();

    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    expect(moduleMocks.createBatteryReadModel).toHaveBeenCalledWith({
      sql,
    });
    expect(moduleMocks.createEscReadModel).toHaveBeenCalledWith({ sql });
    expect(moduleMocks.createFlightControllerReadModel).toHaveBeenCalledWith({
      sql,
    });
    expect(moduleMocks.createFrameReadModel).toHaveBeenCalledWith({
      sql,
    });
    expect(moduleMocks.createMotorReadModel).toHaveBeenCalledWith({
      sql,
    });
  });

  it("passes Sql and config by identity to the propeller repository", () => {
    const { sql } = createOpaqueSql();

    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    expect(moduleMocks.createPropellerRepository).toHaveBeenCalledWith({
      config,
      sql,
    });
  });

  it("constructs each read dependency exactly once", () => {
    const { sql } = createOpaqueSql();

    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    expect(moduleMocks.createFrameReadModel).toHaveBeenCalledTimes(1);
    expect(moduleMocks.createBatteryReadModel).toHaveBeenCalledTimes(1);
    expect(moduleMocks.createEscReadModel).toHaveBeenCalledTimes(1);
    expect(moduleMocks.createFlightControllerReadModel).toHaveBeenCalledTimes(1);
    expect(moduleMocks.createMotorReadModel).toHaveBeenCalledTimes(1);
    expect(moduleMocks.createPropellerRepository).toHaveBeenCalledTimes(
      1,
    );
  });

  it("performs no read while constructing the service", () => {
    const { sql } = createOpaqueSql();

    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    expect(moduleMocks.loadBatterySource).not.toHaveBeenCalled();
    expect(moduleMocks.loadEscSource).not.toHaveBeenCalled();
    expect(moduleMocks.loadFlightControllerSource).not.toHaveBeenCalled();
    expect(moduleMocks.loadFrameSource).not.toHaveBeenCalled();
    expect(moduleMocks.loadMotorSource).not.toHaveBeenCalled();
    expect(
      batteryReadModel.getBatteryPublicationSource,
    ).not.toHaveBeenCalled();
    expect(
      moduleMocks.loadPropellerDraftWithSource,
    ).not.toHaveBeenCalled();
    expect(
      frameReadModel.getFramePublicationSource,
    ).not.toHaveBeenCalled();
    expect(
      motorReadModel.getMotorPublicationSource,
    ).not.toHaveBeenCalled();
    expect(
      propellerRepository.getPropellerReadinessSource,
    ).not.toHaveBeenCalled();
  });

  it("wires battery through its existing direct read path", async () => {
    const { sql } = createOpaqueSql();
    const source = { battery: "source" };
    moduleMocks.loadBatterySource.mockResolvedValue(source);
    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    const dependencies = capturedEvaluatorDependencies();
    const result = await dependencies.battery.loadSource({
      providerProductId: "provider-battery",
    });

    expect(moduleMocks.loadBatterySource).toHaveBeenCalledWith({
      reader: batteryReadModel,
      providerProductId: "provider-battery",
    });
    expect(result).toBe(source);
    expect(dependencies.battery.narrowExtraction).toBe(
      moduleMocks.narrowBatteryExtraction,
    );
    expect(dependencies.battery.toDraftProviderProduct).toBe(
      moduleMocks.toBatteryDraftProviderProduct,
    );
    expect(dependencies.battery.prepareDraft).toBe(
      moduleMocks.prepareBatteryDraft,
    );
    expect(dependencies.battery.evaluateQuality).toBe(
      moduleMocks.evaluateBatteryQuality,
    );
  });

  it("wires esc through its shared read path without opening a transaction", async () => {
    const { begin, end, sql } = createOpaqueSql();
    const source = { esc: "source" };
    moduleMocks.loadEscSource.mockResolvedValue(source);
    createPostgresProviderProductComponentPublicationEvaluationService({ config, sql });

    const dependencies = capturedEvaluatorDependencies();
    await expect(
      dependencies.esc.loadSource({ providerProductId: "provider-esc" }),
    ).resolves.toBe(source);
    expect(moduleMocks.loadEscSource).toHaveBeenCalledWith({
      reader: escReadModel,
      providerProductId: "provider-esc",
    });
    expect(dependencies.esc.narrowExtraction).toBe(moduleMocks.narrowEscExtraction);
    expect(dependencies.esc.toDraftProviderProduct).toBe(
      moduleMocks.toEscDraftProviderProduct,
    );
    expect(dependencies.esc.prepareDraft).toBe(moduleMocks.prepareEscDraft);
    expect(dependencies.esc.evaluateQuality).toBe(moduleMocks.evaluateEscQuality);
    expect(begin).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });

  it("wires flight-controller through its read-only shared path", async () => {
    const { begin, end, sql } = createOpaqueSql();
    const source = { flightController: "source" };
    moduleMocks.loadFlightControllerSource.mockResolvedValue(source);
    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    const dependency = capturedEvaluatorDependencies()["flight-controller"];
    await expect(
      dependency.loadSource({ providerProductId: "provider-fc" }),
    ).resolves.toBe(source);
    expect(moduleMocks.loadFlightControllerSource).toHaveBeenCalledWith({
      reader: flightControllerReadModel,
      providerProductId: "provider-fc",
    });
    expect(dependency.narrowExtraction).toBe(
      moduleMocks.narrowFlightControllerExtraction,
    );
    expect(dependency.toDraftProviderProduct).toBe(
      moduleMocks.toFlightControllerDraftProviderProduct,
    );
    expect(dependency.prepareDraft).toBe(
      moduleMocks.prepareFlightControllerDraft,
    );
    expect(dependency.evaluateQuality).toBe(
      moduleMocks.evaluateFlightControllerQuality,
    );
    expect(begin).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });

  it("wires frame through the direct read model and shared loader", async () => {
    const { sql } = createOpaqueSql();
    const source = { frame: "source" };
    moduleMocks.loadFrameSource.mockResolvedValue(source);
    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    const dependencies = capturedEvaluatorDependencies();
    const result = await dependencies.frame.loadSource({
      providerProductId: "provider-frame",
    });

    expect(moduleMocks.loadFrameSource).toHaveBeenCalledWith({
      reader: frameReadModel,
      providerProductId: "provider-frame",
    });
    expect(result).toBe(source);
    expect(dependencies.frame.narrowExtraction).toBe(
      moduleMocks.narrowFrameExtraction,
    );
    expect(dependencies.frame.toDraftProviderProduct).toBe(
      moduleMocks.toFrameDraftProviderProduct,
    );
  });

  it("wires motor through the direct read model and shared loader", async () => {
    const { sql } = createOpaqueSql();
    const source = { motor: "source" };
    moduleMocks.loadMotorSource.mockResolvedValue(source);
    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    const dependencies = capturedEvaluatorDependencies();
    const result = await dependencies.motor.loadSource({
      providerProductId: "provider-motor",
    });

    expect(moduleMocks.loadMotorSource).toHaveBeenCalledWith({
      reader: motorReadModel,
      providerProductId: "provider-motor",
    });
    expect(result).toBe(source);
    expect(dependencies.motor.narrowExtraction).toBe(
      moduleMocks.narrowMotorExtraction,
    );
    expect(dependencies.motor.toDraftProviderProduct).toBe(
      moduleMocks.toMotorDraftProviderProduct,
    );
  });

  it("wires propeller through the historical repository and loader", async () => {
    const { sql } = createOpaqueSql();
    const overrides = { brand: "HQProp" };
    const loaded = { propeller: "draft-with-source" };
    moduleMocks.loadPropellerDraftWithSource.mockResolvedValue(loaded);
    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql,
    });

    const dependencies = capturedEvaluatorDependencies();
    const result = await dependencies.propeller.loadDraftWithSource({
      providerProductId: "provider-propeller",
      overrides,
    });

    expect(
      moduleMocks.loadPropellerDraftWithSource,
    ).toHaveBeenCalledWith({
      repository: propellerRepository,
      providerProductId: "provider-propeller",
      overrides,
    });
    expect(result).toBe(loaded);
    expect(dependencies.propeller.evaluateQuality).toBe(
      moduleMocks.evaluatePropellerQuality,
    );
  });

  it("returns the generic service without a connection, transaction, or Sql close", () => {
    const { begin, end, sql } = createOpaqueSql();

    const result =
      createPostgresProviderProductComponentPublicationEvaluationService(
        {
          config,
          sql,
        },
      );

    expect(moduleMocks.createEvaluators).toHaveBeenCalledTimes(1);
    expect(moduleMocks.createService).toHaveBeenCalledWith({
      evaluators,
    });
    expect(result).toBe(service);
    expect(begin).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });
});
