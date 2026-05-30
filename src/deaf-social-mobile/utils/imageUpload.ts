/**
 * Image upload utilities for event creation.
 */
import * as ImagePicker from "expo-image-picker";
import { finalizeEventImage, presignEventImage } from "@/api/events";

/**
 * Upload a single image to the event.
 */
export async function uploadImage(
  eventId: string,
  asset: ImagePicker.ImagePickerAsset
): Promise<void> {
  const fileName = asset.fileName ?? `image-${Date.now()}.jpg`;
  const contentType = asset.mimeType ?? "image/jpeg";
  const fileSizeBytes = asset.fileSize ?? 0;

  const { intentId, uploadUrl } = await presignEventImage(eventId, fileName, contentType, fileSizeBytes);

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: await fetch(asset.uri).then((r) => r.arrayBuffer()),
  });

  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }

  await finalizeEventImage(eventId, intentId);
}

/**
 * Upload multiple images sequentially. Sequential order ensures each
 * FinalizeEventImage call sees the previous image committed, so cover
 * status and sort order are assigned correctly without conflicts.
 */
export async function uploadImagesParallel(
  eventId: string,
  assets: ImagePicker.ImagePickerAsset[]
): Promise<{ succeeded: number; failed: number }> {
  let succeeded = 0;
  let failed = 0;

  for (const asset of assets) {
    try {
      await uploadImage(eventId, asset);
      succeeded++;
    } catch (err) {
      console.warn("Image upload failed:", err);
      failed++;
    }
  }

  return { succeeded, failed };
}

/**
 * Launch image picker for event images.
 */
export async function pickImages(
  currentCount: number,
  maxImages: number
): Promise<ImagePicker.ImagePickerAsset[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    selectionLimit: maxImages - currentCount,
    quality: 0.8,
  });
  return result.canceled ? [] : result.assets;
}
