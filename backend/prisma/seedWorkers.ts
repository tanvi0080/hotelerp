import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminUser = await prisma.user.findFirst({ where: { isActive: true } });
  if (!adminUser) throw new Error('No active admin user found');

  const salaryCat = await prisma.expenseCategory.findUnique({ where: { slug: 'employee-salary' } });
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const workersData = [
    {
      workerCode: 'WRK-0001',
      name: 'Rameshbhai Patel',
      mobile: '9825011111',
      address: 'Nikol, Ahmedabad',
      joiningDate: new Date('2025-01-15T00:00:00.000Z'),
      department: 'Chef',
      salaryType: 'MONTHLY' as const,
      baseRate: 22000,
      isActive: true,
    },
    {
      workerCode: 'WRK-0002',
      name: 'Sureshbhai Thakor',
      mobile: '9825022222',
      address: 'Naroda, Ahmedabad',
      joiningDate: new Date('2025-03-01T00:00:00.000Z'),
      department: 'Waiter',
      salaryType: 'MONTHLY' as const,
      baseRate: 14000,
      isActive: true,
    },
    {
      workerCode: 'WRK-0003',
      name: 'Maheshbhai Joshi',
      mobile: '9825033333',
      address: 'Bapunagar, Ahmedabad',
      joiningDate: new Date('2024-06-01T00:00:00.000Z'),
      department: 'Owner',
      salaryType: 'MONTHLY' as const,
      baseRate: 35000,
      isActive: true,
    },
  ];

  const existingCount = await prisma.worker.count();
  const createdWorkers = [];
  for (let i = 0; i < workersData.length; i++) {
    const w = workersData[i];
    const existingByMobile = await prisma.worker.findUnique({ where: { mobile: w.mobile } });
    if (existingByMobile) {
      createdWorkers.push(existingByMobile);
      continue;
    }
    const latest = await prisma.worker.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
    const nextCode = `WRK-${String((latest?.id ?? existingCount) + 1).padStart(4, '0')}`;
    const worker = await prisma.worker.create({
      data: { ...w, workerCode: nextCode },
    });
    createdWorkers.push(worker);
  }

  // Add a pending Upad for Waiter (Sureshbhai) so it auto-fetches on Add Salary!
  const existingUpad = await prisma.workerUpad.findFirst({
    where: { workerId: createdWorkers[1].id, status: 'PENDING' },
  });
  if (!existingUpad) {
    await prisma.workerUpad.create({
      data: {
        workerId: createdWorkers[1].id,
        amount: 2000,
        upadDate: now,
        paymentMode: 'CASH',
        notes: 'Mid-month cash Upad',
        status: 'PENDING',
        createdById: adminUser.id,
      },
    });
  }

  // Add Paid salary for Chef (Rameshbhai) and Draft salary for Owner (Maheshbhai)
  const chefExistingSal = await prisma.workerSalary.findUnique({
    where: {
      workerId_salaryMonth_salaryYear: {
        workerId: createdWorkers[0].id,
        salaryMonth: month,
        salaryYear: year,
      },
    },
  });
  if (!chefExistingSal) {
    let expId: number | null = null;
    if (salaryCat) {
      const exp = await prisma.expense.create({
        data: {
          categoryId: salaryCat.id,
          title: `${month}/${year} Salary - ${createdWorkers[0].name}`,
          expenseDate: now,
          amount: 22500,
          paidAmount: 22500,
          pendingAmount: 0,
          paymentMethod: 'UPI',
          paidTo: createdWorkers[0].name,
          staffRole: createdWorkers[0].department,
          paymentStatus: 'PAID',
          createdById: adminUser.id,
        },
      });
      expId = exp.id;
    }
    await prisma.workerSalary.create({
      data: {
        workerId: createdWorkers[0].id,
        salaryMonth: month,
        salaryYear: year,
        salaryType: 'MONTHLY',
        baseRate: 22000,
        basicSalary: 22000,
        workingDays: 30,
        presentDays: 30,
        absentDays: 0,
        bonus: 500,
        grossSalary: 22500,
        advanceDeduction: 0,
        otherDeductions: 0,
        netSalary: 22500,
        paidAmount: 22500,
        remainingAmount: 0,
        paymentDate: now,
        paymentMode: 'UPI',
        paymentStatus: 'PAID',
        expenseId: expId,
        createdById: adminUser.id,
      },
    });
  }

  const ownerExistingSal = await prisma.workerSalary.findUnique({
    where: {
      workerId_salaryMonth_salaryYear: {
        workerId: createdWorkers[2].id,
        salaryMonth: month,
        salaryYear: year,
      },
    },
  });
  if (!ownerExistingSal) {
    await prisma.workerSalary.create({
      data: {
        workerId: createdWorkers[2].id,
        salaryMonth: month,
        salaryYear: year,
        salaryType: 'MONTHLY',
        baseRate: 35000,
        basicSalary: 35000,
        workingDays: 30,
        presentDays: 30,
        absentDays: 0,
        bonus: 0,
        grossSalary: 35000,
        advanceDeduction: 0,
        otherDeductions: 0,
        netSalary: 35000,
        paidAmount: 0,
        remainingAmount: 35000,
        paymentMode: 'BANK_TRANSFER',
        paymentStatus: 'DRAFT',
        remarks: 'Draft salary ready to convert to Paid',
        createdById: adminUser.id,
      },
    });
  }

  console.log('Seeded 3 workers (Chef, Waiter, Owner), 1 pending Upad (₹2,000), 1 Paid salary, and 1 Draft salary.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
