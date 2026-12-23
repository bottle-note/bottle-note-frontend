const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_CONVERTED_EDGE = 2400;

export const isHeicPhoto = (photo: File) =>
  /^image\/hei[cf]/.test(photo.type) ||
  (!photo.type && /\.hei[cf]$/i.test(photo.name));

const isAcceptedByServer = (photo: File) =>
  photo.size <= MAX_PHOTO_BYTES &&
  (photo.type === 'image/jpeg' || isHeicPhoto(photo));

export const createPhotoFile = (base64: string, mimeType: string) => {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
  return new File([bytes], `label.${extension}`, { type: mimeType });
};

async function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function drawOnCanvas(image: HTMLImageElement) {
  const { naturalWidth, naturalHeight } = image;
  const scale = Math.min(
    1,
    MAX_CONVERTED_EDGE / Math.max(naturalWidth, naturalHeight),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(naturalWidth * scale);
  canvas.height = Math.round(naturalHeight * scale);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  // JPEG에는 투명도가 없어 투명한 PNG 배경이 검게 변한다.
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const encodeJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.9);
  });

async function convertToJpeg(photo: File) {
  const url = URL.createObjectURL(photo);
  try {
    const blob = await encodeJpeg(drawOnCanvas(await loadImage(url)));
    if (!blob || blob.size > MAX_PHOTO_BYTES) {
      throw new Error('Photo cannot be converted');
    }
    return new File([blob], 'label.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 서버가 받는 사진은 그대로 두고, 형식이 다르거나 4 MiB를 넘으면 JPEG로 줄인다. */
export const preparePhoto = async (photo: File) =>
  isAcceptedByServer(photo) ? photo : convertToJpeg(photo);
