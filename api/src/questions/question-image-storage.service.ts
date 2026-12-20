import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

@Injectable()
export class QuestionImageStorageService {
  constructor(private readonly config: ConfigService) {}

  async upload(file: Express.Multer.File) {
    const extension = extensions[file?.mimetype];
    if (!extension || !file.buffer?.length) {
      throw new BadRequestException('Imagem inválida.');
    }
    const url = this.config.get<string>('storage.supabaseUrl')?.trim();
    const key = this.config.get<string>('storage.serviceRoleKey')?.trim();
    if (!url || !key) {
      throw new InternalServerErrorException('Armazenamento de imagens indisponível.');
    }
    const client = createClient(url.replace(/\/+$/, ''), key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const bucket = 'question-images';
    const { data: existing } = await client.storage.getBucket(bucket);
    if (!existing) {
      const { error } = await client.storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: 10 * 1024 * 1024,
        allowedMimeTypes: Object.keys(extensions),
      });
      if (error && !(await client.storage.getBucket(bucket)).data) {
        throw new InternalServerErrorException('Não foi possível preparar o armazenamento.');
      }
    }
    const path = `${randomUUID()}.${extension}`;
    const { error } = await client.storage.from(bucket).upload(path, file.buffer, {
      contentType: file.mimetype,
      cacheControl: '3600',
    });
    if (error) {
      throw new InternalServerErrorException('Não foi possível armazenar a imagem.');
    }
    return { imageUrl: client.storage.from(bucket).getPublicUrl(path).data.publicUrl };
  }
}
