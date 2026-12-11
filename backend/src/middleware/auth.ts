import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

export interface AuthUser {
  id: number;
  username: string;
  name: string;
  roleName: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ message: 'Authentication token required' });
      return;
    }

    const token = authHeader.slice(7);
    const payload = jwt.verify(token, env.jwtSecret) as { userId: number };

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
        userPermissions: {
          include: { permission: true },
        },
      },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ message: 'Account is inactive or not found' });
      return;
    }

    const permSet = new Set<string>(user.role.permissions.map((rp) => rp.permission.code));
    for (const up of user.userPermissions) {
      if (up.granted) {
        permSet.add(up.permission.code);
      } else {
        permSet.delete(up.permission.code);
      }
    }

    req.user = {
      id: user.id,
      username: user.username,
      name: user.name,
      roleName: user.role.name,
      permissions: Array.from(permSet),
    };

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    if (req.user.roleName === 'SUPER_ADMIN' || req.user.permissions.includes(permission)) {
      next();
      return;
    }
    res.status(403).json({ message: `Missing required permission: ${permission}` });
  };
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.roleName !== 'SUPER_ADMIN') {
    res.status(403).json({ message: 'Super Admin access required' });
    return;
  }
  next();
}
