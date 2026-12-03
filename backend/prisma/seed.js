require('../src/config/env');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding CampusSlot Pro database...');

  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'CampusSlot@123';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  // 1. Seed Users (Student, Faculty, Admin)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@campusslot.edu' },
    update: {},
    create: {
      name: 'Dr. Meera Nair',
      email: 'admin@campusslot.edu',
      passwordHash,
      role: 'ADMIN',
      department: 'Campus Operations',
      isActive: true,
    },
  });

  const faculty = await prisma.user.upsert({
    where: { email: 'faculty@campusslot.edu' },
    update: {},
    create: {
      name: 'Prof. Arjun Verma',
      email: 'faculty@campusslot.edu',
      passwordHash,
      role: 'FACULTY',
      department: 'Computer Science & Engineering',
      isActive: true,
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@campusslot.edu' },
    update: {},
    create: {
      name: 'Riya Sharma',
      email: 'student@campusslot.edu',
      passwordHash,
      role: 'STUDENT',
      department: 'Computer Science & Engineering',
      isActive: true,
    },
  });

  const student2 = await prisma.user.upsert({
    where: { email: 'kabir.patel@campusslot.edu' },
    update: {},
    create: {
      name: 'Kabir Patel',
      email: 'kabir.patel@campusslot.edu',
      passwordHash,
      role: 'STUDENT',
      department: 'Electronics & Communication',
      isActive: true,
    },
  });

  // 2. Seed Resources
  const resourcesData = [
    {
      name: 'CS Lab 101 - Systems & AI',
      type: 'COMPUTER_LAB',
      building: 'Turing Block',
      floor: 1,
      capacity: 48,
      equipment: ['workstations', 'projector', 'whiteboard', 'ac', 'ethernet'],
      description: '48 dual-boot Linux/Windows workstations with ceiling 4K projector and high-speed LAN.',
      requiresApproval: true,
      isActive: true,
    },
    {
      name: 'CS Lab 204 - Cloud & Networks',
      type: 'COMPUTER_LAB',
      building: 'Turing Block',
      floor: 2,
      capacity: 36,
      equipment: ['workstations', 'projector', 'smartboard', 'ac'],
      description: 'Dedicated networking and distributed systems lab with 36 workstations.',
      requiresApproval: true,
      isActive: true,
    },
    {
      name: 'Lecture Hall LH-1',
      type: 'CLASSROOM',
      building: 'Academic Block A',
      floor: 1,
      capacity: 120,
      equipment: ['projector', 'audio_system', 'microphone', 'whiteboard', 'ac'],
      description: 'Tiered gallery classroom suitable for core lectures and guest talks.',
      requiresApproval: true,
      isActive: true,
    },
    {
      name: 'Classroom A-202',
      type: 'CLASSROOM',
      building: 'Academic Block A',
      floor: 2,
      capacity: 60,
      equipment: ['projector', 'whiteboard', 'ac'],
      description: 'Bright tutorial and lecture room overlooking the central courtyard.',
      requiresApproval: false,
      isActive: true,
    },
    {
      name: 'Classroom B-105',
      type: 'CLASSROOM',
      building: 'Academic Block B',
      floor: 1,
      capacity: 45,
      equipment: ['whiteboard', 'smartboard', 'ac'],
      description: 'Interactive classroom equipped with dual smartboards for group workshops.',
      requiresApproval: false,
      isActive: true,
    },
    {
      name: 'Ramanujan Seminar Hall',
      type: 'SEMINAR_HALL',
      building: 'Central Innovation Wing',
      floor: 2,
      capacity: 200,
      equipment: ['projector', 'audio_system', 'microphone', 'video_conferencing', 'ac', 'stage_lighting'],
      description: 'Main campus auditorium for hackathons, placement talks, and symposia.',
      requiresApproval: true,
      isActive: true,
    },
    {
      name: 'Mini Seminar Room S-12',
      type: 'SEMINAR_HALL',
      building: 'Central Innovation Wing',
      floor: 1,
      capacity: 80,
      equipment: ['projector', 'microphone', 'video_conferencing', 'ac'],
      description: 'Mid-sized seminar room for department colloquiums and club events.',
      requiresApproval: true,
      isActive: true,
    },
    {
      name: 'Innovation Meeting Room M-1',
      type: 'MEETING_ROOM',
      building: 'Turing Block',
      floor: 3,
      capacity: 14,
      equipment: ['tv_display', 'video_conferencing', 'whiteboard', 'ac'],
      description: 'Quiet glass-walled collaboration room for capstone teams and faculty reviews.',
      requiresApproval: false,
      isActive: true,
    },
    {
      name: 'Board Room M-2',
      type: 'MEETING_ROOM',
      building: 'Administration Block',
      floor: 2,
      capacity: 20,
      equipment: ['projector', 'video_conferencing', 'audio_system', 'whiteboard', 'ac'],
      description: 'Executive conference room for academic council and committee meetings.',
      requiresApproval: true,
      isActive: true,
    },
  ];

  const resources = {};
  for (const res of resourcesData) {
    const created = await prisma.resource.upsert({
      where: { name: res.name },
      update: res,
      create: res,
    });
    resources[res.name] = created;
  }

  // 3. Clear & re-seed sample bookings only if table is empty (idempotent seed)
  const existingBookings = await prisma.booking.count();
  if (existingBookings === 0) {
    const now = new Date();
    const dayAt = (offsetDays, hour, minute = 0) => {
      const d = new Date(now);
      d.setDate(d.getDate() + offsetDays);
      d.setHours(hour, minute, 0, 0);
      return d;
    };

    const bookingSeeds = [
      {
        resourceId: resources['CS Lab 101 - Systems & AI'].id,
        userId: faculty.id,
        title: 'DBMS & Indexing Lab Session',
        purpose: 'Hands-on PostgreSQL transactions and GiST indexing lab for CS302.',
        expectedAttendees: 42,
        startTime: dayAt(1, 10, 0),
        endTime: dayAt(1, 12, 0),
        status: 'CONFIRMED',
        reviewedBy: admin.id,
        reviewedAt: now,
      },
      {
        resourceId: resources['CS Lab 101 - Systems & AI'].id,
        userId: student.id,
        title: 'Competitive Programming Practice',
        purpose: 'Weekly ACM-ICPC team contest preparation.',
        expectedAttendees: 30,
        startTime: dayAt(1, 14, 0),
        endTime: dayAt(1, 16, 0),
        status: 'PENDING',
      },
      {
        resourceId: resources['Ramanujan Seminar Hall'].id,
        userId: faculty.id,
        title: 'Campus Placement Prep Talk',
        purpose: 'System design and backend engineering workshop for third-year students.',
        expectedAttendees: 160,
        startTime: dayAt(2, 11, 0),
        endTime: dayAt(2, 13, 0),
        status: 'CONFIRMED',
        reviewedBy: admin.id,
        reviewedAt: now,
      },
      {
        resourceId: resources['Innovation Meeting Room M-1'].id,
        userId: student.id,
        title: 'Capstone Sprint Review',
        purpose: 'Architecture walkthrough with project mentor.',
        expectedAttendees: 8,
        startTime: dayAt(0, 15, 0),
        endTime: dayAt(0, 16, 0),
        status: 'CONFIRMED',
      },
      {
        resourceId: resources['Lecture Hall LH-1'].id,
        userId: student2.id,
        title: 'Robotics Club Orientation',
        purpose: 'Introductory hardware demo for first-year students.',
        expectedAttendees: 95,
        startTime: dayAt(-1, 10, 0),
        endTime: dayAt(-1, 12, 0),
        status: 'CONFIRMED',
        reviewedBy: admin.id,
        reviewedAt: dayAt(-2, 16, 0),
      },
      {
        resourceId: resources['CS Lab 204 - Cloud & Networks'].id,
        userId: student.id,
        title: 'Kubernetes Study Jam',
        purpose: 'Student developer club container orchestration workshop.',
        expectedAttendees: 35,
        startTime: dayAt(-2, 14, 0),
        endTime: dayAt(-2, 16, 0),
        status: 'CANCELLED',
        cancellationReason: 'Speaker rescheduled to next week.',
      },
      {
        resourceId: resources['Board Room M-2'].id,
        userId: student2.id,
        title: 'Informal Club Hangout',
        purpose: 'Club social meetup.',
        expectedAttendees: 12,
        startTime: dayAt(3, 16, 0),
        endTime: dayAt(3, 18, 0),
        status: 'REJECTED',
        reviewedBy: admin.id,
        reviewedAt: now,
        rejectionReason: 'Board Room M-2 is reserved for academic council and faculty committee meetings.',
      },
    ];

    for (const b of bookingSeeds) {
      const createdBooking = await prisma.booking.create({ data: b });

      await prisma.notification.create({
        data: {
          userId: b.userId,
          bookingId: createdBooking.id,
          type:
            b.status === 'CONFIRMED'
              ? 'BOOKING_APPROVED'
              : b.status === 'REJECTED'
              ? 'BOOKING_REJECTED'
              : b.status === 'CANCELLED'
              ? 'BOOKING_CANCELLED'
              : 'BOOKING_CREATED',
          title: `Booking ${b.status.toLowerCase()}: ${b.title}`,
          message: `Your reservation request for "${b.title}" is currently ${b.status}.`,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: 'SYSTEM_SEED_COMPLETED',
        entityType: 'RESOURCE',
        entityId: resources['CS Lab 101 - Systems & AI'].id,
        metadata: {
          seededResources: resourcesData.length,
          seededBookings: bookingSeeds.length,
        },
      },
    });
  }

  console.log('Database seeded successfully!');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
