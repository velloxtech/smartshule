import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import env from '../config/env';
import { ValidationError } from '../../core/domain/shared/Errors';

export interface ProcessedImageResult {
  imageUrl: string;
  thumbnailUrl: string;
  metadata: {
    format: string;
    sizeBytes: number;
    width?: number;
    height?: number;
    processedAt: string;
  };
}

export class ImageProcessingService {
  private readonly maxSizeBytes = 25 * 1024 * 1024; // 25MB max
  private readonly allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/pjpeg',
    'image/png',
    'image/x-png',
    'image/webp',
    'image/gif',
    'image/svg+xml'
  ];

  private getUploadDirectory(): string {
    const uploadDir = env.storage?.uploadDir || path.resolve(process.cwd(), 'data', 'uploads');
    try {
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
    } catch {
      // ignore
    }
    return uploadDir;
  }

  private async uploadToCloudinary(
    mimeType: string,
    base64Data: string,
    format: string,
    sizeBytes: number
  ): Promise<ProcessedImageResult> {
    const { cloudName, apiKey, apiSecret } = env.storage.cloudinary;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error('Cloudinary storage is enabled but its credentials are not fully configured.');
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = 'smartshule/students';
    const signedParameters = `folder=${folder}&timestamp=${timestamp}`;
    const signature = createHash('sha1')
      .update(`${signedParameters}${apiSecret}`)
      .digest('hex');
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
    const form = new FormData();
    form.append('file', `data:${mimeType};base64,${base64Data}`);
    form.append('api_key', apiKey);
    form.append('timestamp', timestamp);
    form.append('folder', folder);
    form.append('signature', signature);

    const response = await fetch(endpoint, { method: 'POST', body: form });
    const result = await response.json() as {
      secure_url?: string;
      width?: number;
      height?: number;
      bytes?: number;
      format?: string;
      error?: { message?: string };
    };

    if (!response.ok || !result.secure_url) {
      throw new Error(result.error?.message || `Cloudinary upload failed (HTTP ${response.status}).`);
    }

    const thumbnailUrl = result.secure_url.replace('/upload/', '/upload/c_fill,w_300,h_300/');
    return {
      imageUrl: result.secure_url,
      thumbnailUrl,
      metadata: {
        format: result.format || format,
        sizeBytes: result.bytes || sizeBytes,
        width: result.width,
        height: result.height,
        processedAt: new Date().toISOString()
      }
    };
  }

  /**
   * Process, validate, and optionally persist an image payload (Data URI, Base64, or URL)
   */
  public async processImage(
    imageDataOrUrl: string,
    filename = 'upload.jpg'
  ): Promise<ProcessedImageResult> {
    if (!imageDataOrUrl || typeof imageDataOrUrl !== 'string') {
      throw new ValidationError('Image data is required');
    }

    const trimmed = imageDataOrUrl.trim();

    // Case 1: Standard URL (HTTP/HTTPS) or already an upload path
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/uploads/')) {
      return {
        imageUrl: trimmed,
        thumbnailUrl: trimmed,
        metadata: {
          format: this.extractExtension(filename),
          sizeBytes: 150000,
          processedAt: new Date().toISOString()
        }
      };
    }

    let mimeType = 'image/jpeg';
    let base64Data = '';

    // Case 2: Base64 Data URI (e.g. data:image/png;base64,...)
    if (trimmed.startsWith('data:')) {
      const commaIndex = trimmed.indexOf(',');
      if (commaIndex === -1) {
        throw new ValidationError('Invalid base64 image data URI format');
      }

      const header = trimmed.substring(0, commaIndex);
      base64Data = trimmed.substring(commaIndex + 1).replace(/\s+/g, '');

      const mimeMatch = header.match(/^data:([^;]+)/i);
      if (mimeMatch) {
        mimeType = mimeMatch[1].toLowerCase();
      }

      if (!this.allowedMimeTypes.includes(mimeType) && !mimeType.startsWith('image/')) {
        throw new ValidationError(
          `Unsupported image format '${mimeType}'. Allowed formats: JPG, PNG, WEBP, GIF.`
        );
      }
    } else {
      // Case 3: Raw base64 string without data prefix
      base64Data = trimmed.replace(/\s+/g, '');
      const ext = this.extractExtension(filename);
      mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    }

    const sizeBytes = Math.round((base64Data.length * 3) / 4);
    if (sizeBytes > this.maxSizeBytes) {
      throw new ValidationError(
        `Image size exceeds maximum limit of 25MB (file is ${(sizeBytes / (1024 * 1024)).toFixed(2)}MB)`
      );
    }

    let format = mimeType.replace('image/', '').replace('x-', '').replace('+xml', '');
    if (format === 'pjpeg') format = 'jpeg';

    if (env.storage.provider === 'cloudinary') {
      return this.uploadToCloudinary(mimeType, base64Data, format, sizeBytes);
    }

    let imageUrl = `data:${mimeType};base64,${base64Data}`;
    let thumbnailUrl = imageUrl;

    // Persist file to local uploads directory for fast retrieval & static serving
    try {
      const uploadDir = this.getUploadDirectory();
      const ext = format === 'jpeg' ? 'jpg' : format;
      const cleanFileName = `img-${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${ext}`;
      const fullPath = path.join(uploadDir, cleanFileName);

      const buffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(fullPath, buffer);

      imageUrl = `/uploads/${cleanFileName}`;
      thumbnailUrl = `/uploads/${cleanFileName}`;
    } catch (diskErr) {
      // If disk write fails, graceful fallback keeps the data URI so user image is never lost
      console.warn('[ImageProcessingService] Could not write to disk, using data URI fallback:', diskErr);
    }

    return {
      imageUrl,
      thumbnailUrl,
      metadata: {
        format,
        sizeBytes,
        width: 800,
        height: 600,
        processedAt: new Date().toISOString()
      }
    };
  }

  private extractExtension(filename: string): string {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop()!.toLowerCase() : 'jpg';
  }
}
