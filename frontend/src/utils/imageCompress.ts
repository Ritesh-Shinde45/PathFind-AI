import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

export interface PreparedPhoto {
  file: File;
  previewUrl: string;
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = src;
  });
}

/**
 * Downscales large camera/gallery photos to max 1280px JPEG so Android WebView
 * never runs out of memory when previewing or uploading to Gemini Vision.
 */
export async function prepareImageFile(file: File, maxDim = 1280): Promise<PreparedPhoto> {
  const rawDataUrl = await readAsDataUrl(file);
  try {
    const img = await loadHtmlImage(rawDataUrl);
    let { width, height } = img;
    if (width <= maxDim && height <= maxDim && file.size <= 900 * 1024) {
      return { file, previewUrl: rawDataUrl };
    }
    const scale = Math.min(1, maxDim / Math.max(width, height));
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { file, previewUrl: rawDataUrl };
    }
    ctx.drawImage(img, 0, 0, width, height);
    const compressedUrl = canvas.toDataURL('image/jpeg', 0.84);
    const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
    const compressedFile = dataUrlToFile(compressedUrl, `${baseName}.jpg`);
    return { file: compressedFile, previewUrl: compressedUrl };
  } catch {
    return { file, previewUrl: rawDataUrl };
  }
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform();
}

export async function captureNativePhoto(mode: 'camera' | 'gallery'): Promise<PreparedPhoto> {
  const photo = await Camera.getPhoto({
    quality: 82,
    width: 1280,
    allowEditing: false,
    correctOrientation: true,
    resultType: CameraResultType.DataUrl,
    source: mode === 'camera' ? CameraSource.Camera : CameraSource.Photos,
  });

  if (!photo.dataUrl) {
    throw new Error('No image returned from device camera.');
  }
  const fname = `capture_${Date.now()}.jpg`;
  const file = dataUrlToFile(photo.dataUrl, fname);
  return { file, previewUrl: photo.dataUrl };
}
