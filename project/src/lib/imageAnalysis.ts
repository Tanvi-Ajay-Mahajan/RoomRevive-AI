import { analyzePixels, type RoomAnalysis } from '@/lib/roomAnalysis';

const MAX_EDGE = 320;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The photo could not be loaded for analysis.'));
    image.src = url;
  });
}

/**
 * Draw the real photo into an offscreen canvas and measure its pixels.
 * Downscaled to keep analysis fast on large phone photos.
 */
export async function analyzeImageUrl(url: string): Promise<RoomAnalysis> {
  const image = await loadImage(url);
  const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
  const width = Math.max(1, Math.round((image.naturalWidth || MAX_EDGE) * scale));
  const height = Math.max(1, Math.round((image.naturalHeight || MAX_EDGE) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot read image pixels for analysis.');
  context.drawImage(image, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  return analyzePixels(data, width, height);
}
