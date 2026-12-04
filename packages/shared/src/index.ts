import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export const phoneGabonSchema = z.string().regex(/^(?:\+241|241|0)[0-9]{7,8}$/);
export const xafSchema = z.number().int().nonnegative();
