import { prisma } from '../config/prisma';
import { isWithinGeofence } from '../utils/geofence';

export const attendanceService = {
  checkIn: async (
    userId: string,
    payload: {
      selfieUrl: string;
      latitude: number;
      longitude: number;
      accuracy: number;
      capturedAt: string;
      gpsEnabled: boolean;
      deviceId?: string;
    }
  ) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { employeeProfile: { include: { shift: true } } },
    });
    if (!user) throw new Error('User not found');

    const setting = await prisma.adminSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
    const radiusMeters = user.employeeProfile?.shift?.geofenceRadiusMeters ?? setting?.geofenceRadiusMeters ?? 100;
    const centerLat = setting?.officeLat ?? payload.latitude;
    const centerLng = setting?.officeLng ?? payload.longitude;

    const { within, distanceMeters } = isWithinGeofence(centerLat, centerLng, payload.latitude, payload.longitude, radiusMeters);

    const event = await prisma.attendanceEvent.create({
      data: {
        userId,
        shiftId: user.employeeProfile?.shiftId ?? undefined,
        eventType: 'check_in',
        selfieUrl: payload.selfieUrl,
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy: payload.accuracy,
        gpsEnabled: payload.gpsEnabled,
        capturedAt: new Date(payload.capturedAt),
        distanceFromCenterMeters: distanceMeters,
        withinGeofence: within,
      },
    });

    await prisma.locationLog.create({
      data: {
        userId,
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy: payload.accuracy,
        gpsEnabled: payload.gpsEnabled,
        isAfterCheckin: false,
      },
    });

    if (!within) {
      const admins = await prisma.user.findMany({ where: { role: { in: ['admin', 'owner'] } } });
      await prisma.alert.createMany({
        data: admins.map((a) => ({
          actorUserId: userId,
          recipientUserId: a.id,
          alertType: 'check_in' as const,
          title: 'Outside Geofence Check-In',
          message: `${user.name} checked in ${Math.round(distanceMeters)}m outside the office boundary.`,
        })),
      });
    }

    return {
      attendanceId: event.id,
      withinGeofence: within,
      distanceFromCenterMeters: distanceMeters,
      status: within ? 'present' : 'outside_geofence',
      liveTrackingEnabled: true,
    };
  },

  checkOut: async (
    userId: string,
    payload: { latitude: number; longitude: number; accuracy: number; gpsEnabled: boolean }
  ) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { employeeProfile: { include: { shift: true } } },
    });
    if (!user) throw new Error('User not found');

    const setting = await prisma.adminSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
    const radiusMeters = user.employeeProfile?.shift?.geofenceRadiusMeters ?? setting?.geofenceRadiusMeters ?? 100;
    const centerLat = setting?.officeLat ?? payload.latitude;
    const centerLng = setting?.officeLng ?? payload.longitude;

    const { within, distanceMeters } = isWithinGeofence(centerLat, centerLng, payload.latitude, payload.longitude, radiusMeters);

    const event = await prisma.attendanceEvent.create({
      data: {
        userId,
        shiftId: user.employeeProfile?.shiftId ?? undefined,
        eventType: 'check_out',
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy: payload.accuracy,
        gpsEnabled: payload.gpsEnabled,
        capturedAt: new Date(),
        distanceFromCenterMeters: distanceMeters,
        withinGeofence: within,
      },
    });

    return { attendanceId: event.id, withinGeofence: within, distanceFromCenterMeters: distanceMeters };
  },

  // ─── Hourly selfie while checked in ────────────────────────────────────────
  submitHourlySelfie: async (
    userId: string,
    payload: {
      selfieUrl: string;
      latitude?: number;
      longitude?: number;
      accuracy?: number;
      gpsEnabled: boolean;
      capturedAt: string;
    }
  ) => {
    // Make sure employee is checked in
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkIn = await prisma.attendanceEvent.findFirst({
      where: { userId, eventType: 'check_in', createdAt: { gte: today } },
      orderBy: { createdAt: 'desc' },
    });
    if (!checkIn) throw new Error('You are not checked in today');

    // Check if already checked out
    const checkOut = await prisma.attendanceEvent.findFirst({
      where: { userId, eventType: 'check_out', createdAt: { gte: today } },
    });
    if (checkOut) throw new Error('You have already checked out');

    const event = await prisma.attendanceEvent.create({
      data: {
        userId,
        eventType: 'hourly_selfie',
        selfieUrl: payload.selfieUrl,
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy: payload.accuracy,
        gpsEnabled: payload.gpsEnabled,
        capturedAt: new Date(payload.capturedAt),
        withinGeofence: checkIn.withinGeofence,
      },
    });

    return { eventId: event.id, message: 'Hourly selfie recorded' };
  },

  logLocation: async (
    userId: string,
    payload: { latitude: number; longitude: number; accuracy?: number; gpsEnabled: boolean }
  ) => {
    return prisma.locationLog.create({
      data: {
        userId,
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy: payload.accuracy,
        gpsEnabled: payload.gpsEnabled,
        isAfterCheckin: true,
      },
    });
  },

  getMyAttendance: async (userId: string, date?: string) => {
    const start = date ? new Date(`${date}T00:00:00.000Z`) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = date ? new Date(`${date}T23:59:59.999Z`) : new Date();

    return prisma.attendanceEvent.findMany({
      where: { userId, createdAt: { gte: start, lte: end } },
      orderBy: { createdAt: 'asc' },
      include: { shift: { select: { name: true } } },
    });
  },
};