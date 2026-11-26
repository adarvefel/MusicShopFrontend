import { Pipe, PipeTransform } from '@angular/core';

export const PLACEHOLDER_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e4e4e7"/><text x="100" y="118" font-size="64" text-anchor="middle" fill="#a1a1aa">♪</text></svg>',
  );

/** Returns the URL, or an inline placeholder when there is no image. */
export function imageOrPlaceholder(url: string | null | undefined): string {
  return url && url.trim() ? url : PLACEHOLDER_IMAGE;
}

@Pipe({ name: 'img' })
export class ImagePipe implements PipeTransform {
  transform(url: string | null | undefined): string {
    return imageOrPlaceholder(url);
  }
}
