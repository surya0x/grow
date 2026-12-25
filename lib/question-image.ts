export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const IMAGE_BUCKET = "question-images";

export function validImageId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);
}
