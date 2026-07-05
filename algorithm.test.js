const { generateSchedule, applySwap, mulberry32, seededShuffle } = require("./algorithm.js");

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error("FAIL:", message);
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${message} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertDeepEqual(actual, expected, message) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${message}`);
    console.error("  expected:", expected);
    console.error("  actual:  ", actual);
  }
}

// -------------------------------------------------------------------
// 1. Basic assignment — 2 people, equal weight, no blackouts
// -------------------------------------------------------------------
{
  const people = [
    { id: "alice", name: "Alice", capacityWeight: 1, blackoutDates: [] },
    { id: "bob", name: "Bob", capacityWeight: 1, blackoutDates: [] },
  ];
  const slots = [
    { date: "2024-01-01", burdenWeight: 1 },
    { date: "2024-01-08", burdenWeight: 1 },
    { date: "2024-01-15", burdenWeight: 1 },
    { date: "2024-01-22", burdenWeight: 1 },
  ];

  const { schedule, ledger } = generateSchedule(people, slots, { seed: 42 });

  assertEqual(schedule.length, 4, "schedule length for 4 slots");
  schedule.forEach((s, i) => {
    assert(s.assignedPersonId !== null, `slot ${i} has an assignment`);
    assert(s.date !== undefined, `slot ${i} has a date`);
    assert(s.burdenWeight === 1, `slot ${i} burdenWeight is 1`);
  });

  const aliceSlots = schedule.filter((s) => s.assignedPersonId === "alice").length;
  const bobSlots = schedule.filter((s) => s.assignedPersonId === "bob").length;
  assertEqual(aliceSlots + bobSlots, 4, "all slots assigned to alice or bob");
  assert(Math.abs(aliceSlots - bobSlots) <= 1, "roughly equal distribution");
}

// -------------------------------------------------------------------
// 2. Weighted assignment — higher capacity → more assignments
// -------------------------------------------------------------------
{
  const people = [
    { id: "alice", name: "Alice", capacityWeight: 3, blackoutDates: [] },
    { id: "bob", name: "Bob", capacityWeight: 1, blackoutDates: [] },
  ];
  const slots = [
    { date: "2024-01-01", burdenWeight: 1 },
    { date: "2024-01-08", burdenWeight: 1 },
    { date: "2024-01-15", burdenWeight: 1 },
    { date: "2024-01-22", burdenWeight: 1 },
  ];

  const { schedule } = generateSchedule(people, slots, { seed: 42 });

  const aliceCount = schedule.filter((s) => s.assignedPersonId === "alice").length;
  const bobCount = schedule.filter((s) => s.assignedPersonId === "bob").length;
  assert(aliceCount > bobCount, "Alice (weight 3) gets more slots than Bob (weight 1)");
  assertEqual(aliceCount + bobCount, 4, "all slots assigned");
}

// -------------------------------------------------------------------
// 3. Blackout dates
// -------------------------------------------------------------------
{
  const people = [
    { id: "alice", name: "Alice", capacityWeight: 1, blackoutDates: ["2024-01-08"] },
    { id: "bob", name: "Bob", capacityWeight: 1, blackoutDates: [] },
  ];
  const slots = [
    { date: "2024-01-01", burdenWeight: 1 },
    { date: "2024-01-08", burdenWeight: 1 },
    { date: "2024-01-15", burdenWeight: 1 },
  ];

  const { schedule } = generateSchedule(people, slots, { seed: 42 });

  // Alice is blacked out on Jan 8, so Bob must get it
  const jan8 = schedule.find((s) => s.date === "2024-01-08");
  assertEqual(jan8.assignedPersonId, "bob", "Bob gets Jan 8 (Alice blacked out)");
  assertEqual(schedule.length, 3, "all 3 slots present");
}

// -------------------------------------------------------------------
// 4. No one available for a slot
// -------------------------------------------------------------------
{
  const people = [
    { id: "alice", name: "Alice", capacityWeight: 1, blackoutDates: ["2024-01-01"] },
  ];
  const slots = [{ date: "2024-01-01", burdenWeight: 1 }];

  const { schedule } = generateSchedule(people, slots, { seed: 42 });
  assertEqual(schedule[0].assignedPersonId, null, "null when no one available");
}

// -------------------------------------------------------------------
// 5. applySwap — two people swap, ledger adjusts
// -------------------------------------------------------------------
{
  const people = [
    { id: "alice", name: "Alice", capacityWeight: 1, blackoutDates: [] },
    { id: "bob", name: "Bob", capacityWeight: 1, blackoutDates: [] },
  ];
  const slots = [
    { date: "2024-01-01", burdenWeight: 1 },
    { date: "2024-01-08", burdenWeight: 3 },
  ];

  const result = generateSchedule(people, slots, { seed: 42 });
  let { schedule, ledger } = result;

  const aliceBurdenBefore = ledger["alice"].cumulativeBurden;
  const bobBurdenBefore = ledger["bob"].cumulativeBurden;

  const aliceSlot = schedule.findIndex((s) => s.assignedPersonId === "alice");
  const bobSlot = schedule.findIndex((s) => s.assignedPersonId === "bob");

  applySwap(schedule, ledger, aliceSlot, bobSlot);

  assertEqual(schedule[aliceSlot].assignedPersonId, "bob", "after swap, aliceSlot has bob");
  assertEqual(schedule[bobSlot].assignedPersonId, "alice", "after swap, bobSlot has alice");

  const slotAWeight = schedule[aliceSlot].burdenWeight;
  const slotBWeight = schedule[bobSlot].burdenWeight;

  const aliceBurdenAfter = ledger["alice"].cumulativeBurden;
  const bobBurdenAfter = ledger["bob"].cumulativeBurden;

  assertEqual(
    aliceBurdenAfter,
    aliceBurdenBefore - slotAWeight + slotBWeight,
    "alice ledger adjusted correctly after swap"
  );
  assertEqual(
    bobBurdenAfter,
    bobBurdenBefore - slotBWeight + slotAWeight,
    "bob ledger adjusted correctly after swap"
  );
}

// -------------------------------------------------------------------
// 6. Sorting by date
// -------------------------------------------------------------------
{
  const people = [{ id: "a", name: "A", capacityWeight: 1, blackoutDates: [] }];
  const slots = [
    { date: "2024-03-01", burdenWeight: 1 },
    { date: "2024-01-01", burdenWeight: 1 },
    { date: "2024-02-01", burdenWeight: 1 },
  ];

  const { schedule } = generateSchedule(people, slots, { seed: 42 });
  assertEqual(schedule[0].date, "2024-01-01", "chronological order — first");
  assertEqual(schedule[1].date, "2024-02-01", "chronological order — second");
  assertEqual(schedule[2].date, "2024-03-01", "chronological order — third");
}

// -------------------------------------------------------------------
// 7. Seeded PRNG determinism
// -------------------------------------------------------------------
{
  const people = [
    { id: "a", name: "A", capacityWeight: 1, blackoutDates: [] },
    { id: "b", name: "B", capacityWeight: 1, blackoutDates: [] },
    { id: "c", name: "C", capacityWeight: 1, blackoutDates: [] },
  ];
  const slots = Array.from({ length: 9 }, (_, i) => ({
    date: `2024-01-${String(i + 1).padStart(2, "0")}`,
    burdenWeight: 1,
  }));

  const r1 = generateSchedule(people, slots, { seed: 123 });
  const r2 = generateSchedule(people, slots, { seed: 123 });
  const r3 = generateSchedule(people, slots, { seed: 456 });

  assertDeepEqual(r1.schedule, r2.schedule, "same seed → same schedule");
  const matches = r1.schedule.filter(
    (s, i) => s.assignedPersonId === r3.schedule[i].assignedPersonId
  ).length;
  assert(matches < 9, "different seed → different schedule (almost certainly)");
}

// -------------------------------------------------------------------
// 8. Seeded shuffle
// -------------------------------------------------------------------
{
  const arr = [1, 2, 3, 4, 5];
  const s1 = seededShuffle(arr, 42);
  const s2 = seededShuffle(arr, 42);
  const s3 = seededShuffle(arr, 99);

  assertDeepEqual(s1, s2, "seededShuffle same seed → same result");
  const eq = s1.every((v, i) => v === s3[i]);
  assert(!eq, "seededShuffle different seed → different result (almost certainly)");
  assertDeepEqual(arr, [1, 2, 3, 4, 5], "seededShuffle does not mutate original");
}

// -------------------------------------------------------------------
// Summary
// -------------------------------------------------------------------
console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
