import sharp from "sharp";
import { MAX_IMAGE_BYTES } from "./question-image.ts";

export async function prepareQuestionImage(file: File) {
  if (!file.size || file.size > MAX_IMAGE_BYTES) return null;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000 });
    const { format, pages } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || (pages ?? 1) > 1) return null;
    return await image.autoOrient().resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90 }).toBuffer();
  } catch {
    return null;
  }
}
