function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, seed) {
  const rng = mulberry32(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateSchedule(people, slots, options = {}) {
  if (!people || !slots || people.length === 0 || slots.length === 0) {
    return { schedule: [], ledger: {} };
  }

  const seed = options.seed != null ? options.seed : Date.now();
  const rng = mulberry32(seed);

  const sortedSlots = [...slots].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );

  const ledger = {};
  for (const p of people) {
    ledger[p.id] = { cumulativeBurden: 0, lastAssignmentIndex: -1 };
  }

  const schedule = [];

  for (let i = 0; i < sortedSlots.length; i++) {
    const slot = sortedSlots[i];

    const available = people.filter(
      (p) =>
        !p.blackoutDates ||
        !p.blackoutDates.includes(slot.date)
    );

    if (available.length === 0) {
      schedule.push({
        date: slot.date,
        burdenWeight: slot.burdenWeight,
        assignedPersonId: null,
      });
      continue;
    }

    const candidates = available.map((p) => {
      const l = ledger[p.id];
      const ratio =
        p.capacityWeight > 0
          ? l.cumulativeBurden / p.capacityWeight
          : Infinity;
      const timeSinceLast =
        l.lastAssignmentIndex === -1
          ? Infinity
          : i - l.lastAssignmentIndex;
      return { person: p, ratio, timeSinceLast };
    });

    const minRatio = Math.min(...candidates.map((c) => c.ratio));
    let tied = candidates.filter((c) => c.ratio === minRatio);

    if (tied.length > 1) {
      const maxTimeSince = Math.max(...tied.map((c) => c.timeSinceLast));
      tied = tied.filter((c) => c.timeSinceLast === maxTimeSince);
    }

    let chosen;
    if (tied.length > 1) {
      const rand = rng();
      const index = Math.floor(rand * tied.length);
      chosen = tied[index].person;
    } else {
      chosen = tied[0].person;
    }

    schedule.push({
      date: slot.date,
      burdenWeight: slot.burdenWeight,
      assignedPersonId: chosen.id,
    });

    ledger[chosen.id].cumulativeBurden += slot.burdenWeight;
    ledger[chosen.id].lastAssignmentIndex = i;
  }

  return { schedule, ledger };
}

function applySwap(schedule, ledger, slotIndexA, slotIndexB) {
  if (
    slotIndexA < 0 ||
    slotIndexA >= schedule.length ||
    slotIndexB < 0 ||
    slotIndexB >= schedule.length ||
    slotIndexA === slotIndexB
  ) {
    return { schedule, ledger };
  }

  const slotA = schedule[slotIndexA];
  const slotB = schedule[slotIndexB];

  if (
    slotA.assignedPersonId === null ||
    slotB.assignedPersonId === null
  ) {
    return { schedule, ledger };
  }

  if (slotA.assignedPersonId === slotB.assignedPersonId) {
    return { schedule, ledger };
  }

  const personA = slotA.assignedPersonId;
  const personB = slotB.assignedPersonId;

  slotA.assignedPersonId = personB;
  slotB.assignedPersonId = personA;

  ledger[personA].cumulativeBurden +=
    slotB.burdenWeight - slotA.burdenWeight;
  ledger[personB].cumulativeBurden +=
    slotA.burdenWeight - slotB.burdenWeight;

  return { schedule, ledger };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { generateSchedule, applySwap, mulberry32, seededShuffle };
}
