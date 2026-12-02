import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

const globalDb = globalThis as typeof globalThis & { votifyDb?: PrismaClient };
export const db = globalDb.votifyDb ?? new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, enableChannelBinding: true, max: 5, connectionTimeoutMillis: 5000 }),
});
if (process.env.NODE_ENV !== 'production') globalDb.votifyDb = db;
