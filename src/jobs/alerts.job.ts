import cron from 'node-cron';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';

/**
 * Runs every 60 minutes (not 15).
 * Checks check_in AND hourly_selfie events within the last hour.
 */
export const missedSelfieJob = cron.schedule('0 * * * *', async () => {
  logger.info('[Job] Running missed selfie check...');
  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Employees checked in today
    const checkedInToday = await prisma.attendanceEvent.findMany({
      where: { eventType: 'check_in', createdAt: { gte: todayStart } },
      distinct: ['userId'],
      select: { userId: true },
    });
    const checkedInIds = checkedInToday.map((e) => e.userId);
    if (checkedInIds.length === 0) return;

    // Exclude already checked-out employees
    const checkedOut = await prisma.attendanceEvent.findMany({
      where: {
        eventType: 'check_out',
        createdAt: { gte: todayStart },
        userId: { in: checkedInIds },
      },
      select: { userId: true },
    });
    const checkedOutIds = new Set(checkedOut.map((e) => e.userId));
    const stillInIds = checkedInIds.filter((id) => !checkedOutIds.has(id));
    if (stillInIds.length === 0) return;

    // Find those who submitted ANY selfie in the last 60 minutes
    const recentSelfies = await prisma.attendanceEvent.findMany({
      where: {
        eventType: 'check_in',
        selfieUrl: { not: null },
        createdAt: { gte: oneHourAgo },
        userId: { in: stillInIds },
      },
      select: { userId: true },
    });

    const recentIds = new Set(recentSelfies.map((e) => e.userId));
    const missedIds = stillInIds.filter((id) => !recentIds.has(id));
    if (missedIds.length === 0) return;

    const admins = await prisma.user.findMany({
      where: { role: { in: ['admin', 'owner'] } },
    });
    const adminIds = admins.map((a) => a.id);

    const users = await prisma.user.findMany({
      where: { id: { in: missedIds } },
      select: { id: true, name: true },
    });

    for (const user of users) {
      await prisma.attendanceEvent.create({
        data: { userId: user.id, eventType: 'missed_selfie' },
      });
      await prisma.alert.createMany({
        data: adminIds.map((adminId) => ({
          actorUserId: user.id,
          recipientUserId: adminId,
          alertType: 'missed_selfie' as const,
          title: 'Missed Selfie',
          message: `${user.name} has not submitted a selfie in the past hour.`,
        })),
      });
      logger.warn(`[Job] Missed selfie alert for: ${user.name}`);
    }
  } catch (err) {
    logger.error('[Job] missedSelfieJob error', err);
  }
});

/**
 * Runs every 15 minutes.
 * Alerts when GPS has been off for more than 20 minutes.
 */
export const gpsAlertJob = cron.schedule('*/15 * * * *', async () => {
  logger.info('[Job] Running GPS alert check...');
  try {
    const twentyMinutesAgo = new Date(Date.now() - 20 * 60 * 1000);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const checkedIn = await prisma.attendanceEvent.findMany({
      where: { eventType: 'check_in', createdAt: { gte: todayStart } },
      distinct: ['userId'],
      select: { userId: true },
    });
    const checkedInIds = checkedIn.map((e) => e.userId);
    if (checkedInIds.length === 0) return;

    const checkedOut = await prisma.attendanceEvent.findMany({
      where: {
        eventType: 'check_out',
        createdAt: { gte: todayStart },
        userId: { in: checkedInIds },
      },
      select: { userId: true },
    });
    const checkedOutIds = new Set(checkedOut.map((e) => e.userId));
    const stillInIds = checkedInIds.filter((id) => !checkedOutIds.has(id));
    if (stillInIds.length === 0) return;

    const latestLogs = await prisma.locationLog.findMany({
      where: { userId: { in: stillInIds } },
      orderBy: { capturedAt: 'desc' },
      distinct: ['userId'],
    });

    const gpsOffUsers = latestLogs.filter(
      (log) => !log.gpsEnabled && log.capturedAt < twentyMinutesAgo
    );
    if (gpsOffUsers.length === 0) return;

    const admins = await prisma.user.findMany({
      where: { role: { in: ['admin', 'owner'] } },
    });
    const adminIds = admins.map((a) => a.id);
    const userMap = new Map(
      (await prisma.user.findMany({
        where: { id: { in: gpsOffUsers.map((l) => l.userId) } },
        select: { id: true, name: true },
      })).map((u) => [u.id, u.name])
    );

    for (const log of gpsOffUsers) {
      const name = userMap.get(log.userId) || log.userId;
      await prisma.attendanceEvent.create({
        data: { userId: log.userId, eventType: 'gps_off' },
      });
      await prisma.alert.createMany({
        data: adminIds.map((adminId) => ({
          actorUserId: log.userId,
          recipientUserId: adminId,
          alertType: 'gps_off' as const,
          title: 'GPS Disabled',
          message: `${name}'s GPS has been off for more than 20 minutes.`,
        })),
      });
      logger.warn(`[Job] GPS off alert for: ${name}`);
    }
  } catch (err) {
    logger.error('[Job] gpsAlertJob error', err);
  }
});