import { describe, expect, it } from "vitest";
import { parseSpecQuote, type SpecQuoteField } from "./spec-quote-parsers";

// Quotes below are verbatim fragments of real manufacturer / retailer pages
// collected by the densification prototype (2026-10-04).
type Case = [SpecQuoteField, string, unknown];
const AMBIGUOUS = Symbol("ambiguous");
const NONE = Symbol("none");

function check([field, quote, expected]: Case) {
  const result = parseSpecQuote(field, quote);
  if (expected === AMBIGUOUS) {
    expect(result.kind).toBe("ambiguous");
  } else if (expected === NONE) {
    expect(result).toEqual({ kind: "none" });
  } else {
    expect(result).toEqual({ kind: "value", value: expected });
  }
}

describe("parseSpecQuote: values stated once", () => {
  it.each<Case>([
    ["frequencyMhz", "Antenna II 5.8G", 5800],
    ["frequencyMhz", "TBS Unify Pro32 Nano 5G8 V1.1", 5800],
    ["frequencyMhz", "Communication Frequency 5.725-5.850GHz", 5800],
    ["frequencyMhz", "Max Frequency Band: 5945MHz", 5800],
    ["frequencyMhz", "Frequency range(MHz):5500-6000", 5800],
    ["frequencyMhz", "Band Width: 5.5G~6GHz", 5800],
    ["frequencyMhz", "Built-in receiver: ELRS 2.4Ghz R2", 2400],
    ["frequencyRangeMhz", "Antenna II 5.8G", { minMhz: 5800, maxMhz: 5800 }],
    ["frequencyRangeMhz", "Weight: 2.6g, Frequency: 5.8GHz", { minMhz: 5800, maxMhz: 5800 }],
    ["frequencyRangeMhz", "1.3G video antenna", { minMhz: 1300, maxMhz: 1300 }],
    ["frequencyRangeMhz", "TBS Unify Pro32 Nano 5G8 V1.1", { minMhz: 5800, maxMhz: 5800 }],
    ["frequencyRangeMhz", "Communication Frequency 5.725-5.850GHz", { minMhz: 5725, maxMhz: 5850 }],
    ["frequencyRangeMhz", "Frequency range(MHz):5500-6000", { minMhz: 5500, maxMhz: 6000 }],
    ["frequencyRangeMhz", "Band Width: 5.5G~6GHz", { minMhz: 5500, maxMhz: 6000 }],
    ["frequencyRangeMhz", "Bandwidth：4.9GHz~5.3GHz", { minMhz: 4900, maxMhz: 5300 }],
    ["frequencyRangeMhz", "Frequency : 4900 MHz ~5900 MHz", { minMhz: 4900, maxMhz: 5900 }],
    ["frequencyRangeMhz", "5.8G antenna, Frequency: 5650-5950MHz", { minMhz: 5650, maxMhz: 5950 }],
    // A band width next to the range it spans (BETAFPV Pagoda 2 page, real
    // lot of 2026-10-06), in the writings met: dash long or short, spaces,
    // MHz or GHz, with or without parentheses, width first or last.
    // French separator "à" (studiosport.fr, lot antennes MMCX).
    ["frequencyRangeMhz", "Bande Passante 5.5 à 6.1 GHz", { minMhz: 5500, maxMhz: 6100 }],
    ["frequencyRangeMhz", "Bande passante : de 5,5 à 6,1 GHz", { minMhz: 5500, maxMhz: 6100 }],
    ["frequencyRangeMhz", "Fréquence : 5650 à 5950 MHz", { minMhz: 5650, maxMhz: 5950 }],
    ["frequencyRangeMhz", "Bandwidth: 500 MHz (5.55 – 6.05 GHz)", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 500 MHz (5.55 - 6.05 GHz)", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 500MHz(5.55-6.05GHz)", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 500 MHz 5.55–6.05 GHz", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 500 MHz (5550 – 6050 MHz)", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 0.5 GHz (5.55 – 6.05 GHz)", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 5.55 – 6.05 GHz (500 MHz)", { minMhz: 5550, maxMhz: 6050 }],
    ["frequencyRangeMhz", "Bandwidth: 5.5-6.0GHz, 500MHz", { minMhz: 5500, maxMhz: 6000 }],
    ["connector", "IPEX RHCP （Soft）", "u.fl"],
    ["connector", "Antenna 1(IPEX)", "u.fl"],
    ["connector", "IPEX-1(UFL) Tube", "u.fl"],
    ["connector", "RF Connector : Secured U.FL", "u.fl"],
    ["connector", "Antenna Connector: MMCX", "mmcx"],
    ["connector", "MMCX-JW / RHCP(PC)", "mmcx"],
    ["connector", "Input connector type:RPSMA", "rp-sma"],
    ["connector", "Connector: SMA", "sma"],
    ["polarization", "Polarization: RHCP", "rhcp"],
    ["polarization", "LHCP White (Inner needle)", "lhcp"],
    ["kv", "KV: 1750", 1750],
    ["kv", "1960KV", 1960],
    ["kv", "T-Motor Velox V3 2207 1750KV Motor", 1750],
    ["statorDiameterMm", "Stator: 2207", 22],
    ["statorHeightMm", "Stator: 2207", 7],
    ["statorDiameterMm", "XING2 2207 4S 6S FPV Motor", 22],
    ["statorDiameterMm", "Model: AE2207 V2 Motor", 22],
    ["statorHeightMm", "SPECTER 2306.5-1900KV", 6.5],
    ["statorDiameterMm", "T-Motor Velox V3 2207 1750KV Motor", 22],
    ["shaftDiameterMm", "Shaft Diameter: 5mm", 5],
    ["shaftDiameterMm", "5mm titanium alloy shaft", 5],
    ["videoSystem", "Video System: Analog", "analog"],
    ["videoSystem", "Walksnail Avatar HD Mini VTX V3", "walksnail"],
    ["outputPowerMw", "Output Power : 25 / 100 / 400 / 500+ mW", 500],
    ["outputPowerMw", "Power: PIT/25/100/200/ MAX 350 mW", 350],
    ["outputPowerMw", "RF power : 25 mw /200 mw", 200],
    ["outputPowerMw", "Up to 500mw+ of output power", 500],
    ["outputPowerMw", "Power: PIT25/400/800/1600mW", 1600],
    ["outputPowerMw", "5.8G 2.5W High Power", 2500],
    ["supportedPropSizeIn", "Compatible propellers 5-5.1 inch", 5.1],
    ["supportedPropSizeIn", "Recommended Prop：6-inch", 6],
    ["supportedPropSizeIn", "SpeedyBee Master 5 V2 5\" FPV Freestyle Frame", 5],
    ["wheelbaseMm", "Wheelbase: 226mm", 226],
    ["wheelbaseMm", "226 Wheelbase", 226],
    ["wheelbaseMm", "225mm wheelbase", 225],
    ["motorMountPatternsMm", "Mounting holes for motors 16*16mm", ["16x16"]],
    ["motorMountPatternsMm", "Motor Mounting Pattern: 12mm * 12mm / 16mm * 16mm", ["12x12", "16x16"]],
    ["motorMountPatternsMm", "Motor Mounting: 16x16mm /Φ3mm", ["16x16"]],
    ["stackMountPatternsMm", "FC mounting hole 30.5×30.5(M3) & 20×20mm (M3)", ["30.5x30.5", "20x20"]],
    ["stackMountPatternsMm", "FC Mounting Pattern: 20mm * 20mm", ["20x20"]],
    ["stackMountPatternsMm", "Stack mounting: 30.5mm (M3)", ["30.5x30.5"]],
    ["stackMountPatternsMm", "Flight Stack Mounting: 20*20/Φ3mm", ["20x20"]],
    ["cameraWidthsMm", "Camera Mounting Pattern: 19mm", [19]],
    ["cameraWidthsMm", "Camera width: 19mm / 20mm", [19, 20]],
    ["frameWeightGrams", "Weight: 172.4g ± 10g", 172.4],
    ["frameWeightGrams", "Weight: 256g±10g", 256],
    ["frameWeightGrams", "Weight About 140g (non-3D printed parts included)", 140],
    ["frameFormat", "Frame Master 5 V2 with great Deadcat geometry", "deadcat"],
    ["frameFormat", "Featuring a Squashed X structure", "squashed-x"],
    ["mcu", "MCU: STM32F722", "F722"],
    ["mcu", "MCU: 168MHz STM32F405RGT6", "F405"],
    ["mcu", "MAMBA MK4 F405MINI Flight Control", "F405"],
    ["mcu", "MCU - STM32H743 32-bit processor running at 480 MHz", "H743"],
    ["gyro", "IMU: ICM42688-P (SPI)", "ICM42688P"],
    ["gyro", "ICM-42688-P (V1.5)", "ICM42688P"],
    ["gyro", "Gyroscope: ICM42688P", "ICM42688P"],
    ["gyro", "MPU6000", "MPU6000"],
    ["mountingPatternMm", "Mounting holes: 20×20mm, M3", { widthMm: 20, heightMm: 20 }],
    ["mountingPatternMm", "Mounting: 30.5 x 30.5mm, Φ4mm with Grommets Φ3mm", { widthMm: 30.5, heightMm: 30.5 }],
    ["mountingPatternMm", "Flight Control 20mm/M2", { widthMm: 20, heightMm: 20 }],
    ["inputCellMin", "Battery input voltage: 3S - 8S", 3],
    ["inputCellMax", "Battery input voltage: 3S - 8S", 8],
    ["inputCellMin", "Input: 9~36V (3~8S LiPo)", 3],
    ["inputCellMax", "Input: 9~36V (3~8S LiPo)", 8],
    ["inputCellMax", "Operating voltage: 8.4V-25.2V (2-6S lipo)", 6],
    ["inputCellMin", "4~6S", 4],
    ["continuousCurrentA", "Continuous Current: 65A x4", 65],
    ["continuousCurrentA", "Continuous Current: 55A * 4", 55],
    ["burstCurrentA", "Burst Current: 75A x4", 75],
    ["burstCurrentA", "Burst Current: 70(10 seconds)", 70],
    ["architecture", "SpeedyBee BLS 55A 30x30 4-in-1 ESC", "4in1"],
    // Out-of-sample defects found on the 69-source set (2026-10-04)
    ["outputPowerMw", "Output power：PIT/25/400/800/1.6W", 1600],
    ["stackMountPatternsMm", "Flight Controller Mounting Holes:30.5mm*30.5mm*M3/20mm*20mm*M3", ["30.5x30.5", "20x20"]],
    ["motorMountPatternsMm", "Motor Mounting:12mm（M2）/16mm(M3)", ["12x12", "16x16"]],
    ["motorMountPatternsMm", "Motor Mounting: 9/12mm（M2）", ["9x9", "12x12"]],
    ["cameraWidthsMm", "Camera Spacing: 19/20mm", [19, 20]],
    ["cameraWidthsMm", "Camera Mounting Holes: 19-20mm", [19, 20]],
    ["mountingPatternMm", "Mounting Holes: Standard 30. 5 x 30.5", { widthMm: 30.5, heightMm: 30.5 }],
    ["shaftDiameterMm", "Shaft diameter: 2mm", 2],
    ["supportedPropSizeIn", "ACE 5“ Racing Frame", 5],
  ])("%s ← %s", (...testCase) => check(testCase));
});

describe("parseSpecQuote: never resolves a quote that states several values", () => {
  it.each<Case>([
    ["connector", "Input connector type:RPSMA/SMA/UFL/MMCX/MMCX-L", AMBIGUOUS],
    ["connector", "1x MMCX to SMA Pigtail", AMBIGUOUS],
    ["polarization", "Polarization:RHCP/LHCP", AMBIGUOUS],
    ["frequencyRangeMhz", "1.3G / 2.4G / 5.8G", AMBIGUOUS],
    ["frequencyRangeMhz", "4.9G antenna, Bandwidth: 5.5G~6GHz", AMBIGUOUS],
    // A width that does not match the range is a second, conflicting value.
    ["frequencyRangeMhz", "Bandwidth: 400 MHz (5.55 – 6.05 GHz)", AMBIGUOUS],
    ["frequencyRangeMhz", "Bandwidth: 5.55 – 6.05 GHz (600 MHz)", AMBIGUOUS],
    ["kv", "KV: 1855KV / 2755KV", AMBIGUOUS],
    ["kv", "KV: 1860kV/1960KV", AMBIGUOUS],
    ["gyro", "IMU - MPU6000 (V1.3), ICM-42688-P (V1.5)", AMBIGUOUS],
    ["wheelbaseMm", "Wheelbase: 223mm / 226mm", AMBIGUOUS],
    ["wheelbaseMm", "Frame wheelbase: 236mm (DeadCat-default) / 239mm (True X-switchable)", AMBIGUOUS],
    ["frameWeightGrams", "Weight: 410g±10g – 479g±10g", AMBIGUOUS],
    ["frameFormat", "236mm (DeadCat-default) / 239mm (True X-switchable)", AMBIGUOUS],
    ["outputPowerMw", "Power: PIT/25/400/800/MAX mW", AMBIGUOUS],
    ["cameraWidthsMm", "Camera Mounting: 14mm-20mm", AMBIGUOUS],
    ["statorDiameterMm", "2207 / 2306 motors", AMBIGUOUS],
  ])("%s ← %s", (...testCase) => check(testCase));
});

describe("parseSpecQuote: refuses what is not the field", () => {
  it.each<Case>([
    ["kv", "Stator: 2207", NONE],
    ["shaftDiameterMm", "In Diameter: 4mm", NONE],
    ["shaftDiameterMm", "Out Diameter: 5mm", NONE],
    ["shaftDiameterMm", "Shaft length: 3mm", NONE],
    ["shaftDiameterMm", "Shaft Protruding Length: 13.5mm", NONE],
    ["frameWeightGrams", "± 10g", NONE],
    ["frequencyMhz", "Weight: 140g", NONE],
    ["frequencyRangeMhz", "Weight: 140g", NONE],
    ["frequencyRangeMhz", "Center Frequency：5.1GHz", NONE],
    // Weights written with a bare "g" are never frequencies (XILO AXII page,
    // real lot): labelled, or a value outside the bands written "Xg".
    ["frequencyRangeMhz", "Weight: 2.6g", NONE],
    ["frequencyRangeMhz", "Weight: 1.6g~1.8g", NONE],
    ["frequencyRangeMhz", "Poids : 5.8g", NONE],
    ["frequencyRangeMhz", "3.7g /MMCX-TS", NONE],
    ["frequencyMhz", "Weight: 2.6g", NONE],
    // A width alone, or with a centre frequency, is never a band.
    ["frequencyRangeMhz", "Bandwidth: 500 MHz", NONE],
    ["frequencyRangeMhz", "Bandwidth: 500 MHz, Center Frequency: 5.8GHz", NONE],
    ["frequencyRangeMhz", "Max Frequency Band: 5945MHz", NONE],
    // "Hz" is never read as "GHz": the TrueRC typo stays a lone 6.1 GHz,
    // never the range 5500-6100.
    ["frequencyRangeMhz", "Bandwidth: 5.5Hz-6.1GHz", { minMhz: 6100, maxMhz: 6100 }],
    ["frequencyRangeMhz", "Bande Passante 5.5 Hz à 6.1 GHz", { minMhz: 6100, maxMhz: 6100 }],
    ["continuousCurrentA", "Continuous current now reaches 220A across all channels", NONE],
    ["continuousCurrentA", "BEC: 5V 2A", NONE],
    ["burstCurrentA", "Continuous Current: 65A x4", NONE],
    ["stackMountPatternsMm", "VTX Mounting: 25.5*25.5/Φ2mm", NONE],
    ["motorMountPatternsMm", "Standard 5-inch motor mount", NONE],
    ["frameFormat", "DC and wide X shapes", NONE],
    ["inputCellMin", "Rated Voltage(Lipo): 6S", NONE],
    ["statorDiameterMm", "1750KV", NONE],
    // An MCU outside the known list stays unresolved (H7A3).
    ["mcu", "STM32H7A3", AMBIGUOUS],
  ])("%s ← %s", (...testCase) => check(testCase));
});

// Tinywhoop segment (lot tinywhoop-1s-2026-11): quotes copied from the pages
// collected on 2026-11-04 — studiosport.fr (FR), fpv24.com (DE),
// happymodel.cn (EN).
describe("parseSpecQuote: tinywhoop frames and AIO boards", () => {
  it.each<Case>([
    // Frames
    ["ductDiameterMm", "Max propeller: 40mm", 40],
    ["ductDiameterMm", "Adaptés pour les hélices de 45mm", 45],
    ["ductDiameterMm", "Hélices conseillées Bipales ou tripales de 45 mm", 45],
    ["frameClass", "Radstand: 65 mm", "tinywhoop-65"],
    ["frameClass", "Wheelbase: 75mm", "tinywhoop-75"],
    ["frameClass", "Forme du châssis Tinywhoop de 75mm", "tinywhoop-75"],
    ["motorMountPatternsMm", "Motorbefestigung: 3 × M1.4 (Ø 6,6 mm Lochkreis)", ["3xm1.4@6.6"]],
    ["motorMountPatternsMm", "Motor mounting: 3-M1.4-6.6mm", ["3xm1.4@6.6"]],
    ["stackMountPatternsMm", "Flight Controller Montage: 25,5 × 25,5 mm", ["25.5x25.5"]],
    ["stackMountPatternsMm", "ainsi que les contrôleurs de vol tout-en-un en 25.5 x 25.5 mm", ["25.5x25.5"]],
    ["frameWeightGrams", "Gewicht: 2,65 g", 2.65],
    ["wheelbaseMm", "Radstand: 65 mm", 65],
    ["wheelbaseMm", "Distance moteur à moteur 80.8 mm", 80.8],
    // AIO boards
    ["mountingPatternMm", "Befestigungslochabstand: 26 mm x 26 mm", { widthMm: 26, heightMm: 26 }],
    ["mountingPatternMm", "Trous de montage 25.5 mm x 25.5 mm (format croix)", { widthMm: 25.5, heightMm: 25.5 }],
    // Happymodel CrazyG473 page: a typo of the manufacturer, read as
    // written — the reviewer must catch it (lot report).
    ["mountingPatternMm", "Mounting hole size: 5mm x 25.5mm", { widthMm: 5, heightMm: 25.5 }],
    ["inputCellMin", "Stromeingang: Nur 1S", 1],
    ["inputCellMax", "Stromeingang: Nur 1S", 1],
    ["inputCellMax", "Alimentation 1S uniquement (via connecteur BT2.0)", 1],
    ["inputCellMin", "Power input: 1S Only", 1],
    ["mcu", "MCU: STM32G473CEU6", "G473"],
    ["mcu", "Processeur STM32G473CEU6", "G473"],
    ["continuousCurrentA", "Stromstärke: 12 A Dauer, 18 A Spitze", 12],
    ["continuousCurrentA", "ESC Intégré, 12 A continu / 18 A crête", 12],
    ["continuousCurrentA", "ESC 12A continu, 18A en pic", 12],
    ["continuousCurrentA", "Current: 5A continuous, 6A peak", 5],
    ["burstCurrentA", "Stromstärke: 12 A Dauer, 18 A Spitze", 18],
    ["burstCurrentA", "ESC Intégré, 12 A continu / 18 A crête", 18],
    ["batteryConnector", "Akkuanschluss: BT2.0", "BT2.0"],
    ["batteryConnector", "Battery connector: A30", "A30"],
    ["batteryConnectorMounting", "et la version avec soudure (solder-required) à 3,76 g, fournie avec connecteurs JST 1,25 mm plaqués or et câble BT2.0", "pigtail"],
    ["receiverProtocol", "RX: Serielles ELRS 2,4 GHz (V3.4.3)", "ELRS"],
    ["receiverProtocol", "Récepteur ExpressLRS 2,4 GHz V3.4.3", "ELRS"],
    ["receiverFrequencyMhz", "RX: Serial ELRS 2.4GHz", 2400],
    ["vtxFrequencyMhz", "OPENVTX: 5.8GHz 48 channels, Max. 400mW", 5800],
    ["vtxOutputPowerMw", "OPENVTX: 5.8GHz 48 channels, Max. 400mW", 400],
    ["vtxOutputPowerMw", "Autres spécifications VTX 5,8 GHz 48 canaux 25 / 100 / 200 / 400 mW / PIT", 400],
    ["vtxAntenna", "Antenna port: IPEX1/U.FL", "u.fl"],
    // A line naming motors AND the FC: the pattern after the FC is the FC's.
    ["stackMountPatternsMm", "Ce châssis accepte la majorité des moteurs 0603, 0702 et 0802 , ainsi que les contrôleurs de vol tout-en-un en 25.5 x 25.5 mm", ["25.5x25.5"]],
    // Receiver and VTX bands on one line, each field its own band.
    ["receiverFrequencyMhz", "All-in-One-Integration: Vereint FC, ESC, OSD, seriellen ELRS-2,4-GHz-Empfänger und einen 5,8-GHz-400-mW-VTX in einer einzigen, kompakten Einheit.", 2400],
    ["vtxFrequencyMhz", "All-in-One-Integration: Vereint FC, ESC, OSD, seriellen ELRS-2,4-GHz-Empfänger und einen 5,8-GHz-400-mW-VTX in einer einzigen, kompakten Einheit.", 5800],
    ["gyro", "Gyroscope ICM42688P", "ICM42688P"],
  ])("%s ← %s", (...testCase) => check(testCase));

  it.each<Case>([
    // A model name is not a stated size; a motor-to-motor distance is not
    // a whoop class.
    ["frameClass", "New 75mm v4 frame for Moblite7 Mobula7/Mobula7HD 1S", NONE],
    ["frameClass", "Distance moteur à moteur 80.8 mm", NONE],
    // A propeller product in a "bought with" list is not the frame's duct.
    ["ductDiameterMm", "Gemfan 31mm 1219S-3 3-Blatt Propeller Werdna Green (4CW+4CCW)", NONE],
    ["inputCellMin", "Rated Voltage(Lipo): 6S", NONE],
    // Several board versions: not one gyro.
    ["gyro", "Gyroskop: ICM42688P / ICM42622 / BMI270 / LSM6DSK320X", AMBIGUOUS],
    // Power levels without a unit, an impedance, a receiver wire antenna.
    ["vtxOutputPowerMw", "Output power: PIT/10/25/100/400", NONE],
    ["vtxAntenna", "Antennenanschluss: 50 Ω", NONE],
    ["vtxAntenna", "RX antenna: Enameled copper wire 31mm length", NONE],
    // "pigtail" without the battery plug on the line.
    ["batteryConnectorMounting", "Weight: 3.8g without pigtail and vtx antenna", NONE],
    // ... and is never a motor mount.
    ["motorMountPatternsMm", "Ce châssis accepte la majorité des moteurs 0603, 0702 et 0802 , ainsi que les contrôleurs de vol tout-en-un en 25.5 x 25.5 mm", NONE],
    // Two possible gyros (the board changed during production).
    ["gyro", "Gyro: ICM42688P or LSM6DSV16X", AMBIGUOUS],
    // A 5.8 GHz antenna is not the receiver's band.
    ["receiverFrequencyMhz", "1 x Antenne 5,8 GHz", NONE],
  ])("%s ← %s", (...testCase) => check(testCase));
});

// Constructed forms (no page of the first lot states them): the camera of a
// VTX combo, a motor's own 3-screw mount, a plug soldered on the board.
describe("parseSpecQuote: tinywhoop forms of the later lots", () => {
  it.each<Case>([
    ["includesCamera", "M03 VTX + C03 camera combo", true],
    ["includesCamera", "VTX with built-in camera", true],
    ["includesCamera", "Camera not included", false],
    ["includesCamera", "VTX + camera, camera sold separately", AMBIGUOUS],
    ["motorMountPatternMm", "Mounting holes: 3-M1.4-6.6mm", "3xm1.4@6.6"],
    ["motorMountPatternMm", "Mounting pattern: 9x9mm", "9x9"],
    ["motorMountPatternMm", "Weight: 1.9g", NONE],
    ["batteryConnectorMounting", "On-board BT2.0 socket", "board"],
    ["batteryConnectorMounting", "BT2.0 pigtail", "pigtail"],
    ["batteryConnector", "BT2.0 / PH2.0", AMBIGUOUS],
    ["vtxAntenna", "Antenna: pre-soldered dipole", "soldered"],
    ["receiverProtocol", "Built-in SPI FrSky receiver", "FrSky"],
    ["receiverProtocol", "CRSF protocol", NONE],
  ])("%s ← %s", (...testCase) => check(testCase));
});
