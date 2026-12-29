/**
 * On-device YOLO food detection pipeline.
 *
 * Uses react-native-fast-tflite for TFLite inference.
 * YOLO26-Nano by Ultralytics — optimized for mobile/edge.
 *
 * Training:
 * 1. Export Roboflow dataset → YOLO detection format
 * 2. pip install ultralytics
 * 3. yolo detect train data=data.yaml model=yolo26n.pt epochs=100 imgsz=800
 * 4. yolo export model=best.pt format=tflite half=True
 * 5. Place .tflite at assets/models/food_detect.tflite
 * 6. npx expo prebuild && npx expo run:android
 *
 * Supports both export conventions:
 * - NMS export:     [1, max_dets, 6]  → [x1, y1, x2, y2, score, class_idx]
 * - Raw export:     [1, 4+classes, anchors] → [cx, cy, w, h, class scores...]
 * Layout, input size and coordinate scale are read from the model at load time.
 */

import { Image } from "react-native";
import { Asset } from "expo-asset";
import * as ImageManipulator from "expo-image-manipulator";
import { decode as decodeJpeg } from "jpeg-js";

// ── Configuration ───────────────────────────────────

const DEFAULT_INPUT_SIZE = 640;
const CONFIDENCE_THRESHOLD = 0.25;
const IOU_THRESHOLD = 0.3;
const MIN_BOX_AREA_FRACTION = 0.003;
const MAX_DETECTIONS = 10;
/** Keep NMS tractable if a raw export emits many low-confidence anchors. */
const MAX_RAW_CANDIDATES = 300;

/**
 * Ingredient/side classes. When one of these boxes lies inside a recognised
 * dish box (Nasi Lemak, Chicken Rice, …) it is already covered by that dish's
 * nutrient row, so logging both would double-count the meal.
 * Mirrored in backend/routers/scan.py — keep the two lists in sync.
 */
const COMPONENT_CLASSES = new Set([
  "Fried-Chicken",
]);
const DISH_CONTAINMENT = 0.75;
const DISH_MIN_CONFIDENCE = 0.25;

/**
 * Class names in the exact order the TFLite model was exported with.
 * Must match `backend/data/food_db.json` `class_label` values.
 * Source: Malaysian-Food-Combined-1/data.yaml (37 classes).
 */
export const CLASS_NAMES = [
  "Ang Ku Kueh",
  "Apam Balik",
  "Bak Kut Teh",
  "Cendol",
  "Char Kway Teow",
  "Chee Cheong Fun",
  "Chicken Rice",
  "Chicken-Rendang",
  "Chili Pan Mee",
  "Fish-Soup",
  "Fried-Chicken",
  "Fried-Rice",
  "Hokkien-Mee",
  "Karipap",
  "Lo-Mein",
  "Mee Goreng",
  "Mee-Rebus",
  "Mee-Siam",
  "Murtabak",
  "Nasi Briyani",
  "Nasi Kerabu",
  "Nasi Lemak",
  "Pisang Goreng",
  "Popiah",
  "Porridge",
  "Prawn-Noodle",
  "Roti Canai",
  "Roti Jala",
  "Sarawak Laksa",
  "Satay",
  "Soto",
  "Sweet And Sour Pork",
  "Tepung Pelita",
  "Tom Yum",
  "Wantan Mee",
  "kaya toast",
  "ondeh-ondeh",
];

// ── Types ───────────────────────────────────────────

export type Detection = {
  x: number; // top-left x in original image coords
  y: number; // top-left y
  width: number;
  height: number;
  className: string;
  confidence: number;
};

// ── Model state ─────────────────────────────────────

type TFModel = {
  run(inputs: ArrayBuffer[]): Promise<ArrayBuffer[]>;
};

type ModelLayout = {
  inputSize: number;
  /** true = [1, 3, H, W]; false = [1, H, W, 3] */
  channelFirst: boolean;
  outputShape: number[] | null;
};

let _model: TFModel | null = null;
/** The model has one set of buffers, so a new scan waits for a cancelled one to finish. */
let _lastRun: Promise<unknown> = Promise.resolve();
let _layout: ModelLayout = {
  inputSize: DEFAULT_INPUT_SIZE,
  channelFirst: false,
  outputShape: null,
};

export async function loadModel(): Promise<void> {
  if (_model) return;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { loadTensorflowModel } = require("react-native-fast-tflite");

  // fast-tflite v3 resolves `require()` through RN's Image.resolveAssetSource,
  // which in a standalone APK returns a bare Android resource name (`models_food_detect`).
  // Its native AssetLoader does `URL(path).readBytes()`, which throws on a scheme-less
  // name — so the model never loads in a preview/release build. expo-asset materialises
  // the bundled raw resource (or the dev-server URL) into a real file:// path first.
  const asset = Asset.fromModule(
    require("@/assets/models/food_detect.tflite")
  );
  await asset.downloadAsync();
  const sourceUri = asset.localUri ?? asset.uri;
  if (!sourceUri.includes("://")) {
    throw new Error(
      `TFLite asset did not resolve to a file URI (got "${sourceUri}")`
    );
  }
  _model = await loadTensorflowModel({ url: sourceUri }, []);
  const m = _model as any;
  if (m.inputs) console.log("[YOLO] input shape:", JSON.stringify(m.inputs));
  if (m.outputs) console.log("[YOLO] output shape:", JSON.stringify(m.outputs));

  // Adapt to the exported model instead of assuming one fixed shape.
  const inputShape: number[] | undefined = m.inputs?.[0]?.shape;
  if (inputShape?.length === 4) {
    if (inputShape[1] === 3) {
      _layout.channelFirst = true;
      _layout.inputSize = inputShape[2] || DEFAULT_INPUT_SIZE;
    } else {
      _layout.channelFirst = false;
      _layout.inputSize = inputShape[1] || DEFAULT_INPUT_SIZE;
    }
  }
  _layout.outputShape = m.outputs?.[0]?.shape ?? null;
  console.log("[YOLO] layout:", JSON.stringify(_layout));
}

export function isModelLoaded(): boolean {
  return _model !== null;
}

// ── Helpers ─────────────────────────────────────────

function getImageSize(
  uri: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (w, h) => resolve({ width: w, height: h }), reject);
  });
}

// ── Preprocessing ───────────────────────────────────

type LetterboxInfo = {
  scale: number;
  padX: number; // pixels of padding on left (or right; symmetric)
  padY: number;
};

async function preprocessImage(uri: string): Promise<{
  input: Float32Array;
  origWidth: number;
  origHeight: number;
  letterbox: LetterboxInfo;
}> {
  const { width: origWidth, height: origHeight } = await getImageSize(uri);
  const size = _layout.inputSize;

  // Letterbox: resize maintaining aspect ratio, pad to square.
  const scale = Math.min(size / origWidth, size / origHeight);
  const newW = Math.round(origWidth * scale);
  const newH = Math.round(origHeight * scale);
  const padX = Math.floor((size - newW) / 2);
  const padY = Math.floor((size - newH) / 2);

  console.log(
    `[YOLO] preprocess: orig=${origWidth}x${origHeight} input=${size} scale=${scale.toFixed(4)} newWH=${newW}x${newH} pad=${padX},${padY}`
  );

  // Resize keeping aspect ratio
  const resized = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: newW, height: newH } }],
    { format: ImageManipulator.SaveFormat.JPEG, compress: 0.9 }
  );

  const response = await fetch(resized.uri);
  const arrayBuffer = await response.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const { data } = decodeJpeg(bytes, { useTArray: true, formatAsRGBA: false });

  // Build a padded canvas (gray 114/255 like Ultralytics default).
  // The pixel layout follows the model input: NCHW (PyTorch export) or NHWC.
  const pixels = size * size;
  const input = new Float32Array(3 * pixels);
  const PAD_VAL = 114 / 255;
  input.fill(PAD_VAL);

  if (_layout.channelFirst) {
    for (let y = 0; y < newH; y++) {
      for (let x = 0; x < newW; x++) {
        const src = (y * newW + x) * 3; // RGB source
        const dstX = padX + x;
        const dstY = padY + y;
        const idx = dstY * size + dstX; // one plane per channel
        input[idx] = data[src] / 255; // R
        input[pixels + idx] = data[src + 1] / 255; // G
        input[2 * pixels + idx] = data[src + 2] / 255; // B
      }
    }
  } else {
    for (let y = 0; y < newH; y++) {
      for (let x = 0; x < newW; x++) {
        const src = (y * newW + x) * 3; // RGB source
        const dstX = padX + x;
        const dstY = padY + y;
        const idx = (dstY * size + dstX) * 3; // interleaved RGB
        input[idx] = data[src] / 255; // R
        input[idx + 1] = data[src + 1] / 255; // G
        input[idx + 2] = data[src + 2] / 255; // B
      }
    }
  }

  return {
    input,
    origWidth,
    origHeight,
    letterbox: { scale, padX, padY },
  };
}

// ── Post-processing ─────────────────────────────────

function iou(a: Detection, b: Detection): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

function nms(dets: Detection[], threshold: number): Detection[] {
  dets.sort((a, b) => b.confidence - a.confidence);
  const keep: Detection[] = [];
  const suppressed = new Set<number>();
  for (let i = 0; i < dets.length; i++) {
    if (suppressed.has(i)) continue;
    keep.push(dets[i]);
    for (let j = i + 1; j < dets.length; j++) {
      if (!suppressed.has(j) && iou(dets[i], dets[j]) > threshold) {
        suppressed.add(j);
      }
    }
  }
  return keep;
}

/**
 * Fraction of `inner`'s area that falls inside `outer` (0–1).
 * Uses the inner box as the denominator: a small ingredient box that pokes
 * slightly out of a sloppy dish box still counts as "inside".
 */
function containedFraction(inner: Detection, outer: Detection): number {
  const x1 = Math.max(inner.x, outer.x);
  const y1 = Math.max(inner.y, outer.y);
  const x2 = Math.min(inner.x + inner.width, outer.x + outer.width);
  const y2 = Math.min(inner.y + inner.height, outer.y + outer.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const area = inner.width * inner.height;
  return area > 0 ? inter / area : 0;
}

/**
 * Drop ingredient boxes that sit inside a recognised dish.
 * A side of peanuts on its own plate is outside the dish box, so it survives.
 */
function dropPartsInsideDishes(dets: Detection[]): Detection[] {
  const dishes = dets.filter(
    (d) => !COMPONENT_CLASSES.has(d.className) && d.confidence >= DISH_MIN_CONFIDENCE
  );
  if (dishes.length === 0) return dets;

  return dets.filter((d) => {
    if (!COMPONENT_CLASSES.has(d.className)) return true;
    return !dishes.some(
      (dish) => containedFraction(d, dish) >= DISH_CONTAINMENT
    );
  });
}

/** Convert a detection in padded-input pixels back to original image pixels. */
function toOriginalBox(
  x1p: number,
  y1p: number,
  x2p: number,
  y2p: number,
  origWidth: number,
  origHeight: number,
  letterbox: LetterboxInfo
): { x: number; y: number; width: number; height: number } | null {
  const { scale, padX, padY } = letterbox;

  // Reverse letterbox: subtract pad, divide by scale
  const x1 = (x1p - padX) / scale;
  const y1 = (y1p - padY) / scale;
  const x2 = (x2p - padX) / scale;
  const y2 = (y2p - padY) / scale;

  const x = Math.max(0, Math.min(origWidth, x1));
  const y = Math.max(0, Math.min(origHeight, y1));
  const w = Math.max(0, Math.min(origWidth, x2)) - x;
  const h = Math.max(0, Math.min(origHeight, y2)) - y;

  if (w <= 0 || h <= 0) return null;
  return { x, y, width: w, height: h };
}

/**
 * NMS export: [1, max_dets, 6], each row [x1, y1, x2, y2, score, class_idx].
 * Coordinates may be normalized [0,1] or input pixels.
 */
function decodeNmsOutput(
  output: Float32Array,
  origWidth: number,
  origHeight: number,
  letterbox: LetterboxInfo,
  inputSize: number
): Detection[] {
  const STRIDE = 6;
  const numDetections = Math.floor(output.length / STRIDE);

  // Decide whether coordinates are normalized or pixels.
  let maxCoord = 0;
  for (let i = 0; i < numDetections; i++) {
    const base = i * STRIDE;
    if (output[base + 4] < CONFIDENCE_THRESHOLD) continue;
    maxCoord = Math.max(
      maxCoord,
      output[base],
      output[base + 1],
      output[base + 2],
      output[base + 3]
    );
  }
  const coordScale = maxCoord <= 2 ? inputSize : 1;

  const detections: Detection[] = [];
  for (let i = 0; i < numDetections; i++) {
    const base = i * STRIDE;
    const score = output[base + 4];
    if (score < CONFIDENCE_THRESHOLD) continue;

    const classIdx = Math.round(output[base + 5]);
    if (classIdx < 0 || classIdx >= CLASS_NAMES.length) continue;

    const box = toOriginalBox(
      output[base] * coordScale,
      output[base + 1] * coordScale,
      output[base + 2] * coordScale,
      output[base + 3] * coordScale,
      origWidth,
      origHeight,
      letterbox
    );
    if (!box) continue;

    detections.push({
      ...box,
      className: CLASS_NAMES[classIdx],
      confidence: Math.round(score * 100) / 100,
    });
  }

  return detections;
}

/**
 * Raw export: [1, 4+classes, anchors] (or transposed).
 * Each anchor is [cx, cy, w, h, class scores...]. No objectness channel.
 */
function decodeRawOutput(
  output: Float32Array,
  outputShape: number[] | null,
  origWidth: number,
  origHeight: number,
  letterbox: LetterboxInfo,
  inputSize: number
): Detection[] {
  const numClasses = CLASS_NAMES.length;
  const channels = 4 + numClasses;

  let channelFirst = true;
  let anchors = 0;
  if (outputShape && outputShape.length === 3) {
    if (outputShape[1] === channels) {
      channelFirst = true;
      anchors = outputShape[2];
    } else if (outputShape[2] === channels) {
      channelFirst = false;
      anchors = outputShape[1];
    }
  }
  if (!anchors) {
    // Fall back to the Ultralytics/TFLite convention: [1, 4+classes, anchors].
    anchors = Math.floor(output.length / channels);
  }

  const at = (ch: number, anchor: number) =>
    channelFirst ? output[ch * anchors + anchor] : output[anchor * channels + ch];

  // Decide whether boxes are normalized or in input pixels.
  const step = Math.max(1, Math.floor(anchors / 500));
  let maxCoord = 0;
  for (let a = 0; a < anchors; a += step) {
    maxCoord = Math.max(maxCoord, at(0, a), at(1, a), at(2, a), at(3, a));
  }
  const coordScale = maxCoord <= 2 ? inputSize : 1;

  const detections: Detection[] = [];
  for (let a = 0; a < anchors; a++) {
    let bestClass = -1;
    let bestScore = 0;
    for (let c = 0; c < numClasses; c++) {
      const s = at(4 + c, a);
      if (s > bestScore) {
        bestScore = s;
        bestClass = c;
      }
    }
    if (bestScore < CONFIDENCE_THRESHOLD || bestClass < 0) continue;

    const cx = at(0, a) * coordScale;
    const cy = at(1, a) * coordScale;
    const w = at(2, a) * coordScale;
    const h = at(3, a) * coordScale;

    const box = toOriginalBox(
      cx - w / 2,
      cy - h / 2,
      cx + w / 2,
      cy + h / 2,
      origWidth,
      origHeight,
      letterbox
    );
    if (!box) continue;

    detections.push({
      ...box,
      className: CLASS_NAMES[bestClass],
      confidence: Math.round(bestScore * 100) / 100,
    });
  }

  // Keep the strongest candidates before the O(n²) NMS pass.
  if (detections.length > MAX_RAW_CANDIDATES) {
    detections.sort((a, b) => b.confidence - a.confidence);
    return detections.slice(0, MAX_RAW_CANDIDATES);
  }
  return detections;
}

function postProcess(
  rawOutput: ArrayBuffer,
  origWidth: number,
  origHeight: number,
  letterbox: LetterboxInfo,
  inputSize: number,
  outputShape: number[] | null
): Detection[] {
  const output = new Float32Array(rawOutput);

  // Detect the export format from the declared output shape.
  const lastDim = outputShape?.[outputShape.length - 1];
  const isNmsExport =
    lastDim === 6 ||
    (outputShape == null && output.length % 6 === 0 && output.length / 6 <= 1000);

  const detections = isNmsExport
    ? decodeNmsOutput(output, origWidth, origHeight, letterbox, inputSize)
    : decodeRawOutput(
        output,
        outputShape,
        origWidth,
        origHeight,
        letterbox,
        inputSize
      );

  // Log raw above-threshold detections for diagnosis
  console.log(
    "[YOLO] raw detections:",
    detections
      .map((d) => `${d.className}=${d.confidence}`)
      .join(", ")
  );

  // Drop tiny boxes (noise)
  const imgArea = origWidth * origHeight;
  const filtered = detections.filter(
    (d) => (d.width * d.height) / imgArea >= MIN_BOX_AREA_FRACTION
  );

  // Do NOT dedupe by class: two plates of rice are two portions. NMS alone
  // removes overlapping duplicates of the *same* physical food.
  const kept = nms(filtered, IOU_THRESHOLD);
  const deduped = dropPartsInsideDishes(kept);
  console.log(
    `[YOLO] kept=${deduped.length} (raw=${detections.length}, after-area=${filtered.length}, after-nms=${kept.length})`
  );
  deduped.forEach((b) => {
    const cx = ((b.x + b.width / 2) / origWidth * 100).toFixed(1);
    const cy = ((b.y + b.height / 2) / origHeight * 100).toFixed(1);
    console.log(
      `[YOLO] det: ${b.className} conf=${b.confidence} center=(${cx}%,${cy}%) px=(${b.x.toFixed(0)},${b.y.toFixed(0)},${b.width.toFixed(0)},${b.height.toFixed(0)}) img=${origWidth}x${origHeight}`
    );
  });
  return deduped.slice(0, MAX_DETECTIONS);
}

// ── Public API ──────────────────────────────────────

export async function detectFood(imageUri: string): Promise<{
  detections: Detection[];
  imageWidth: number;
  imageHeight: number;
}> {
  if (!_model) throw new Error("Model not loaded. Call loadModel() first.");

  const { input, origWidth, origHeight, letterbox } =
    await preprocessImage(imageUri);
  // Off the JS thread: runSync froze the screen, so Cancel could not be pressed.
  const model = _model;
  const run = _lastRun.then(() => model.run([input.buffer as ArrayBuffer]));
  _lastRun = run.catch(() => {});
  const outputs = await run;
  const detections = postProcess(
    outputs[0],
    origWidth,
    origHeight,
    letterbox,
    _layout.inputSize,
    _layout.outputShape
  );

  return { detections, imageWidth: origWidth, imageHeight: origHeight };
}
