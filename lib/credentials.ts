import { randomInt } from 'node:crypto';
import { z } from 'zod';

export const loginName = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,64}$/);
export const nimSchema = z.string().trim().regex(/^\d{5,32}$/);
export const passwordInput = z.string().min(1).refine(value => Buffer.byteLength(value) <= 72);
export const strongPassword = passwordInput.refine(value => value.length >= 12 && /\S/.test(value), 'Gunakan minimal 12 karakter.');
export const temporaryPin = () => String(randomInt(100_000_000_000, 1_000_000_000_000));
