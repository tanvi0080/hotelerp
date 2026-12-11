import { Prisma } from '@prisma/client';
import { generateDocumentCode } from './invoiceNumber';

export async function upsertCustomerWithCode(
  tx: Prisma.TransactionClient,
  data: {
    name: string;
    mobile: string;
    city?: string | null;
    address?: string | null;
    notes?: string | null;
  }
) {
  const existing = await tx.customer.findUnique({ where: { mobile: data.mobile } });
  if (existing) {
    return tx.customer.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
    });
  }

  const customerCode = await generateDocumentCode(tx, 'CUST');
  return tx.customer.create({
    data: {
      customerCode,
      name: data.name,
      mobile: data.mobile,
      city: data.city ?? null,
      address: data.address ?? null,
      notes: data.notes ?? null,
    },
  });
}
