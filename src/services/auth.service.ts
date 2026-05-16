import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';

export const authService = {
  /**
   * Admin / owner creates employee account.
   */
  createEmployee: async (payload: {
    name: string;
    email: string;
    phone?: string;
    employeeCode: string;
    department?: string;
    shiftId?: string;
    role?: 'employee' | 'admin';
    password: string;
  }) => {
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: payload.email }, ...(payload.phone ? [{ phone: payload.phone }] : [])] },
    });
    if (existing) throw new Error('User with this email or phone already exists');

    const passwordHash = await bcrypt.hash(payload.password, 12);
    const user = await prisma.user.create({
      data: {
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        passwordHash,
        role: payload.role || 'employee',
        employeeProfile: {
          create: {
            employeeCode: payload.employeeCode,
            department: payload.department,
            shiftId: payload.shiftId,
          },
        },
      },
      include: { employeeProfile: true },
    });

    return { id: user.id, name: user.name, email: user.email, role: user.role };
  },

  /**
   * Standard email/password login (works for admin, owner, employee).
   */
  login: async ({ email, password }: { email: string; password: string }) => {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { employeeProfile: { include: { shift: true } } },
    });

    if (!user || user.status === 'inactive') throw new Error('Invalid credentials');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new Error('Invalid credentials');

    const payload = { id: user.id, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        employeeProfile: user.employeeProfile,
      },
    };
  },

  refreshToken: async (token: string) => {
    const payload = verifyRefreshToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user || user.status === 'inactive') throw new Error('User not found or inactive');

    const newPayload = { id: user.id, role: user.role };
    return {
      accessToken: signAccessToken(newPayload),
      refreshToken: signRefreshToken(newPayload),
    };
  },

  me: async (userId: string) => {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        employeeProfile: {
          include: { shift: true },
        },
      },
    });
  },

  changePassword: async (userId: string, oldPassword: string, newPassword: string) => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User not found');
    const valid = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!valid) throw new Error('Current password is incorrect');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    return { message: 'Password updated successfully' };
  },
};
