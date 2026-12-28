import { t } from '../../../core/i18n/i18n';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { ApiClient } from '../../../core/api/api-client';
import { Category, Product, ProductImage } from '../../catalog/models/catalog.models';

/**
 * Respuesta de POST /media/upload-url. El backend es quien firma (el API Secret de Cloudinary vive SOLO allí).
 * - Con `fields` (Cloudinary firmado): se envía multipart POST a `uploadUrl` con esos campos + `file`.
 * - Sin `fields`: PUT del binario a `uploadUrl` (URL prefirmada tipo S3).
 */
export interface UploadTicket {
  uploadUrl: string;
  storageKey: string;
  publicUrl: string;
  fields?: Record<string, string>;
  headers?: Record<string, string>;
}

export interface UploadedImage {
  url: string;
  storageKey: string;
}

export interface CategoryInput {
  name: string;
  icon: string;
  color: string;
  photoUrl: string;
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  stock: number;
  categoryId: string | number;
  discountPercent?: number;
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
}

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly api = inject(ApiClient);
  /** HttpClient directo: la subida va a un host externo y NO debe llevar el Bearer de la tienda. */
  private readonly http = inject(HttpClient);

  saveCategory(body: CategoryInput, id?: string | number): Observable<Category> {
    return id
      ? this.api.patch<Category>(`/categories/${encodeURIComponent(String(id))}`, body)
      : this.api.post<Category>('/categories', body);
  }

  deleteCategory(id: string | number): Observable<void> {
    return this.api.delete<void>(`/categories/${encodeURIComponent(String(id))}`);
  }

  createProduct(body: ProductInput): Observable<Product> {
    return this.api.post<Product>('/products', body);
  }

  updateProduct(id: string | number, body: Partial<ProductInput>): Observable<Product> {
    return this.api.patch<Product>(`/products/${encodeURIComponent(String(id))}`, body);
  }

  addImage(productId: string | number, img: UploadedImage, alt?: string): Observable<ProductImage> {
    return this.api.post<ProductImage>(`/products/${encodeURIComponent(String(productId))}/images`, {
      storageKey: img.storageKey,
      url: img.url,
      alt,
    });
  }

  deleteImage(productId: string | number, imageId: string | number): Observable<void> {
    return this.api.delete<void>(`/products/${encodeURIComponent(String(productId))}/images/${encodeURIComponent(String(imageId))}`);
  }

  /** Valida en cliente y devuelve un mensaje, o null si el archivo es aceptable. */
  validateImage(file: File): string | null {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return t(`"${file.name}": formato no permitido (usa JPG, PNG, WEBP o AVIF).`, `"${file.name}": format not allowed (use JPG, PNG, WEBP or AVIF).`);
    if (file.size > MAX_IMAGE_BYTES) return t(`"${file.name}": supera los 5 MB.`, `"${file.name}": exceeds 5 MB.`);
    return null;
  }

  /** Pide la firma al backend y sube el archivo directamente al almacenamiento (Cloudinary/S3). */
  uploadImage(file: File): Observable<UploadedImage> {
    return this.api.post<UploadTicket>('/media/upload-url', { filename: file.name, contentType: file.type }).pipe(
      switchMap((t) => {
        if (t.fields) {
          const fd = new FormData();
          for (const [k, v] of Object.entries(t.fields)) fd.append(k, v);
          fd.append('file', file);
          return this.http
            .post<{ secure_url?: string; public_id?: string }>(t.uploadUrl, fd)
            .pipe(map((r) => ({ url: r.secure_url ?? t.publicUrl, storageKey: r.public_id ?? t.storageKey })));
        }
        return this.http
          .put(t.uploadUrl, file, { headers: { 'Content-Type': file.type, ...(t.headers ?? {}) } })
          .pipe(map(() => ({ url: t.publicUrl, storageKey: t.storageKey })));
      }),
    );
  }
}
