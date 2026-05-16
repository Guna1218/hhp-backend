import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { isWithinGeofence } from '../utils/geofence';

export const adminService = {
  // ─── Employee Management ─────────────────────────────────────────────────────

  getEmployees: async (filters?: { status?: string; department?: string; search?: string }) => {
    return prisma.user.findMany({
      where: {
        role: { in: ['employee', 'admin'] },
        ...(filters?.status && { status: filters.status as 'active' | 'inactive' }),
        ...(filters?.search && {
          OR: [
            { name: { contains: filters.search, mode: 'insensitive' } },
            { email: { contains: filters.search, mode: 'insensitive' } },
            { employeeProfile: { employeeCode: { contains: filters.search, mode: 'insensitive' } } },
          ],
        }),
        ...(filters?.department && {
          employeeProfile: { department: { contains: filters.department, mode: 'insensitive' } },
        }),
      },
      include: {
        employeeProfile: { include: { shift: true } },
        attendanceEvents: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        locationLogs: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
    });
  },

  getEmployeeById: async (id: string) => {
    return prisma.user.findUnique({
      where: { id },
      include: {
        employeeProfile: { include: { shift: true } },
        attendanceEvents: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        locationLogs: {
          orderBy: { capturedAt: 'desc' },
          take: 5,
        },
      },
    });
  },

  createEmployee: async (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    employeeCode: string;
    department?: string;
    shiftId?: string;
    role?: 'employee' | 'admin';
  }) => {
    const exists = await prisma.user.findFirst({
      where: {
        OR: [{ email: payload.email }, ...(payload.phone ? [{ phone: payload.phone }] : [])],
      },
    });
    if (exists) throw new Error('User with this email or phone already exists');

    const passwordHash = await bcrypt.hash(payload.password, 12);
    return prisma.user.create({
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
  },

  updateEmployee: async (
    id: string,
    payload: {
      name?: string;
      phone?: string;
      status?: 'active' | 'inactive';
      department?: string;
      shiftId?: string;
      isTrackingEnabled?: boolean;
    }
  ) => {
    const { department, shiftId, isTrackingEnabled, ...userFields } = payload;
    await prisma.user.update({ where: { id }, data: userFields });

    if (department !== undefined || shiftId !== undefined || isTrackingEnabled !== undefined) {
      await prisma.employeeProfile.update({
        where: { userId: id },
        data: { department, shiftId, isTrackingEnabled },
      });
    }

    return prisma.user.findUnique({
      where: { id },
      include: { employeeProfile: { include: { shift: true } } },
    });
  },

  deleteEmployee: async (id: string) => {
    return prisma.user.update({ where: { id }, data: { status: 'inactive' } });
  },

  resetEmployeePassword: async (id: string, newPassword: string) => {
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id }, data: { passwordHash } });
    return { message: 'Password reset successfully' };
  },

  // ─── Attendance Summary ───────────────────────────────────────────────────────

  getAttendanceSummary: async (date: string) => {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);

    const [events, totalEmployees] = await Promise.all([
      prisma.attendanceEvent.findMany({
        where: { createdAt: { gte: start, lte: end } },
        include: { user: { include: { employeeProfile: true } } },
      }),
      prisma.user.count({ where: { role: 'employee', status: 'active' } }),
    ]);

    const checkedInUserIds = new Set(
      events.filter((e) => e.eventType === 'check_in').map((e) => e.userId)
    );
    const checkedOutUserIds = new Set(
      events.filter((e) => e.eventType === 'check_out').map((e) => e.userId)
    );
    const missedSelfieCount = events.filter((e) => e.eventType === 'missed_selfie').length;
    const gpsOffCount = events.filter((e) => e.eventType === 'gps_off').length;
    const outsideGeofenceCount = events.filter(
      (e) => e.eventType === 'check_in' && e.withinGeofence === false
    ).length;

    return {
      date,
      totalEmployees,
      present: checkedInUserIds.size,
      absent: totalEmployees - checkedInUserIds.size,
      checkedOut: checkedOutUserIds.size,
      missedSelfie: missedSelfieCount,
      gpsOff: gpsOffCount,
      outsideGeofence: outsideGeofenceCount,
    };
  },

  // ─── Live Location Map ─────────────────────────────────────────────────────

  getLiveLocationMap: async (date?: string) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const since = date ? new Date(`${date}T00:00:00.000Z`) : todayStart;

    const setting = await prisma.adminSetting.findFirst({ orderBy: { updatedAt: 'desc' } });

    // Get all employees who checked in today
    const checkedIn = await prisma.attendanceEvent.findMany({
      where: { eventType: 'check_in', createdAt: { gte: since } },
      distinct: ['userId'],
      include: {
        user: {
          select: {
            id: true, name: true, role: true,
            employeeProfile: { select: { employeeCode: true, department: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Exclude checked-out employees
    const checkedOut = await prisma.attendanceEvent.findMany({
      where: { eventType: 'check_out', createdAt: { gte: since } },
      select: { userId: true },
    });
    const checkedOutIds = new Set(checkedOut.map((e) => e.userId));
    const activeEmployees = checkedIn.filter((e) => !checkedOutIds.has(e.userId));

    // For each active employee, get latest location log — fall back to check-in GPS
    const employees = (await Promise.all(
      activeEmployees.map(async (event) => {
        const latestLog = await prisma.locationLog.findFirst({
          where: { userId: event.userId, capturedAt: { gte: since } },
          orderBy: { capturedAt: 'desc' },
        });

        const lat = latestLog?.latitude ?? event.latitude;
        const lng = latestLog?.longitude ?? event.longitude;
        const accuracy = latestLog?.accuracy ?? event.accuracy;
        const gpsEnabled = latestLog?.gpsEnabled ?? (event.gpsEnabled ?? true);
        const capturedAt = latestLog?.capturedAt ?? event.capturedAt ?? event.createdAt;

        if (!lat || !lng) return null;

        const geofenceResult = (setting?.officeLat && setting?.officeLng)
          ? isWithinGeofence(setting.officeLat, setting.officeLng, lat, lng, setting.geofenceRadiusMeters ?? 100)
          : { within: null, distanceMeters: 0 };

        return {
          userId: event.userId,
          name: event.user.name,
          employeeCode: event.user.employeeProfile?.employeeCode ?? null,
          department: event.user.employeeProfile?.department ?? null,
          latitude: lat,
          longitude: lng,
          accuracy: accuracy ?? null,
          gpsEnabled,
          capturedAt,
          withinGeofence: geofenceResult.within,
          distanceFromCenterMeters: geofenceResult.distanceMeters,
        };
      })
    )).filter(Boolean);

    return {
      officeLat: setting?.officeLat ?? null,
      officeLng: setting?.officeLng ?? null,
      geofenceRadius: setting?.geofenceRadiusMeters ?? 100,
      employees,
    };
  },

  // ─── Selfie Feed ──────────────────────────────────────────────────────────

  getSelfieFeed: async (filters: {
    date?: string;
    userId?: string;
    withinGeofence?: boolean;
    page?: number;
    limit?: number;
  }) => {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;

    const date = filters.date ?? new Date().toISOString().slice(0, 10);
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);

    const where = {
      eventType: 'check_in' as const,
      selfieUrl: { not: null },
      createdAt: { gte: start, lte: end },
      ...(filters.userId && { userId: filters.userId }),
      ...(filters.withinGeofence !== undefined && { withinGeofence: filters.withinGeofence }),
    };

    const [events, total] = await Promise.all([
      prisma.attendanceEvent.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              employeeProfile: { select: { employeeCode: true, department: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.attendanceEvent.count({ where }),
    ]);

    return {
      data: events,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  },

  // ─── Alerts ───────────────────────────────────────────────────────────────

  getAlerts: async (adminUserId: string, unreadOnly = false) => {
    return prisma.alert.findMany({
      where: {
        recipientUserId: adminUserId,
        ...(unreadOnly && { isRead: false }),
      },
      include: {
        actor: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  },

  markAlertRead: async (alertId: string, adminUserId: string) => {
    return prisma.alert.updateMany({
      where: { id: alertId, recipientUserId: adminUserId },
      data: { isRead: true, readAt: new Date() },
    });
  },

  markAllAlertsRead: async (adminUserId: string) => {
    return prisma.alert.updateMany({
      where: { recipientUserId: adminUserId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  },

  // ─── Admin Settings ───────────────────────────────────────────────────────

  getSettings: async () => {
    let setting = await prisma.adminSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
    if (!setting) {
      setting = await prisma.adminSetting.create({
        data: { geofenceRadiusMeters: 100 },
      });
    }
    return setting;
  },

  updateSettings: async (
    adminUserId: string,
    payload: {
      geofenceRadiusMeters?: number;
      reminderEnabled?: boolean;
      missedSelfieThresholdMinutes?: number;
      trackingEnabled?: boolean;
      officeLat?: number;
      officeLng?: number;
      officeAddress?: string;
    }
  ) => {
    let setting = await prisma.adminSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
    if (setting) {
      return prisma.adminSetting.update({
        where: { id: setting.id },
        data: { ...payload, updatedByUserId: adminUserId },
      });
    } else {
      return prisma.adminSetting.create({
        data: { ...payload, updatedByUserId: adminUserId },
      });
    }
  },

  // ─── Shifts ───────────────────────────────────────────────────────────────

  getShifts: async () => {
    return prisma.shift.findMany({
      include: { _count: { select: { employeeProfiles: true } } },
      orderBy: { name: 'asc' },
    });
  },

  createShift: async (payload: {
    name: string;
    startTime: string;
    endTime: string;
    reminderIntervalMinutes?: number;
    geofenceRadiusMeters?: number;
    activeDays: string;
  }) => {
    return prisma.shift.create({ data: payload });
  },

  updateShift: async (id: string, payload: Partial<{
    name: string;
    startTime: string;
    endTime: string;
    reminderIntervalMinutes: number;
    geofenceRadiusMeters: number;
    activeDays: string;
  }>) => {
    return prisma.shift.update({ where: { id }, data: payload });
  },

  deleteShift: async (id: string) => {
    return prisma.shift.delete({ where: { id } });
  },

  assignShift: async (userId: string, shiftId: string) => {
    return prisma.employeeProfile.update({
      where: { userId },
      data: { shiftId },
      include: { shift: true },
    });
  },

  // ─── Daily Report ─────────────────────────────────────────────────────────

  getDailyReport: async (date: string) => {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);

    const events = await prisma.attendanceEvent.findMany({
      where: { createdAt: { gte: start, lte: end } },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeProfile: { select: { employeeCode: true, department: true } },
          },
        },
        shift: { select: { name: true, startTime: true, endTime: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      date,
      totalEvents: events.length,
      checkIns: events.filter((e) => e.eventType === 'check_in').length,
      checkOuts: events.filter((e) => e.eventType === 'check_out').length,
      missedSelfies: events.filter((e) => e.eventType === 'missed_selfie').length,
      gpsOffEvents: events.filter((e) => e.eventType === 'gps_off').length,
      outsideGeofence: events.filter((e) => e.withinGeofence === false).length,
      events,
    };
  },

  exportCsv: async (startDate: string, endDate: string): Promise<string> => {
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T23:59:59.999Z`);

    const events = await prisma.attendanceEvent.findMany({
      where: { createdAt: { gte: start, lte: end } },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            role: true,
            employeeProfile: { select: { employeeCode: true, department: true } },
          },
        },
        shift: { select: { name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const header = [
      'Date', 'Employee Name', 'Employee Code', 'Department', 'Email',
      'Event Type', 'Selfie URL', 'Latitude', 'Longitude',
      'Within Geofence', 'Distance (m)', 'GPS Enabled', 'Accuracy', 'Captured At',
    ].map(escape).join(',');

    const rows = events.map((e) =>
      [
        e.createdAt.toISOString().slice(0, 10),
        e.user.name,
        e.user.employeeProfile?.employeeCode ?? '',
        e.user.employeeProfile?.department ?? '',
        e.user.email,
        e.eventType,
        e.selfieUrl ?? '',
        e.latitude ?? '',
        e.longitude ?? '',
        e.withinGeofence ?? '',
        e.distanceFromCenterMeters ?? '',
        e.gpsEnabled ?? '',
        e.accuracy ?? '',
        e.capturedAt?.toISOString() ?? '',
      ].map(escape).join(',')
    );

    return [header, ...rows].join('\n');
  },
};