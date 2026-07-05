# Fairshare

A fair, weighted round-robin scheduler for any recurring-turn problem — carpool, chores, on-call rotation, and more.

> **[Try the live demo](https://Venotrat.github.io/fairshare)**

## Why

Existing tools are either a random spin-wheel with no memory, or a paid app locked to one use case. Fairshare is a free, open algorithm that works for any recurring-turn problem — carpools, chores, on-call rotations, dog-sitting rosters, you name it. Your data never leaves your browser.

## How the algorithm works

At its core, Fairshare uses **Weighted Round Robin** with a **running ledger**:

1. Each person has a `capacityWeight` — higher weight means they can take on more burden.
2. Each slot has a `burdenWeight` — harder tasks count more.
3. For every slot (in chronological order), Fairshare filters out people with blackout dates, then picks the person with the **lowest ratio of cumulative burden to capacity weight**.
4. Ties are broken by **longest time since last assignment**, then by a **seeded random pick** (deterministic when you reuse the same seed).

The full algorithm is in [algorithm.js](algorithm.js) — a standalone, dependency-free function you can inspect yourself rather than trusting a black box.

## Use it

Open the **[live site](https://Venotrat.github.io/fairshare)** and try one of the three built-in presets:

| Preset | What it models |
|--------|---------------|
| **Carpool** | Weekly rotating driver; Alice lives farthest so she drives less often |
| **Chores** | Rotating kitchen cleanup with weekend deep-clean slots (burden ×2) |
| **On-Call** | Engineer weekend rotation with seniority weighting and day/night burden |

You can also build your own configuration from scratch, generate recurring weekly slots, swap assignments, and export/import your data as JSON.

## Use just the engine

Don't want the UI? `algorithm.js` is a standalone, dependency-free function you can drop into any Node.js or browser project.

```js
const { generateSchedule } = require("./algorithm.js");

const people = [
  { id: "a", name: "Alice", capacityWeight: 2, blackoutDates: [] },
  { id: "b", name: "Bob", capacityWeight: 1, blackoutDates: ["2026-07-20"] },
];

const slots = [
  { date: "2026-07-06", burdenWeight: 1 },
  { date: "2026-07-13", burdenWeight: 1 },
];

const { schedule, ledger } = generateSchedule(people, slots, { seed: 42 });
console.log(schedule);
// -> [{ date: "2026-07-06", burdenWeight: 1, assignedPersonId: "a" }, ...]
```

## Contributing

Ideas for new example presets, UI improvements, or edge cases in the algorithm are welcome via PR. See the [open issues](https://github.com/Venotrat/fairshare/issues) for current ideas.

## License

MIT — see [LICENSE](LICENSE).

---

## Deploying to GitHub Pages

1. Push this repository to GitHub (e.g., `https://github.com/Venotrat/fairshare`).
2. Go to the repo **Settings → Pages**.
3. Under **Source**, select **Deploy from a branch**.
4. Choose the `main` branch and `/` (root folder), then click **Save**.
5. After a minute or two, your site will be live at `https://Venotrat.github.io/fairshare`.

That's it — no build tools, no framework, no configuration files needed.
