import { $mainApi } from '@/http/axios';

const AVATAR_SIZE = 256;
const QUALITY = 0.85;

export class AvatarService {
  /**
   * Makes a small square picture of whatever the player has picked. Neither
   * the size nor the type of the file matters: photos of phones are often
   * heavier than 5 MB, and Android galleries may not name the type at all.
   * The only question is whether the browser can open the picture.
   */
  static async prepare(file: File): Promise<Blob> {
    try {
      const canvas = AvatarService.crop(await AvatarService.open(file));
      const picture = await AvatarService.toBlob(canvas, 'image/webp');
      if (picture.type === 'image/webp') return picture;
      // Safari cannot write WebP and gives a heavy PNG without a word.
      return await AvatarService.toBlob(canvas, 'image/jpeg');
    } catch (error) {
      console.error('Avatar cannot be opened:', file.type, file.size, error);
      throw new Error('profile.avatarErrors.cannotOpen', { cause: error });
    }
  }

  static async upload(picture: Blob): Promise<string> {
    const formData = new FormData();
    formData.append('file', picture, `avatar.${picture.type.split('/')[1]}`);

    try {
      const { data } = await $mainApi.post<{ publicUrl: string }>(
        '/player/avatar',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return data.publicUrl;
    } catch (error) {
      console.error('Avatar upload error:', error);
      throw new Error('profile.avatarErrors.uploadFailed', { cause: error });
    }
  }

  private static open(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };
      img.src = url;
    });
  }

  private static crop(img: HTMLImageElement): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get canvas context');

    // JPEG knows no transparency: without this it would turn black.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);

    const side = Math.min(img.width, img.height);
    ctx.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
    return canvas;
  }

  private static toBlob(
    canvas: HTMLCanvasElement,
    type: string,
  ): Promise<Blob> {
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error('Failed to create blob')),
        type,
        QUALITY,
      ),
    );
  }
}
