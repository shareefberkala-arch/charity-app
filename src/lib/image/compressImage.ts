const MAX_DIMENSION = 800;
const JPEG_QUALITY = 0.8;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

export async function compressImageToJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Invalid image file type");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const { naturalWidth, naturalHeight } = img;

    let targetWidth = naturalWidth;
    let targetHeight = naturalHeight;

    if (naturalWidth > MAX_DIMENSION || naturalHeight > MAX_DIMENSION) {
      if (naturalWidth >= naturalHeight) {
        targetWidth = MAX_DIMENSION;
        targetHeight = Math.round((naturalHeight / naturalWidth) * MAX_DIMENSION);
      } else {
        targetHeight = MAX_DIMENSION;
        targetWidth = Math.round((naturalWidth / naturalHeight) * MAX_DIMENSION);
      }
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, targetWidth);
    canvas.height = Math.max(1, targetHeight);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable");
    }

    // Fill white background so transparent PNGs convert cleanly to JPEG.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );

    if (!blob) {
      throw new Error("Image compression failed");
    }

    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
