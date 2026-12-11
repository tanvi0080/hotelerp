import { Prisma } from '@prisma/client';

export type DocumentModule = 'WRK' | 'EXP' | 'CUST' | 'BILL' | 'ADV';

const MODULE_PAD_LENGTH: Record<DocumentModule, number> = {
  WRK: 4,
  EXP: 4,
  CUST: 4,
  BILL: 6,
  ADV: 6,
};

/**
 * Atomically increments and returns the next monthly sequential code:
 * - WRK / EXP / CUST: 0001-PREFIX-MM/'YY
 * - BILL / ADV: 000001-PREFIX-MM/'YY
 */
export async function generateDocumentCode(
  tx: Prisma.TransactionClient,
  module: DocumentModule,
  date: Date = new Date()
): Promise<string> {
  const month = date.getMonth() + 1;
  const year = date.getFullYear();

  const rows = await tx.$queryRaw<Array<{ last_seq: number }>>`
    INSERT INTO document_sequences (module, month, year, last_seq, updated_at)
    VALUES (${module}, ${month}, ${year}, 1, NOW())
    ON CONFLICT (module, month, year)
    DO UPDATE SET last_seq = document_sequences.last_seq + 1, updated_at = NOW()
    RETURNING last_seq
  `;

  const seq = rows[0]?.last_seq ?? 1;
  const padLen = MODULE_PAD_LENGTH[module];
  const seqStr = String(seq).padStart(padLen, '0');
  const mm = String(month).padStart(2, '0');
  const yy = String(year).slice(-2);

  return `${seqStr}-${module}-${mm}/'${yy}`;
}

export async function generateSequenceNumber(
  tx: Prisma.TransactionClient,
  prefix: 'ADV' | 'PROD' | 'FINAL',
  date: Date = new Date()
): Promise<string> {
  if (prefix === 'ADV') {
    return generateDocumentCode(tx, 'ADV', date);
  }
  if (prefix === 'PROD') {
    return generateDocumentCode(tx, 'BILL', date);
  }

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const datePart = `${yyyy}${mm}${dd}`;
  const fullPrefix = `${prefix}-${datePart}-`;

  const latest = await tx.finalInvoice.findFirst({
    where: { invoiceNumber: { startsWith: fullPrefix } },
    orderBy: { invoiceNumber: 'desc' },
    select: { invoiceNumber: true },
  });
  const lastCode = latest?.invoiceNumber ?? null;
  const lastSeq = lastCode ? parseInt(lastCode.split('-').pop() || '0', 10) : 0;
  const nextSeq = String(lastSeq + 1).padStart(4, '0');
  return `${fullPrefix}${nextSeq}`;
}
