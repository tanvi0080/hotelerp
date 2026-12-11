import { Prisma, PrismaClient } from '@prisma/client';

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function createAuditLog(
  db: DbClient,
  params: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: number | null;
    details?: Record<string, unknown>;
    ipAddress?: string;
  }
) {
  await db.auditLog.create({
    data: {
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      details: params.details ? (params.details as Prisma.InputJsonValue) : undefined,
      ipAddress: params.ipAddress,
    },
  });
}
