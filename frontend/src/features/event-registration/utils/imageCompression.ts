export function isHeicFile(file: File): boolean {
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  return type.includes('heic') || type.includes('heif') || /\.(heic|heif)$/i.test(name);
}

async function convertHeicFileToJpeg(file: File, quality: number): Promise<File> {
  const heic2anyMod = await import('heic2any');
  const heic2any = heic2anyMod.default || (heic2anyMod as any);
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: Math.max(0.5, Math.min(0.95, quality))
  });
  const blob = Array.isArray(converted) ? converted[0] : converted;
  if (!(blob instanceof Blob)) {
    throw new Error('HEIC conversion produced invalid output');
  }
  const cleanName = (file.name || 'couple_photo.jpg').replace(/\.(heic|heif)$/i, '.jpg');
  return new File([blob], cleanName.endsWith('.jpg') ? cleanName : `${cleanName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now()
  });
}

/**
 * Compress an image file using an in-memory HTML canvas before upload.
 * Converts HEIC/HEIF photos cleanly and falls back safely on timeout, error, or missing canvas context.
 */
export const compressImage = async (
  file: File,
  maxWidth = 1000,
  maxHeight = 1000,
  quality = 0.75
): Promise<File> => {
  let workingFile = file;
  if (isHeicFile(file)) {
    try {
      workingFile = await convertHeicFileToJpeg(file, Math.max(quality, 0.85));
    } catch {
      workingFile = file;
    }
  }

  return new Promise((resolve) => {
    const timeoutId = setTimeout(() => resolve(workingFile), 4000);
    const reader = new FileReader();
    reader.readAsDataURL(workingFile);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            clearTimeout(timeoutId);
            return resolve(workingFile);
          }

          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              clearTimeout(timeoutId);
              if (blob) {
                const targetName = (workingFile.name || 'photo.jpg').replace(/\.(heic|heif)$/i, '.jpg');
                try {
                  const compressedFile = new File([blob], targetName, {
                    type: 'image/jpeg',
                    lastModified: Date.now()
                  });
                  resolve(compressedFile);
                } catch {
                  const fallbackBlob = blob as Blob & { name?: string; lastModified?: number };
                  fallbackBlob.name = targetName;
                  fallbackBlob.lastModified = Date.now();
                  resolve(fallbackBlob as unknown as File);
                }
              } else {
                resolve(workingFile);
              }
            },
            'image/jpeg',
            quality
          );
        } catch {
          clearTimeout(timeoutId);
          resolve(workingFile);
        }
      };
      img.onerror = async () => {
        clearTimeout(timeoutId);
        if (!isHeicFile(workingFile)) {
          try {
            const converted = await convertHeicFileToJpeg(workingFile, 0.85);
            resolve(converted);
            return;
          } catch {}
        }
        resolve(workingFile);
      };
    };
    reader.onerror = () => {
      clearTimeout(timeoutId);
      resolve(workingFile);
    };
  });
};
