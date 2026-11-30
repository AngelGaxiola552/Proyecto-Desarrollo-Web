const { z } = require('zod');

const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/)
    .regex(/[0-9]/)
    .optional(),
  // Foto de perfil: la imagen va dentro del texto en base64 (no es una URL externa).
  // null = quitar la foto. Máximo ~300 KB; el frontend la reduce a 256x256 antes de enviarla.
  avatar: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'La foto debe ser una imagen PNG, JPG o WEBP')
    .max(300000, 'La foto es demasiado grande')
    .nullable()
    .optional(),
});

const deleteMeSchema = z.object({
  password: z.string().min(1, 'La contraseña es obligatoria para eliminar la cuenta'),
});

const adminCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
  role: z.enum(['user', 'admin']).default('user'),
});

const adminUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/).optional(),
  role: z.enum(['user', 'admin']).optional(),
});

module.exports = { updateMeSchema, deleteMeSchema, adminCreateSchema, adminUpdateSchema };
