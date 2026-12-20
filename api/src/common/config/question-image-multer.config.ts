import { memoryStorage } from 'multer';
import { BadRequestException } from '@nestjs/common';
import { Request } from 'express';

// Tipos aceitos para imagens de questões
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/webp',
  'image/gif',
];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB (maior que avatar para suportar imagens mais detalhadas)
export const questionImageMulterConfig = {
  storage: memoryStorage(),
  fileFilter: (req: Request, file: Express.Multer.File, callback) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return callback(
        new BadRequestException(
          'Tipo de arquivo inválido. Apenas JPEG, PNG, WEBP e GIF são permitidos',
        ),
        false,
      );
    }
    callback(null, true);
  },
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
};
