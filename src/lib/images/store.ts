export interface ImageStore {
  put(bytes: Buffer, mime: string): Promise<{ path: string }>;
  url(path: string): string;
}

export const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const EXTENSION_MIMES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
