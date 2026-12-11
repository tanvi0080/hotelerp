import { Router } from 'express';
import { ExpensePaymentStatus, PaymentMethod, Prisma, SalaryType, UpadStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate, requirePermission } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { createAuditLog } from '../utils/audit';
import { generateDocumentCode } from '../utils/invoiceNumber';

export const workerRouter = Router();
workerRouter.use(authenticate);
workerRouter.use(requirePermission('EXPENSE_MANAGE'));

function calculateSalaryServerSide(input: {
  salaryType: SalaryType;
  baseRate: number;
  workingDays: number;
  presentDays: number;
  bonus: number;
  upadDeduction: number;
  otherDeductions: number;
  paidAmount: number;
  saveAsDraft?: boolean;
}) {
  let basicSalary = input.baseRate;
  if (input.salaryType === 'MONTHLY') {
    if (input.workingDays > 0 && input.presentDays < input.workingDays) {
      basicSalary = (input.baseRate / input.workingDays) * input.presentDays;
    } else {
      basicSalary = input.baseRate;
    }
  } else {
    basicSalary = input.baseRate * input.presentDays;
  }

  basicSalary = Number(basicSalary.toFixed(2));
  const grossSalary = Number((basicSalary + input.bonus).toFixed(2));
  const netSalary = Number(
    Math.max(0, grossSalary - input.upadDeduction - input.otherDeductions).toFixed(2)
  );
  const paidAmount = input.saveAsDraft
    ? 0
    : Number(Math.min(Math.max(0, input.paidAmount), netSalary).toFixed(2));
  const remainingAmount = Number(Math.max(0, netSalary - paidAmount).toFixed(2));

  let paymentStatus: ExpensePaymentStatus = 'PENDING';
  if (input.saveAsDraft) paymentStatus = 'DRAFT';
  else if (remainingAmount === 0 && netSalary > 0) paymentStatus = 'PAID';
  else if (paidAmount > 0) paymentStatus = 'PARTIALLY_PAID';

  return {
    basicSalary,
    grossSalary,
    netSalary,
    paidAmount,
    remainingAmount,
    paymentStatus,
  };
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

workerRouter.get('/summary', async (_req, res, next) => {
  try {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    const [totalWorkers, activeWorkers, currentMonthSalaries, allSalaries] = await Promise.all([
      prisma.worker.count(),
      prisma.worker.count({ where: { isActive: true } }),
      prisma.workerSalary.aggregate({
        where: { salaryMonth: currentMonth, salaryYear: currentYear, paymentStatus: { not: 'DRAFT' } },
        _sum: { netSalary: true },
      }),
      prisma.workerSalary.aggregate({
        where: { paymentStatus: { not: 'DRAFT' } },
        _sum: { remainingAmount: true, paidAmount: true },
      }),
    ]);

    res.json({
      summary: {
        totalWorkers,
        activeWorkers,
        inactiveWorkers: totalWorkers - activeWorkers,
        currentMonthTotalSalary: Number(currentMonthSalaries._sum.netSalary ?? 0),
        pendingSalary: Number(allSalaries._sum.remainingAmount ?? 0),
        totalSalaryPaid: Number(allSalaries._sum.paidAmount ?? 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/salaries/list', async (req, res, next) => {
  try {
    const salaryMonth = req.query.month ? Number(req.query.month) : undefined;
    const salaryYear = req.query.year ? Number(req.query.year) : undefined;
    const workerId = req.query.workerId ? Number(req.query.workerId) : undefined;
    const status =
      typeof req.query.status === 'string' && req.query.status !== 'ALL'
        ? (req.query.status as ExpensePaymentStatus)
        : undefined;

    const salaries = await prisma.workerSalary.findMany({
      where: {
        ...(salaryMonth ? { salaryMonth } : {}),
        ...(salaryYear ? { salaryYear } : {}),
        ...(workerId ? { workerId } : {}),
        ...(status ? { paymentStatus: status } : {}),
      },
      include: {
        worker: {
          select: { id: true, workerCode: true, name: true, department: true, designation: true },
        },
      },
      orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });

    res.json({ salaries });
  } catch (err) {
    next(err);
  }
});

// Upad (Worker Advance) routes
workerRouter.get('/upad/list', async (req, res, next) => {
  try {
    const workerId = req.query.workerId ? Number(req.query.workerId) : undefined;
    const status =
      typeof req.query.status === 'string' && req.query.status !== 'ALL'
        ? (req.query.status as UpadStatus)
        : undefined;

    const upads = await prisma.workerUpad.findMany({
      where: {
        ...(workerId ? { workerId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        worker: {
          select: { id: true, workerCode: true, name: true, department: true },
        },
      },
      orderBy: [{ upadDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
    res.json({ upads });
  } catch (err) {
    next(err);
  }
});

workerRouter.post('/upad', async (req, res, next) => {
  try {
    const data = z
      .object({
        workerId: z.coerce.number().int().positive(),
        amount: z.coerce.number().positive(),
        upadDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        paymentMode: z.nativeEnum(PaymentMethod).default('CASH'),
        notes: z.string().trim().optional().nullable(),
      })
      .parse(req.body);

    const upad = await prisma.$transaction(async (tx) => {
      const worker = await tx.worker.findUniqueOrThrow({ where: { id: data.workerId } });
      const created = await tx.workerUpad.create({
        data: {
          workerId: worker.id,
          amount: data.amount,
          upadDate: new Date(`${data.upadDate}T00:00:00.000Z`),
          paymentMode: data.paymentMode,
          notes: data.notes ?? null,
          status: 'PENDING',
          createdById: req.user!.id,
        },
        include: {
          worker: { select: { id: true, workerCode: true, name: true, department: true } },
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CREATE_WORKER_UPAD',
        entityType: 'WorkerUpad',
        entityId: created.id,
        details: { workerId: worker.id, workerCode: worker.workerCode, amount: data.amount },
      });

      return created;
    });

    res.status(201).json({ upad });
  } catch (err) {
    next(err);
  }
});

workerRouter.post('/upad/:upadId/cancel', async (req, res, next) => {
  try {
    const upadId = Number(req.params.upadId);
    const existing = await prisma.workerUpad.findUniqueOrThrow({ where: { id: upadId } });
    if (existing.status === 'SETTLED') {
      throw new AppError('Settled Upad cannot be cancelled', 400);
    }
    const upad = await prisma.workerUpad.update({
      where: { id: upadId },
      data: { status: 'CANCELLED' },
    });
    res.json({ upad });
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const department =
      typeof req.query.department === 'string' && req.query.department !== 'ALL'
        ? req.query.department
        : undefined;
    const salaryType =
      typeof req.query.salaryType === 'string' && req.query.salaryType !== 'ALL'
        ? (req.query.salaryType as SalaryType)
        : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const where: Prisma.WorkerWhereInput = {
      ...(department ? { department } : {}),
      ...(salaryType ? { salaryType } : {}),
      ...(status === 'active' ? { isActive: true } : status === 'inactive' ? { isActive: false } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { workerCode: { contains: search, mode: 'insensitive' } },
              { mobile: { contains: search, mode: 'insensitive' } },
              { department: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const workers = await prisma.worker.findMany({
      where,
      include: {
        _count: { select: { salaries: true } },
        salaries: {
          orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }],
          take: 1,
        },
      },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({ workers });
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/:id/pending-upad', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const upads = await prisma.workerUpad.findMany({
      where: { workerId: id, status: 'PENDING' },
      orderBy: { upadDate: 'asc' },
    });
    const pendingUpadTotal = upads.reduce((s, u) => s + Number(u.amount), 0);
    res.json({ pendingUpadTotal: Number(pendingUpadTotal.toFixed(2)), upads });
  } catch (err) {
    next(err);
  }
});

workerRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const worker = await prisma.worker.findUniqueOrThrow({
      where: { id },
      include: {
        salaries: {
          orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }],
        },
        upads: {
          orderBy: [{ upadDate: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    const totalPresentDays = worker.salaries.reduce((s, r) => s + Number(r.presentDays), 0);
    const totalAbsentDays = worker.salaries.reduce((s, r) => s + Number(r.absentDays), 0);
    const totalOvertimeHours = worker.salaries.reduce((s, r) => s + Number(r.overtimeHours), 0);
    const totalAdvanceDeducted = worker.salaries.reduce((s, r) => s + Number(r.advanceDeduction), 0);
    const pendingUpad = worker.upads
      .filter((u) => u.status === 'PENDING')
      .reduce((s, u) => s + Number(u.amount), 0);
    const totalPaid = worker.salaries.reduce((s, r) => s + Number(r.paidAmount), 0);
    const totalPending = worker.salaries.reduce((s, r) => s + Number(r.remainingAmount), 0);

    res.json({
      worker,
      attendanceSummary: {
        recordsCount: worker.salaries.length,
        totalPresentDays,
        totalAbsentDays,
        totalOvertimeHours,
      },
      advanceSummary: {
        totalAdvanceDeducted,
        pendingUpad,
        totalPaid,
        totalPending,
      },
    });
  } catch (err) {
    next(err);
  }
});

const workerSchema = z.object({
  name: z.string().trim().min(1, 'Worker name is required'),
  mobile: z.string().trim().min(8, 'Valid mobile number is required'),
  address: z.string().trim().optional().nullable(),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  department: z.string().trim().min(1, 'Department is required'),
  designation: z.string().trim().optional().nullable(),
  salaryType: z.nativeEnum(SalaryType).default('MONTHLY'),
  baseRate: z.coerce.number().min(0),
  bankDetails: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
  notes: z.string().trim().optional().nullable(),
});

workerRouter.post('/', async (req, res, next) => {
  try {
    const data = workerSchema.parse(req.body);

    const worker = await prisma.$transaction(async (tx) => {
      const workerCode = await generateDocumentCode(tx, 'WRK');

      const created = await tx.worker.create({
        data: {
          workerCode,
          name: data.name,
          mobile: data.mobile,
          address: data.address ?? null,
          joiningDate: new Date(`${data.joiningDate}T00:00:00.000Z`),
          department: data.department,
          designation: data.designation ?? null,
          salaryType: data.salaryType,
          baseRate: data.baseRate,
          bankDetails: data.bankDetails ?? null,
          isActive: data.isActive,
          notes: data.notes ?? null,
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CREATE_WORKER',
        entityType: 'Worker',
        entityId: created.id,
        details: { workerCode, name: created.name, department: created.department },
      });

      return created;
    });

    res.status(201).json({ worker });
  } catch (err) {
    next(err);
  }
});

workerRouter.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = workerSchema.parse(req.body);

    const worker = await prisma.$transaction(async (tx) => {
      const updated = await tx.worker.update({
        where: { id },
        data: {
          name: data.name,
          mobile: data.mobile,
          address: data.address ?? null,
          joiningDate: new Date(`${data.joiningDate}T00:00:00.000Z`),
          department: data.department,
          designation: data.designation ?? null,
          salaryType: data.salaryType,
          baseRate: data.baseRate,
          bankDetails: data.bankDetails ?? null,
          isActive: data.isActive,
          notes: data.notes ?? null,
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'UPDATE_WORKER',
        entityType: 'Worker',
        entityId: id,
        details: { name: updated.name, department: updated.department, salaryType: updated.salaryType },
      });

      return updated;
    });

    res.json({ worker });
  } catch (err) {
    next(err);
  }
});

workerRouter.patch('/:id/toggle', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.worker.findUniqueOrThrow({ where: { id } });
    const worker = await prisma.worker.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });
    await createAuditLog(prisma, {
      userId: req.user!.id,
      action: worker.isActive ? 'ACTIVATE_WORKER' : 'DEACTIVATE_WORKER',
      entityType: 'Worker',
      entityId: id,
    });
    res.json({ worker });
  } catch (err) {
    next(err);
  }
});

const salarySchema = z.object({
  workerId: z.coerce.number().int().positive(),
  salaryMonth: z.coerce.number().int().min(1).max(12),
  salaryYear: z.coerce.number().int().min(2020).max(2100),
  workingDays: z.coerce.number().int().min(1).max(31).default(30),
  presentDays: z.coerce.number().min(0).default(30),
  absentDays: z.coerce.number().min(0).default(0),
  bonus: z.coerce.number().min(0).default(0),
  upadDeduction: z.coerce.number().min(0).default(0),
  otherDeductions: z.coerce.number().min(0).default(0),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  paymentMode: z.nativeEnum(PaymentMethod).default('CASH'),
  remarks: z.string().trim().optional().nullable(),
  saveAsDraft: z.boolean().default(false),
});

workerRouter.post('/salaries', async (req, res, next) => {
  try {
    const data = salarySchema.parse(req.body);

    const salary = await prisma.$transaction(async (tx) => {
      const worker = await tx.worker.findUniqueOrThrow({ where: { id: data.workerId } });

      const existing = await tx.workerSalary.findUnique({
        where: {
          workerId_salaryMonth_salaryYear: {
            workerId: data.workerId,
            salaryMonth: data.salaryMonth,
            salaryYear: data.salaryYear,
          },
        },
      });
      if (existing) {
        throw new AppError(
          `Salary record already exists for ${worker.name} for ${MONTH_NAMES[data.salaryMonth - 1]} ${data.salaryYear}`,
          409
        );
      }

      const calc = calculateSalaryServerSide({
        salaryType: worker.salaryType,
        baseRate: Number(worker.baseRate),
        workingDays: data.workingDays,
        presentDays: data.presentDays,
        bonus: data.bonus,
        upadDeduction: data.upadDeduction,
        otherDeductions: data.otherDeductions,
        paidAmount: data.paidAmount,
        saveAsDraft: data.saveAsDraft,
      });

      const salaryCat = await tx.expenseCategory.findUnique({ where: { slug: 'employee-salary' } });
      const expDate = data.paymentDate
        ? new Date(`${data.paymentDate}T00:00:00.000Z`)
        : new Date();

      let expenseId: number | null = null;
      if (salaryCat && !data.saveAsDraft) {
        const expCode = await generateDocumentCode(tx, 'EXP');
        const exp = await tx.expense.create({
          data: {
            expenseCode: expCode,
            categoryId: salaryCat.id,
            title: `${MONTH_NAMES[data.salaryMonth - 1]} ${data.salaryYear} Salary - ${worker.name}`,
            expenseDate: expDate,
            amount: calc.netSalary,
            paidAmount: calc.paidAmount,
            pendingAmount: calc.remainingAmount,
            paymentMethod: data.paymentMode,
            paidTo: worker.name,
            staffRole: worker.department,
            description: data.remarks ?? null,
            paymentStatus: calc.paymentStatus,
            createdById: req.user!.id,
          },
        });
        expenseId = exp.id;
      }

      const created = await tx.workerSalary.create({
        data: {
          workerId: worker.id,
          salaryMonth: data.salaryMonth,
          salaryYear: data.salaryYear,
          salaryType: worker.salaryType,
          baseRate: Number(worker.baseRate),
          basicSalary: calc.basicSalary,
          workingDays: data.workingDays,
          presentDays: data.presentDays,
          absentDays: data.absentDays,
          overtimeHours: 0,
          overtimeAmount: 0,
          bonus: data.bonus,
          grossSalary: calc.grossSalary,
          advanceDeduction: data.upadDeduction,
          otherDeductions: data.otherDeductions,
          netSalary: calc.netSalary,
          paidAmount: calc.paidAmount,
          remainingAmount: calc.remainingAmount,
          paymentDate: data.paymentDate ? new Date(`${data.paymentDate}T00:00:00.000Z`) : null,
          paymentMode: data.paymentMode,
          paymentStatus: calc.paymentStatus,
          remarks: data.remarks ?? null,
          expenseId,
          createdById: req.user!.id,
        },
        include: {
          worker: {
            select: { id: true, workerCode: true, name: true, department: true, designation: true },
          },
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: data.saveAsDraft ? 'CREATE_WORKER_SALARY_DRAFT' : 'CREATE_WORKER_SALARY',
        entityType: 'WorkerSalary',
        entityId: created.id,
        details: {
          workerId: worker.id,
          workerCode: worker.workerCode,
          period: `${data.salaryMonth}/${data.salaryYear}`,
          netSalary: calc.netSalary,
          paidAmount: calc.paidAmount,
          status: calc.paymentStatus,
        },
      });

      if (!data.saveAsDraft && data.upadDeduction > 0) {
        await tx.workerUpad.updateMany({
          where: { workerId: worker.id, status: 'PENDING' },
          data: { status: 'SETTLED', settledSalaryId: created.id },
        });
      }

      return created;
    });

    res.status(201).json({ salary });
  } catch (err) {
    next(err);
  }
});

workerRouter.put('/salaries/:salaryId', async (req, res, next) => {
  try {
    const salaryId = Number(req.params.salaryId);
    const data = salarySchema.parse(req.body);

    const salary = await prisma.$transaction(async (tx) => {
      const existing = await tx.workerSalary.findUniqueOrThrow({ where: { id: salaryId } });
      if (existing.paymentStatus === 'PAID') {
        throw new AppError('Paid salary records cannot be edited', 400);
      }
      const worker = await tx.worker.findUniqueOrThrow({ where: { id: data.workerId } });

      const calc = calculateSalaryServerSide({
        salaryType: worker.salaryType,
        baseRate: Number(worker.baseRate),
        workingDays: data.workingDays,
        presentDays: data.presentDays,
        bonus: data.bonus,
        upadDeduction: data.upadDeduction,
        otherDeductions: data.otherDeductions,
        paidAmount: data.paidAmount,
        saveAsDraft: data.saveAsDraft,
      });

      let expenseId = existing.expenseId;
      if (!data.saveAsDraft) {
        if (expenseId) {
          await tx.expense.update({
            where: { id: expenseId },
            data: {
              amount: calc.netSalary,
              paidAmount: calc.paidAmount,
              pendingAmount: calc.remainingAmount,
              paymentMethod: data.paymentMode,
              paymentStatus: calc.paymentStatus,
              description: data.remarks ?? null,
              ...(data.paymentDate
                ? { expenseDate: new Date(`${data.paymentDate}T00:00:00.000Z`) }
                : {}),
            },
          });
        } else {
          const salaryCat = await tx.expenseCategory.findUnique({ where: { slug: 'employee-salary' } });
          if (salaryCat) {
            const expCode = await generateDocumentCode(tx, 'EXP');
            const exp = await tx.expense.create({
              data: {
                expenseCode: expCode,
                categoryId: salaryCat.id,
                title: `${MONTH_NAMES[data.salaryMonth - 1]} ${data.salaryYear} Salary - ${worker.name}`,
                expenseDate: data.paymentDate
                  ? new Date(`${data.paymentDate}T00:00:00.000Z`)
                  : new Date(),
                amount: calc.netSalary,
                paidAmount: calc.paidAmount,
                pendingAmount: calc.remainingAmount,
                paymentMethod: data.paymentMode,
                paidTo: worker.name,
                staffRole: worker.department,
                description: data.remarks ?? null,
                paymentStatus: calc.paymentStatus,
                createdById: req.user!.id,
              },
            });
            expenseId = exp.id;
          }
        }
      }

      const updated = await tx.workerSalary.update({
        where: { id: salaryId },
        data: {
          workingDays: data.workingDays,
          presentDays: data.presentDays,
          absentDays: data.absentDays,
          overtimeHours: 0,
          overtimeAmount: 0,
          bonus: data.bonus,
          basicSalary: calc.basicSalary,
          grossSalary: calc.grossSalary,
          advanceDeduction: data.upadDeduction,
          otherDeductions: data.otherDeductions,
          netSalary: calc.netSalary,
          paidAmount: calc.paidAmount,
          remainingAmount: calc.remainingAmount,
          paymentDate: data.paymentDate ? new Date(`${data.paymentDate}T00:00:00.000Z`) : null,
          paymentMode: data.paymentMode,
          paymentStatus: calc.paymentStatus,
          remarks: data.remarks ?? null,
          expenseId,
        },
        include: {
          worker: {
            select: { id: true, workerCode: true, name: true, department: true, designation: true },
          },
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'UPDATE_WORKER_SALARY',
        entityType: 'WorkerSalary',
        entityId: salaryId,
        details: { netSalary: calc.netSalary, paidAmount: calc.paidAmount, status: calc.paymentStatus },
      });

      if (!data.saveAsDraft && data.upadDeduction > 0) {
        await tx.workerUpad.updateMany({
          where: { workerId: worker.id, status: 'PENDING' },
          data: { status: 'SETTLED', settledSalaryId: salaryId },
        });
      }

      return updated;
    });

    res.json({ salary });
  } catch (err) {
    next(err);
  }
});

workerRouter.post('/salaries/:salaryId/convert-to-paid', async (req, res, next) => {
  try {
    const salaryId = Number(req.params.salaryId);
    const { paymentMethod, paymentDate } = z
      .object({
        paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
        paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
      .parse(req.body ?? {});

    const salary = await prisma.$transaction(async (tx) => {
      const existing = await tx.workerSalary.findUniqueOrThrow({
        where: { id: salaryId },
        include: { worker: true },
      });
      const net = Number(existing.netSalary);
      const pDate = paymentDate ? new Date(`${paymentDate}T00:00:00.000Z`) : new Date();

      let expenseId = existing.expenseId;
      if (expenseId) {
        await tx.expense.update({
          where: { id: expenseId },
          data: {
            paidAmount: net,
            pendingAmount: 0,
            paymentStatus: 'PAID',
            paymentMethod,
            expenseDate: pDate,
          },
        });
      } else {
        const salaryCat = await tx.expenseCategory.findUnique({ where: { slug: 'employee-salary' } });
        if (salaryCat) {
          const expCode = await generateDocumentCode(tx, 'EXP');
          const exp = await tx.expense.create({
            data: {
              expenseCode: expCode,
              categoryId: salaryCat.id,
              title: `${MONTH_NAMES[existing.salaryMonth - 1]} ${existing.salaryYear} Salary - ${existing.worker.name}`,
              expenseDate: pDate,
              amount: net,
              paidAmount: net,
              pendingAmount: 0,
              paymentMethod,
              paidTo: existing.worker.name,
              staffRole: existing.worker.department,
              description: existing.remarks ?? null,
              paymentStatus: 'PAID',
              createdById: req.user!.id,
            },
          });
          expenseId = exp.id;
        }
      }

      const updated = await tx.workerSalary.update({
        where: { id: salaryId },
        data: {
          paidAmount: net,
          remainingAmount: 0,
          paymentStatus: 'PAID',
          paymentMode: paymentMethod,
          paymentDate: pDate,
          expenseId,
        },
        include: {
          worker: {
            select: { id: true, workerCode: true, name: true, department: true, designation: true },
          },
        },
      });

      if (Number(existing.advanceDeduction) > 0) {
        await tx.workerUpad.updateMany({
          where: { workerId: existing.workerId, status: 'PENDING' },
          data: { status: 'SETTLED', settledSalaryId: salaryId },
        });
      }

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'CONVERT_DRAFT_SALARY_TO_PAID',
        entityType: 'WorkerSalary',
        entityId: salaryId,
        details: { netSalary: net, paymentMethod },
      });

      return updated;
    });

    res.json({ salary });
  } catch (err) {
    next(err);
  }
});

workerRouter.post('/salaries/:salaryId/pay', async (req, res, next) => {
  try {
    const salaryId = Number(req.params.salaryId);
    const { amount, paymentMethod, paymentDate } = z
      .object({
        amount: z.coerce.number().positive(),
        paymentMethod: z.nativeEnum(PaymentMethod).default('CASH'),
        paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
      .parse(req.body);

    const salary = await prisma.$transaction(async (tx) => {
      const existing = await tx.workerSalary.findUniqueOrThrow({ where: { id: salaryId } });
      const remaining = Number(existing.remainingAmount);
      if (amount > remaining) {
        throw new AppError(`Payment exceeds pending salary of ₹${remaining}`, 400);
      }

      const newPaid = Number((Number(existing.paidAmount) + amount).toFixed(2));
      const newRemaining = Number(Math.max(0, Number(existing.netSalary) - newPaid).toFixed(2));
      const newStatus: ExpensePaymentStatus = newRemaining === 0 ? 'PAID' : 'PARTIALLY_PAID';
      const pDate = paymentDate ? new Date(`${paymentDate}T00:00:00.000Z`) : new Date();

      if (existing.expenseId) {
        await tx.expense.update({
          where: { id: existing.expenseId },
          data: {
            paidAmount: newPaid,
            pendingAmount: newRemaining,
            paymentStatus: newStatus,
            paymentMethod,
          },
        });
      }

      const updated = await tx.workerSalary.update({
        where: { id: salaryId },
        data: {
          paidAmount: newPaid,
          remainingAmount: newRemaining,
          paymentStatus: newStatus,
          paymentMode: paymentMethod,
          paymentDate: pDate,
        },
        include: {
          worker: {
            select: { id: true, workerCode: true, name: true, department: true, designation: true },
          },
        },
      });

      await createAuditLog(tx, {
        userId: req.user!.id,
        action: 'PAY_WORKER_SALARY',
        entityType: 'WorkerSalary',
        entityId: salaryId,
        details: { amount, paymentMethod, newRemaining },
      });

      return updated;
    });

    res.json({ salary });
  } catch (err) {
    next(err);
  }
});
