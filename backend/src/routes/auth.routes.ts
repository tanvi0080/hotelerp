import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { createAuditLog } from '../utils/audit';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: 'Too many authentication attempts. Please try again later.' },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: 'Too many OTP requests. Please wait 15 minutes.' },
});

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

async function buildUserResponse(userId: number) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      role: {
        include: {
          permissions: { include: { permission: true } },
        },
      },
      userPermissions: { include: { permission: true } },
    },
  });

  const permSet = new Set<string>(user.role.permissions.map((rp) => rp.permission.code));
  for (const up of user.userPermissions) {
    if (up.granted) permSet.add(up.permission.code);
    else permSet.delete(up.permission.code);
  }

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    mobile: user.mobile,
    role: {
      id: user.role.id,
      name: user.role.name,
      description: user.role.description,
    },
    profileImage: user.profileImage,
    isActive: user.isActive,
    createdAt: user.createdAt,
    permissions: Array.from(permSet),
  };
}

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { username } });

    if (!user || !user.isActive) {
      throw new AppError('Invalid username or password', 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid username or password', 401);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await createAuditLog(prisma, {
      userId: user.id,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    const token = jwt.sign({ userId: user.id }, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });

    const profile = await buildUserResponse(user.id);
    res.json({ token, user: profile });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const profile = await buildUserResponse(req.user!.id);
    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

authRouter.put('/change-password', authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await createAuditLog(prisma, {
      userId: user.id,
      action: 'CHANGE_PASSWORD',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password/request-otp', otpLimiter, async (req, res, next) => {
  try {
    const { identifier } = z.object({ identifier: z.string().trim().min(3) }).parse(req.body);

    const user = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [{ email: identifier }, { mobile: identifier }],
      },
    });

    if (user) {
      // Invalidate prior unused OTPs
      await prisma.passwordResetOtp.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      const otpCode = String(crypto.randomInt(100000, 999999));
      const otpHash = await bcrypt.hash(otpCode, 10);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await prisma.passwordResetOtp.create({
        data: {
          userId: user.id,
          otpHash,
          expiresAt,
        },
      });

      await createAuditLog(prisma, {
        userId: user.id,
        action: 'REQUEST_PASSWORD_OTP',
        entityType: 'PasswordResetOtp',
        entityId: user.id,
        ipAddress: req.ip,
      });
      // Delivery hook (SMS/Email provider) would dispatch `otpCode` here without logging or returning it.
    }

    res.json({
      message: 'If a matching active account exists, a 6-digit OTP has been generated (valid for 10 minutes).',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password/verify-otp', otpLimiter, async (req, res, next) => {
  try {
    const { identifier, otp } = z
      .object({
        identifier: z.string().trim().min(3),
        otp: z.string().trim().length(6),
      })
      .parse(req.body);

    const user = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [{ email: identifier }, { mobile: identifier }],
      },
    });

    if (!user) {
      throw new AppError('Invalid or expired OTP', 400);
    }

    const otpRecord = await prisma.passwordResetOtp.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord || otpRecord.attempts >= 5) {
      throw new AppError('Invalid or expired OTP', 400);
    }

    const match = await bcrypt.compare(otp, otpRecord.otpHash);
    if (!match) {
      await prisma.passwordResetOtp.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AppError('Invalid or expired OTP', 400);
    }

    const resetToken = jwt.sign(
      { userId: user.id, otpId: otpRecord.id, purpose: 'PASSWORD_RESET' },
      env.jwtSecret,
      { expiresIn: '10m' }
    );

    res.json({ resetToken });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password/reset', otpLimiter, async (req, res, next) => {
  try {
    const { resetToken, newPassword } = z
      .object({
        resetToken: z.string().min(10),
        newPassword: z.string().min(8),
      })
      .parse(req.body);

    let payload: { userId: number; otpId: number; purpose: string };
    try {
      payload = jwt.verify(resetToken, env.jwtSecret) as {
        userId: number;
        otpId: number;
        purpose: string;
      };
    } catch {
      throw new AppError('Invalid or expired reset token', 400);
    }

    if (payload.purpose !== 'PASSWORD_RESET') {
      throw new AppError('Invalid reset token', 400);
    }

    const otpRecord = await prisma.passwordResetOtp.findUnique({
      where: { id: payload.otpId },
    });

    if (!otpRecord || otpRecord.usedAt || otpRecord.expiresAt <= new Date()) {
      throw new AppError('Reset token has already been used or expired', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: payload.userId },
        data: { passwordHash },
      });
      await tx.passwordResetOtp.update({
        where: { id: otpRecord.id },
        data: { usedAt: new Date() },
      });
      await createAuditLog(tx, {
        userId: payload.userId,
        action: 'RESET_PASSWORD_VIA_OTP',
        entityType: 'User',
        entityId: payload.userId,
        ipAddress: req.ip,
      });
    });

    res.json({ message: 'Password reset successful. Please sign in.' });
  } catch (err) {
    next(err);
  }
});
