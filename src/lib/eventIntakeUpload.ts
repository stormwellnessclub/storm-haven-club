// Sends one image to the guest's private folder and reports progress as it goes.
const BUCKET = "event-intake-uploads";

export const isHeicFile = (file: File) => /^image\/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

/** Browsers often leave the type empty for HEIC photographs, so it is taken from the name. */
export function imageType(file: File): string {
  if (file.type) return file.type;
  if (/\.hei[cf]$/i.test(file.name)) return "image/heic";
  if (/\.png$/i.test(file.name)) return "image/png";
  if (/\.jpe?g$/i.test(file.name)) return "image/jpeg";
  return "";
}

/** A JPEG copy of a HEIC photograph for previews and printing; null when it cannot be made here. */
export async function heicToJpeg(file: File): Promise<File | null> {
  try {
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.95 });
    const blob = Array.isArray(out) ? out[0] : out;
    return new File([blob], file.name.replace(/\.hei[cf]$/i, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return null;
  }
}

export function uploadWithProgress(path: string, uploadToken: string, file: File, type: string, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
    const url = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/upload/sign/${BUCKET}/${path}?token=${encodeURIComponent(uploadToken)}`;
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", new File([file], file.name, { type }));
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Authorization", `Bearer ${key}`);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("That image did not upload. Please try again.")));
    xhr.onerror = () => reject(new Error("That image did not upload. Please try again."));
    xhr.send(body);
  });
}
