/**
 * Seed data for local testing.
 *
 * Produces 3 projects, 5 sales galleries, 1 admin + 8 agents, a two-week duty
 * roster, appointments across past and future dates, one mall fair, and a
 * couple of pending swap requests.
 *
 * Today's roster is arranged so the "who's at the gallery now" board shows
 * every state at once — checked in, schedule-only, closed early, unclaimed,
 * and no duty at all.
 *
 * Run with: npm run db:seed
 */
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../lib/generated/prisma/client";
import {
  addDays,
  addMinutes,
  minutesToTime,
  nowTimeKL,
  timeToMinutes,
  todayKL,
} from "../lib/time";
import { normalizePhone } from "../lib/phone";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

/** Small deterministic PRNG so re-seeding produces the same demo data. */
function makeRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}
const rand = makeRandom(20260808);
const pick = <T,>(items: readonly T[]): T =>
  items[Math.floor(rand() * items.length)];

const PASSWORD = "password123";
const TODAY = todayKL();
const NOW = nowTimeKL();

const MORNING = { startTime: "09:30", endTime: "14:00", type: "MORNING" };
const EVENING = { startTime: "14:00", endTime: "18:30", type: "EVENING" };

async function main() {
  console.log("Clearing existing data…");
  // Order matters: children before parents (SQLite FK constraints).
  await prisma.eventSignup.deleteMany();
  await prisma.eventSlot.deleteMany();
  await prisma.event.deleteMany();
  await prisma.swapRequest.deleteMany();
  await prisma.dutyShift.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.gallery.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // ------------------------------------------------------------------ users
  const admin = await prisma.user.create({
    data: {
      email: "admin@skylineproperties.my",
      passwordHash,
      name: "Nurul Aisyah",
      phone: normalizePhone("012-345 6789"),
      role: "ADMIN",
    },
  });

  const agentSeeds = [
    { name: "Ahmad Faizal", email: "faizal", phone: "012-771 2201" },
    { name: "Tan Wei Ming", email: "weiming", phone: "016-228 4410" },
    { name: "Priya Ramasamy", email: "priya", phone: "017-334 9087" },
    { name: "Lim Sok Cheng", email: "sokcheng", phone: "011-2345 7788" },
    { name: "Mohd Hafiz", email: "hafiz", phone: "013-556 1129" },
    { name: "Sarah Abdullah", email: "sarah", phone: "019-887 6543" },
    { name: "Ravi Chandran", email: "ravi", phone: "018-442 3316" },
    { name: "Chong Kah Wai", email: "kahwai", phone: "014-663 8890" },
  ];

  const agents = [];
  for (const seed of agentSeeds) {
    agents.push(
      await prisma.user.create({
        data: {
          email: `${seed.email}@skylineproperties.my`,
          passwordHash,
          name: seed.name,
          phone: normalizePhone(seed.phone),
          role: "AGENT",
        },
      }),
    );
  }
  console.log(`Created 1 admin + ${agents.length} agents`);

  // --------------------------------------------------------------- projects
  const damai = await prisma.project.create({
    data: {
      name: "Residensi Damai",
      code: "RSD",
      developer: "Skyline Development Bhd",
      location: "Petaling Jaya, Selangor",
    },
  });
  const arcadia = await prisma.project.create({
    data: {
      name: "The Arcadia Residences",
      code: "ARC",
      developer: "Skyline Development Bhd",
      location: "Cheras, Kuala Lumpur",
    },
  });
  const seriAman = await prisma.project.create({
    data: {
      name: "Bandar Seri Aman",
      code: "BSA",
      developer: "Skyline Township Sdn Bhd",
      location: "Semenyih, Selangor",
    },
  });

  // -------------------------------------------------------------- galleries
  const g1 = await prisma.gallery.create({
    data: {
      projectId: damai.id,
      name: "Damai Main Sales Gallery",
      address: "Jalan SS2/24, 47300 Petaling Jaya, Selangor",
      openTime: "09:30",
      closeTime: "18:30",
      viewingCapacity: 3,
    },
  });
  const g2 = await prisma.gallery.create({
    data: {
      projectId: damai.id,
      name: "Damai Preview Suite @ Bangsar South",
      address: "Level 2, The Vertical, Bangsar South, 59200 Kuala Lumpur",
      openTime: "10:00",
      closeTime: "18:00",
      viewingCapacity: 2,
    },
  });
  const g3 = await prisma.gallery.create({
    data: {
      projectId: arcadia.id,
      name: "Arcadia Sales Gallery",
      address: "Jalan Cheras Perdana 3, 43200 Cheras, Selangor",
      openTime: "09:30",
      closeTime: "18:30",
      viewingCapacity: 2,
    },
  });
  const g4 = await prisma.gallery.create({
    data: {
      projectId: arcadia.id,
      name: "Arcadia City Lounge @ KLCC",
      address: "Lot 5-3, Menara Prisma, Jalan Pinang, 50450 Kuala Lumpur",
      openTime: "10:00",
      closeTime: "19:00",
      viewingCapacity: 2,
    },
  });
  const g5 = await prisma.gallery.create({
    data: {
      projectId: seriAman.id,
      name: "Seri Aman Township Gallery",
      address: "Persiaran Seri Aman 1, 43500 Semenyih, Selangor",
      openTime: "09:00",
      closeTime: "18:00",
      viewingCapacity: 4,
    },
  });
  const galleries = [g1, g2, g3, g4, g5];
  console.log("Created 3 projects and 5 galleries");

  // ------------------------------------------------------------ duty roster
  // Two weeks: yesterday through +13 days.
  type ShiftInput = {
    galleryId: string;
    agentId: string | null;
    date: string;
    startTime: string;
    endTime: string;
    type: string;
    status: string;
    checkedInAt?: string | null;
    checkedOutAt?: string | null;
    createdById: string;
  };
  const shifts: ShiftInput[] = [];

  for (let offset = -1; offset <= 13; offset++) {
    const date = addDays(TODAY, offset);

    for (const [index, gallery] of galleries.entries()) {
      // Today is hand-crafted below so the board demonstrates every state.
      if (date === TODAY) continue;

      for (const template of [MORNING, EVENING]) {
        // Leave roughly one shift in six unclaimed, but only in the future —
        // an unclaimed past shift would just look like bad data.
        const unclaimed = offset > 1 && rand() < 0.16;
        shifts.push({
          galleryId: gallery.id,
          agentId: unclaimed ? null : pick(agents).id,
          date,
          startTime: template.startTime,
          endTime: template.endTime,
          type: template.type,
          status: unclaimed ? "OPEN" : "ASSIGNED",
          // Past shifts look completed.
          checkedInAt: offset < 0 && !unclaimed ? template.startTime : null,
          checkedOutAt: offset < 0 && !unclaimed ? template.endTime : null,
          createdById: admin.id,
        });
      }
      void index;
    }
  }

  // ---- Today, hand-crafted for the board -----------------------------------
  // Today's windows are anchored to the current clock time rather than fixed
  // office hours, so the board demonstrates every state whenever the seed is
  // run — including late at night. Real rosters come from the admin screen and
  // use the normal morning/evening presets.
  const clampTime = (time: string) =>
    time > "23:59" ? "23:59" : time < "00:00" ? "00:00" : time;
  const anchor = minutesToTime(Math.floor(timeToMinutes(NOW) / 30) * 30);
  const at = (minutes: number) => clampTime(addMinutes(anchor, minutes));

  // Label from the actual start time so an anchored window is not called a
  // "Morning" shift when it happens to begin at 6:30pm.
  const labelFor = (start: string) => (start < "12:00" ? "MORNING" : "EVENING");
  /** Covers "now". */
  const nowShift = {
    startTime: at(-120),
    endTime: at(120),
    type: labelFor(at(-120)),
  };
  /** Starts later today. */
  const nextShift = {
    startTime: at(120),
    endTime: at(300),
    type: labelFor(at(120)),
  };

  // Gallery 1 — on duty and checked in: OPEN, confirmed (green).
  shifts.push({
    galleryId: g1.id,
    agentId: agents[0].id,
    date: TODAY,
    ...nowShift,
    status: "ASSIGNED",
    checkedInAt: addMinutes(nowShift.startTime, 6), // arrived just after opening
    checkedOutAt: null,
    createdById: admin.id,
  });
  shifts.push({
    galleryId: g1.id,
    agentId: agents[4].id,
    date: TODAY,
    ...nextShift,
    status: "ASSIGNED",
    createdById: admin.id,
  });

  // Gallery 2 — rostered but nobody tapped "I've opened": OPEN per schedule.
  shifts.push({
    galleryId: g2.id,
    agentId: agents[1].id,
    date: TODAY,
    ...nowShift,
    status: "ASSIGNED",
    checkedInAt: null,
    checkedOutAt: null,
    createdById: admin.id,
  });
  shifts.push({
    galleryId: g2.id,
    agentId: agents[2].id,
    date: TODAY,
    ...nextShift,
    status: "ASSIGNED",
    createdById: admin.id,
  });

  // Gallery 3 — checked out early: CLOSED even though the schedule says open.
  shifts.push({
    galleryId: g3.id,
    agentId: agents[3].id,
    date: TODAY,
    startTime: nowShift.startTime,
    endTime: nextShift.endTime,
    type: "FULL_DAY",
    status: "ASSIGNED",
    checkedInAt: addMinutes(nowShift.startTime, 3),
    checkedOutAt: at(-30),
    createdById: admin.id,
  });

  // Gallery 4 — shift posted but unclaimed: nobody on duty (amber).
  shifts.push({
    galleryId: g4.id,
    agentId: null,
    date: TODAY,
    ...nowShift,
    status: "OPEN",
    createdById: admin.id,
  });
  shifts.push({
    galleryId: g4.id,
    agentId: null,
    date: TODAY,
    ...nextShift,
    status: "OPEN",
    createdById: admin.id,
  });

  // Gallery 5 — no duty created for today at all (amber).

  await prisma.dutyShift.createMany({ data: shifts });
  console.log(`Created ${shifts.length} duty shifts`);

  // ----------------------------------------------------------- appointments
  const clients = [
    ["Encik Zulkifli Hassan", "012-908 1122"],
    ["Ms. Chan Li Ying", "016-771 3345"],
    ["Mr. Suresh Kumar", "019-220 4567"],
    ["Puan Rohana Ismail", "013-664 8890"],
    ["Mr. & Mrs. Wong", "017-118 2234"],
    ["Cik Nadia Rahman", "011-3345 6677"],
    ["Mr. Daniel Teoh", "018-556 7712"],
    ["Datin Sharifah Aluwi", "012-334 5590"],
    ["Mr. Arun Pillai", "014-889 2201"],
    ["Ms. Yap Hui Xin", "016-445 6678"],
    ["Encik Kamarul Bahrin", "019-778 9034"],
    ["Mr. Steven Lau", "012-556 1123"],
  ];
  const notesPool = [
    "Interested in 3-bedroom corner unit, budget RM850k.",
    "Second viewing — bringing spouse and parents.",
    "First-time buyer, needs loan eligibility check.",
    "Investor, asking about rental yield and guaranteed returns.",
    "Wants to see the show unit and the actual block facing the park.",
    null,
    null,
  ];
  const startTimes = ["10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "16:00", "16:30", "17:00"];
  const durations = [30, 45, 60, 90, 120];

  const appointments = [];
  for (let offset = -6; offset <= 7; offset++) {
    const date = addDays(TODAY, offset);
    const perDay = offset < 0 ? 2 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 3);

    for (let i = 0; i < perDay; i++) {
      const gallery = pick(galleries);
      const [clientName, clientPhone] = pick(clients);
      const startTime = pick(startTimes);
      const durationMins = pick(durations);

      let status = "UPCOMING";
      if (offset < 0) {
        const roll = rand();
        status = roll < 0.7 ? "COMPLETED" : roll < 0.85 ? "NO_SHOW" : "CANCELLED";
      } else if (rand() < 0.1) {
        status = "CANCELLED";
      }

      appointments.push({
        galleryId: gallery.id,
        agentId: pick(agents).id,
        clientName,
        clientPhone: normalizePhone(clientPhone),
        notes: pick(notesPool),
        date,
        startTime,
        endTime: addMinutes(startTime, durationMins),
        durationMins,
        status,
      });
    }
  }

  // Guarantee the first agent has a full, demoable dashboard.
  for (const offset of [0, 1, 2, 4]) {
    const startTime = offset === 0 ? addMinutes(NOW, 90) : "11:00";
    appointments.push({
      galleryId: galleries[offset % galleries.length].id,
      agentId: agents[0].id,
      clientName: pick(clients)[0],
      clientPhone: normalizePhone(pick(clients)[1]),
      notes: "Walk-in follow-up from last weekend's fair.",
      date: addDays(TODAY, offset),
      startTime,
      endTime: addMinutes(startTime, 60),
      durationMins: 60,
      status: "UPCOMING",
    });
  }

  await prisma.appointment.createMany({ data: appointments });
  console.log(`Created ${appointments.length} appointments`);

  // ------------------------------------------------------------ swap requests
  const swappable = await prisma.dutyShift.findMany({
    where: { date: { gt: TODAY }, status: "ASSIGNED", agentId: { not: null } },
    take: 3,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  if (swappable[0]) {
    // Incoming request for agents[0], so the demo login has something to act on.
    await prisma.dutyShift.update({
      where: { id: swappable[0].id },
      data: { agentId: agents[4].id },
    });
    await prisma.swapRequest.create({
      data: {
        shiftId: swappable[0].id,
        fromAgentId: agents[4].id,
        toAgentId: agents[0].id,
        message: "Family event that morning — can you cover for me? I'll take your Sunday.",
        status: "PENDING",
      },
    });
  }
  if (swappable[1]) {
    // Outgoing request from agents[0].
    await prisma.dutyShift.update({
      where: { id: swappable[1].id },
      data: { agentId: agents[0].id },
    });
    await prisma.swapRequest.create({
      data: {
        shiftId: swappable[1].id,
        fromAgentId: agents[0].id,
        toAgentId: agents[5].id,
        message: "Got a client closing that day, appreciate it if you can take over.",
        status: "PENDING",
      },
    });
  }
  console.log("Created swap requests");

  // ----------------------------------------------------------------- events
  const fair = await prisma.event.create({
    data: {
      name: "Mid Valley Property Fair 2026",
      location: "Mid Valley Megamall, Centre Court (Ground Floor)",
      description:
        "Three-day mall fair covering all three projects. Booth 12 & 13, next to the north entrance. Bring your own tablet and name tag. Dress code: office attire with agency blazer.",
      startDate: TODAY,
      endDate: addDays(TODAY, 2),
    },
  });

  const eventSlots = [];
  for (let offset = 0; offset <= 2; offset++) {
    const date = addDays(TODAY, offset);
    // Today's first slot brackets the current time so the board's "on now"
    // marker is visible whenever the seed runs; later days use mall hours.
    const slots =
      offset === 0
        ? [
            { startTime: at(-90), endTime: at(90), capacity: 3 },
            { startTime: at(90), endTime: at(270), capacity: 3 },
            { startTime: at(270), endTime: at(420), capacity: 2 },
          ]
        : [
            { startTime: "10:00", endTime: "14:00", capacity: 3 },
            { startTime: "14:00", endTime: "18:00", capacity: 3 },
            { startTime: "18:00", endTime: "22:00", capacity: 2 },
          ];
    for (const slot of slots) {
      eventSlots.push({ eventId: fair.id, date, ...slot });
    }
  }
  await prisma.eventSlot.createMany({ data: eventSlots });

  const createdSlots = await prisma.eventSlot.findMany({
    where: { eventId: fair.id },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  const signups: { slotId: string; agentId: string }[] = [];

  // Fill the first slot to capacity *without* the demo agent, so they see a
  // genuinely full slot they cannot join. Put them in the second slot instead
  // so "You're in" is demoable too.
  if (createdSlots[0]) {
    for (const agent of [agents[1], agents[2], agents[3]]) {
      signups.push({ slotId: createdSlots[0].id, agentId: agent.id });
    }
  }
  if (createdSlots[1]) {
    signups.push({ slotId: createdSlots[1].id, agentId: agents[0].id });
  }

  for (const slot of createdSlots.slice(2)) {
    const taken = new Set<string>();
    const count = Math.floor(rand() * slot.capacity);
    for (let i = 0; i < count; i++) {
      const agent = pick(agents);
      if (taken.has(agent.id)) continue;
      taken.add(agent.id);
      signups.push({ slotId: slot.id, agentId: agent.id });
    }
  }
  await prisma.eventSignup.createMany({ data: signups });
  console.log(
    `Created 1 event with ${createdSlots.length} slots and ${signups.length} signups`,
  );

  console.log(`
Seed complete.

  Admin   admin@skylineproperties.my   /  ${PASSWORD}
  Agent   faizal@skylineproperties.my  /  ${PASSWORD}   (richest demo data)

  Other agents: weiming, priya, sokcheng, hafiz, sarah, ravi, kahwai
                (all @skylineproperties.my, same password)
`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
