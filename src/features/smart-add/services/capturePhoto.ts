import type { CameraView } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_WIDTH = 1024;

/** Фото з камери → JPEG ширина ≤1024, якість 0.7, base64 (SPEC §7.2 п.3). */
export async function capturePhoto(camera: CameraView): Promise<string> {
  const pic = await camera.takePictureAsync({ quality: 0.9, shutterSound: false });
  const ctx = ImageManipulator.manipulate(pic.uri);
  if (pic.width > MAX_WIDTH) ctx.resize({ width: MAX_WIDTH });
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!out.base64) throw new Error('capturePhoto: no base64');
  return out.base64;
}
