import { prisma } from '../config/prisma';

export const leaveService = {

  // ─── Employee: Apply for leave ────────────────────────────────────────────
  applyLeave: async (userId: string, payload: {
    leaveType: 'sick' | 'lop';
    startDate: string;
    endDate: string;
    reason?: string;
  }) => {
    const start = new Date(payload.startDate);
    const end = new Date(payload.endDate);

    if (end < start) throw new Error('End date cannot be before start date');

    // Calculate total working days (exclude weekends)
    let totalDays = 0;
    const cur = new Date(start);
    while (cur <= end) {
      const day = cur.getDay();
      if (day !== 0 && day !== 6) totalDays++;
      cur.setDate(cur.getDate() + 1);
    }
    if (totalDays === 0) throw new Error('Selected dates fall on weekends only');

    // Check for overlapping pending/approved leaves
    const overlap = await prisma.leave.findFirst({
      where: {
        userId,
        status: { in: ['pending', 'approved'] },
        OR: [
          { startDate: { lte: end }, endDate: { gte: start } },
        ],
      },
    });
    if (overlap) throw new Error('You already have a leave request overlapping these dates');

    return prisma.leave.create({
      data: {
        userId,
        leaveType: payload.leaveType,
        startDate: start,
        endDate: end,
        totalDays,
        reason: payload.reason,
        status: 'pending',
      },
      include: { user: { select: { name: true, email: true } } },
    });
  },

  // ─── Employee: Get my leaves ──────────────────────────────────────────────
  getMyLeaves: async (userId: string, year?: number) => {
    const y = year ?? new Date().getFullYear();
    return prisma.leave.findMany({
      where: {
        userId,
        startDate: {
          gte: new Date(`${y}-01-01`),
          lte: new Date(`${y}-12-31`),
        },
      },
      include: {
        reviewedBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  // ─── Employee: Cancel a pending leave ────────────────────────────────────
  cancelLeave: async (leaveId: string, userId: string) => {
    const leave = await prisma.leave.findUnique({ where: { id: leaveId } });
    if (!leave) throw new Error('Leave not found');
    if (leave.userId !== userId) throw new Error('Not authorized');
    if (leave.status !== 'pending') throw new Error('Only pending leaves can be cancelled');

    return prisma.leave.update({
      where: { id: leaveId },
      data: { status: 'cancelled' },
    });
  },

  // ─── Admin: Get all leave requests ───────────────────────────────────────
  getAllLeaves: async (filters?: {
    status?: string;
    userId?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    return prisma.leave.findMany({
      where: {
        ...(filters?.status && filters.status !== 'all' && { status: filters.status as any }),
        ...(filters?.userId && { userId: filters.userId }),
        ...(filters?.startDate && { startDate: { gte: new Date(filters.startDate) } }),
        ...(filters?.endDate && { endDate: { lte: new Date(filters.endDate) } }),
      },
      include: {
        user: {
          select: {
            id: true, name: true, email: true,
            employeeProfile: { select: { employeeCode: true, department: true } },
          },
        },
        reviewedBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  // ─── Admin: Approve or reject leave ──────────────────────────────────────
  reviewLeave: async (leaveId: string, adminId: string, action: 'approved' | 'rejected', reviewNote?: string) => {
    const leave = await prisma.leave.findUnique({ where: { id: leaveId } });
    if (!leave) throw new Error('Leave not found');
    if (leave.status !== 'pending') throw new Error('Leave is no longer pending');

    return prisma.leave.update({
      where: { id: leaveId },
      data: {
        status: action,
        reviewedById: adminId,
        reviewNote,
        reviewedAt: new Date(),
      },
      include: {
        user: { select: { name: true, email: true } },
        reviewedBy: { select: { name: true } },
      },
    });
  },

  // ─── Leave summary (for dashboard) ───────────────────────────────────────
  getLeaveSummary: async (userId: string, year?: number) => {
    const y = year ?? new Date().getFullYear();
    const leaves = await prisma.leave.findMany({
      where: {
        userId,
        status: 'approved',
        startDate: { gte: new Date(`${y}-01-01`), lte: new Date(`${y}-12-31`) },
      },
    });

    const sick = leaves.filter(l => l.leaveType === 'sick').reduce((s, l) => s + l.totalDays, 0);
    const lop = leaves.filter(l => l.leaveType === 'lop').reduce((s, l) => s + l.totalDays, 0);
    const pending = await prisma.leave.count({ where: { userId, status: 'pending' } });

    return { sick, lop, total: sick + lop, pending, year: y };
  },

  // ─── Public Holidays ─────────────────────────────────────────────────────
  getHolidays: async (year?: number) => {
    const y = year ?? new Date().getFullYear();
    return prisma.publicHoliday.findMany({
      where: {
        date: {
          gte: new Date(`${y}-01-01`),
          lte: new Date(`${y}-12-31`),
        },
      },
      orderBy: { date: 'asc' },
    });
  },

  createHoliday: async (adminId: string, payload: {
    name: string;
    date: string;
    description?: string;
  }) => {
    return prisma.publicHoliday.create({
      data: {
        name: payload.name,
        date: new Date(payload.date),
        description: payload.description,
        createdById: adminId,
      },
    });
  },

  updateHoliday: async (id: string, payload: {
    name?: string;
    date?: string;
    description?: string;
  }) => {
    return prisma.publicHoliday.update({
      where: { id },
      data: {
        ...payload,
        ...(payload.date && { date: new Date(payload.date) }),
      },
    });
  },

  deleteHoliday: async (id: string) => {
    return prisma.publicHoliday.delete({ where: { id } });
  },
};
