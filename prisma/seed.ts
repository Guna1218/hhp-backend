import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing existing data...');

  // Clear all tables in correct order
  await prisma.alert.deleteMany();
  await prisma.notificationLog.deleteMany();
  await prisma.locationLog.deleteMany();
  await prisma.attendanceEvent.deleteMany();
  try { await (prisma as any).leave.deleteMany(); } catch (_) {}
  try { await (prisma as any).publicHoliday.deleteMany(); } catch (_) {}
  await prisma.adminSetting.deleteMany();
  await prisma.employeeProfile.deleteMany();
  try { await (prisma as any).otpCode.deleteMany(); } catch (_) {}
  await prisma.user.deleteMany();
  await prisma.shift.deleteMany();

  console.log('Database cleared');

  // ─── Morning Shift ────────────────────────────────────────────────────────
  const shift = await prisma.shift.create({
    data: {
      name: 'Morning Shift',
      startTime: '09:00',
      endTime: '18:00',
      reminderIntervalMinutes: 60,
      geofenceRadiusMeters: 100,
      activeDays: 'Mon,Tue,Wed,Thu,Fri,Sat',
    },
  });

  // ─── Owner ────────────────────────────────────────────────────────────────
  const owner = await prisma.user.create({
    data: {
      name: 'Hari Hara Properties',
      email: 'owner@harihara.com',
      phone: '+919000000001',
      passwordHash: await bcrypt.hash('HariHara@Owner2026', 12),
      role: 'owner',
      status: 'active',
    },
  });

  // ─── Admin — Santhosh ─────────────────────────────────────────────────────
  await prisma.user.create({
    data: {
      name: 'Santhosh',
      email: 'santhosh@harihara.com',
      phone: '+919000000002',
      passwordHash: await bcrypt.hash('Santhosh@Admin2026', 12),
      role: 'admin',
      status: 'active',
      employeeProfile: {
        create: {
          employeeCode: 'HHP-ADMIN-01',
          department: 'Management',
          shiftId: shift.id,
          isTrackingEnabled: true,
        },
      },
    },
  });

  // ─── Admin Settings ───────────────────────────────────────────────────────
  await prisma.adminSetting.create({
    data: {
      geofenceRadiusMeters: 100,
      reminderEnabled: true,
      missedSelfieThresholdMinutes: 60,
      trackingEnabled: true,
      officeLat: 17.385044,
      officeLng: 78.486671,
      officeAddress: 'Hari Hara Properties, Hyderabad, Telangana',
      updatedByUserId: owner.id,
    },
  });

  // ─── Public Holidays 2026 ─────────────────────────────────────────────────
  const holidays = [
    { name: 'Republic Day',     date: '2026-01-26', description: 'National Holiday' },
    { name: 'Holi',             date: '2026-03-21', description: 'Festival of Colors' },
    { name: 'Eid ul-Fitr',      date: '2026-03-31', description: 'Islamic Holiday' },
    { name: 'Good Friday',      date: '2026-04-03', description: 'Christian Holiday' },
    { name: 'Independence Day', date: '2026-08-15', description: 'National Holiday' },
    { name: 'Gandhi Jayanti',   date: '2026-10-02', description: 'National Holiday' },
    { name: 'Dussehra',         date: '2026-10-21', description: 'Hindu Festival' },
    { name: 'Diwali',           date: '2026-11-08', description: 'Festival of Lights' },
    { name: 'Christmas',        date: '2026-12-25', description: 'Christian Holiday' },
  ];

  for (const h of holidays) {
    try {
      await (prisma as any).publicHoliday.create({
        data: { name: h.name, date: new Date(h.date), description: h.description },
      });
    } catch (_) {}
  }

  console.log('');
  console.log('================================================');
  console.log('   HARI HARA PROPERTIES - Setup Complete');
  console.log('================================================');
  console.log('');
  console.log('  Owner Login:');
  console.log('  Email    : owner@harihara.com');
  console.log('  Password : HariHara@Owner2026');
  console.log('');
  console.log('  Admin Login (Santhosh):');
  console.log('  Email    : santhosh@harihara.com');
  console.log('  Password : Santhosh@Admin2026');
  console.log('');
  console.log('  Santhosh can add employees from the Admin Panel.');
  console.log('================================================');
}

main()
  .catch((e) => { console.error('Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());