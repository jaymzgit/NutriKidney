import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, Linking } from "react-native";
import { useCameraPermissions, type CameraView } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useToast } from "@/components/Toast";
import { apiUpload, friendlyError } from "@/lib/api";
import { detectFood, isModelLoaded } from "@/lib/yolo";
import type { BBox, CartItem, FoodResult } from "./cart";
import { fromDetection, toCartItem } from "./foods";

export type ScanSource = "device" | "api";
export type ScanPhoto = { uri: string; size: { w: number; h: number } | null };
type ScanResult = { items: CartItem[]; photo: ScanPhoto; source: ScanSource };

/**
 * Re-encode the photo so its EXIF rotation is in the pixels. <Image> rotates by
 * EXIF but the JPEG decoder doesn't, so boxes would land in the wrong place.
 * Also shrinks it: the model sees 640 px, and a smaller copy is quicker to
 * scan, upload and store.
 */
const MAX_PHOTO_PX = 1280;

async function preparePhoto(uri: string): Promise<string> {
  const size = await new Promise<{ w: number; h: number } | null>((resolve) =>
    Image.getSize(uri, (w, h) => resolve({ w, h }), () => resolve(null))
  );
  const shrink = size && Math.max(size.w, size.h) > MAX_PHOTO_PX;
  const resize = shrink ? [{ resize: size.w >= size.h ? { width: MAX_PHOTO_PX } : { height: MAX_PHOTO_PX } }] : [];
  const out = await ImageManipulator.manipulateAsync(uri, resize, {
    format: ImageManipulator.SaveFormat.JPEG,
    compress: 0.9,
  });
  return out.uri;
}

async function detectOnPhone(uri: string): Promise<ScanResult> {
  const { detections, imageWidth, imageHeight } = await detectFood(uri);
  return {
    items: detections.flatMap((d) => fromDetection(d, imageWidth, imageHeight)),
    photo: { uri, size: { w: imageWidth, h: imageHeight } },
    source: "device",
  };
}

async function detectOnline(uri: string, signal: AbortSignal): Promise<ScanResult> {
  const data = await apiUpload<{ items?: (FoodResult & { bbox?: BBox | null })[] }>(
    "/scan/detect",
    { uri, type: "image/jpeg", name: "meal.jpg" },
    { signal }
  );
  const { w, h } = await new Promise<{ w: number; h: number }>((resolve) =>
    Image.getSize(uri, (w, h) => resolve({ w, h }), () => resolve({ w: 0, h: 0 }))
  );
  return {
    // Server boxes are fractions of the image; the overlay works in pixels.
    items: (data.items ?? []).map(({ bbox, ...food }) =>
      toCartItem(food, {
        bbox: bbox ? { x: bbox.x * w, y: bbox.y * h, w: bbox.w * w, h: bbox.h * h } : undefined,
      })
    ),
    photo: { uri, size: w > 0 ? { w, h } : null },
    source: "api",
  };
}

/** Camera, gallery and detection. `onResult` runs once per finished scan, never for a cancelled one. */
export function useMealScan(onResult: (result: ScanResult) => void) {
  const toast = useToast();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  /** The step detection is really on, or null when idle. */
  const [progress, setProgress] = useState<{ source: ScanSource; step: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Whatever is running now. Aborted work must not touch the screen.
  const job = useRef<AbortController | null>(null);
  const startJob = () => {
    job.current?.abort();
    return (job.current = new AbortController());
  };
  useEffect(() => () => job.current?.abort(), []);

  const cancel = useCallback(() => {
    job.current?.abort();
    setCapturing(false);
    setProgress(null);
  }, []);

  const close = useCallback(() => {
    cancel();
    setOpen(false);
    setPhotoUri(null);
    setError(null);
  }, [cancel]);

  const retake = useCallback(() => {
    setPhotoUri(null);
    setError(null);
  }, []);

  const pickFromGallery = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
      if (result.canceled || !result.assets[0]) return;
      setError(null);
      setPhotoUri(result.assets[0].uri);
      setOpen(true);
    } catch {
      toast("We couldn't open that photo. Please try another one.", "danger");
    }
  }, [toast]);

  const openCamera = useCallback(async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert("Camera is turned off", "Allow the camera to scan meals, or choose a photo you already have.", [
          { text: "Cancel", style: "cancel" },
          { text: "Choose a photo", onPress: pickFromGallery },
          ...(result.canAskAgain ? [] : [{ text: "Open settings", onPress: () => Linking.openSettings() }]),
        ]);
        return;
      }
    }
    setError(null);
    setPhotoUri(null);
    setOpen(true);
  }, [permission, requestPermission, pickFromGallery]);

  const takePicture = useCallback(async () => {
    if (!cameraRef.current) return;
    const { signal } = startJob();
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, base64: false });
      if (!signal.aborted && photo?.uri) setPhotoUri(photo.uri);
    } catch {
      if (!signal.aborted) toast("The photo didn't work. Please try again.", "danger");
    } finally {
      if (!signal.aborted) setCapturing(false);
    }
  }, [toast]);

  const detect = useCallback(async () => {
    if (!photoUri) return;
    const { signal } = startJob();
    const source: ScanSource = isModelLoaded() ? "device" : "api";
    setError(null);
    setProgress({ source, step: 0 });
    try {
      const uri = await preparePhoto(photoUri);
      if (signal.aborted) return;
      setProgress({ source, step: 1 });
      const result = source === "device" ? await detectOnPhone(uri) : await detectOnline(uri, signal);
      if (signal.aborted) return;
      close();
      onResult(result);
    } catch (e) {
      if (signal.aborted) return;
      setProgress(null);
      setError(friendlyError(e));
    }
  }, [photoUri, close, onResult]);

  return {
    cameraRef, open, photoUri, capturing, progress, error,
    openCamera, pickFromGallery, takePicture, detect, retake, cancel, close,
  };
}

export type MealScan = ReturnType<typeof useMealScan>;
