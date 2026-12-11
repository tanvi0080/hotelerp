import { prisma } from '../config/prisma';
import { generateDocumentCode } from '../utils/invoiceNumber';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  await prisma.$connect();

  // Test Dec 2026 concurrent generation
  const dec2026 = new Date('2026-12-10T10:00:00Z');
  const jan2027 = new Date('2027-01-01T10:00:00Z');

  // Clean test counters for 2099 or run in rolled-back/clean test year, or test on 2027-01 & clean up
  await prisma.documentSequence.deleteMany({ where: { year: 2027, month: 1 } });

  const concurrentWrk = await Promise.all(
    Array.from({ length: 5 }, () =>
      prisma.$transaction((tx) => generateDocumentCode(tx, 'WRK', jan2027))
    )
  );
  console.log('Concurrent WRK (Jan 2027):', concurrentWrk);
  assert(new Set(concurrentWrk).size === 5, 'Duplicate WRK codes under concurrency!');
  assert(concurrentWrk.includes("0001-WRK-01/'27"), 'Expected 0001-WRK-01/\'27');
  assert(concurrentWrk.includes("0005-WRK-01/'27"), 'Expected 0005-WRK-01/\'27');

  const bill1 = await prisma.$transaction((tx) => generateDocumentCode(tx, 'BILL', jan2027));
  const adv1 = await prisma.$transaction((tx) => generateDocumentCode(tx, 'ADV', jan2027));
  const exp1 = await prisma.$transaction((tx) => generateDocumentCode(tx, 'EXP', jan2027));
  const cust1 = await prisma.$transaction((tx) => generateDocumentCode(tx, 'CUST', jan2027));

  console.log('Sample Jan 2027 codes:', { bill1, adv1, exp1, cust1 });
  assert(bill1 === "000001-BILL-01/'27", `Unexpected BILL: ${bill1}`);
  assert(adv1 === "000001-ADV-01/'27", `Unexpected ADV: ${adv1}`);
  assert(exp1 === "0001-EXP-01/'27", `Unexpected EXP: ${exp1}`);
  assert(cust1 === "0001-CUST-01/'27", `Unexpected CUST: ${cust1}`);

  // Verify Dec 2026 format
  const decTest = await prisma.$transaction((tx) => generateDocumentCode(tx, 'WRK', dec2026));
  console.log('Sample Dec 2026 WRK:', decTest);
  assert(/^\d{4}-WRK-12\/'26$/.test(decTest), `Unexpected Dec 2026 WRK format: ${decTest}`);

  // Clean up test counters
  await prisma.documentSequence.deleteMany({ where: { year: 2027, month: 1 } });
  await prisma.documentSequence.deleteMany({ where: { module: 'WRK', year: 2026, month: 12 } });

  console.log('ALL DOCUMENT NAMING SERIES TESTS PASSED!');
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
