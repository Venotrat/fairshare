(function () {
  "use strict";

  /* ---- State ---- */
  let state = {
    people: [],
    slots: [],
    schedule: [],
    ledger: {},
    seed: null,
  };

  const STORAGE_KEY = "fairshare-state";

  /* ---- DOM refs ---- */
  const $ = (s, ctx) => (ctx || document).querySelector(s);
  const $$ = (s, ctx) => [...(ctx || document).querySelectorAll(s)];

  const personForm = $("#personForm");
  const personName = $("#personName");
  const capacityWeight = $("#capacityWeight");
  const blackoutDates = $("#blackoutDates");
  const peopleList = $("#peopleList");
  const clearPeopleBtn = $("#clearPeopleBtn");

  const slotForm = $("#slotForm");
  const slotDate = $("#slotDate");
  const burdenWeight = $("#burdenWeight");
  const slotsList = $("#slotsList");
  const clearSlotsBtn = $("#clearSlotsBtn");

  const recurStart = $("#recurStart");
  const recurWeeks = $("#recurWeeks");
  const recurBurden = $("#recurBurden");
  const genRecurringBtn = $("#genRecurringBtn");

  const presetsContainer = $("#presetsContainer");
  const generateBtn = $("#generateBtn");
  const resultsCard = $("#resultsCard");
  const scheduleContainer = $("#scheduleContainer");
  const ledgerContainer = $("#ledgerContainer");
  const swapA = $("#swapA");
  const swapB = $("#swapB");
  const swapBtn = $("#swapBtn");
  const clearScheduleBtn = $("#clearScheduleBtn");

  const exportBtn = $("#exportBtn");
  const importFile = $("#importFile");
  const exportJsonBtn = $("#exportJsonBtn");
  const importJsonBtn = $("#importJsonBtn");
  const darkToggle = $("#darkToggle");

  const toastContainer = $("#toastContainer");

  /* ---- Utils ---- */
  function toast(msg, duration) {
    duration = duration || 2500;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  }

  function addDays(dateStr, days) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function getDayOfWeek(dateStr) {
    return new Date(dateStr + "T00:00:00").getDay();
  }

  function nextWeekday(fromDate, targetDay) {
    let d = new Date(fromDate + "T00:00:00");
    while (d.getDay() !== targetDay) {
      d.setDate(d.getDate() + 1);
    }
    return d.toISOString().slice(0, 10);
  }

  /* ---- Persistence ---- */
  function saveState() {
    try {
      const data = {
        people: state.people,
        slots: state.slots,
        schedule: state.schedule,
        ledger: state.ledger,
        seed: state.seed,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn("Failed to save state", e);
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        state.people = data.people || [];
        state.slots = data.slots || [];
        state.schedule = data.schedule || [];
        state.ledger = data.ledger || {};
        state.seed = data.seed || null;
      }
    } catch (e) {
      console.warn("Failed to load state", e);
    }
  }

  /* ---- Dark mode ---- */
  function initDarkMode() {
    const stored = localStorage.getItem("fairshare-theme");
    if (stored === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      darkToggle.checked = true;
    } else if (stored === "light") {
      document.documentElement.setAttribute("data-theme", "light");
      darkToggle.checked = false;
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      document.documentElement.setAttribute("data-theme", "dark");
      darkToggle.checked = true;
    }
  }

  darkToggle.addEventListener("change", function () {
    const theme = this.checked ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("fairshare-theme", theme);
  });

  /* ---- People CRUD ---- */
  function renderPeople() {
    if (state.people.length === 0) {
      peopleList.innerHTML = '<li class="empty-state">No people added yet.</li>';
      return;
    }
    peopleList.innerHTML = state.people
      .map(
        (p) => `
      <li>
        <div class="list-item-info">
          <strong>${escHtml(p.name)}</strong>
          <span class="tag tag-capacity">Wt ${p.capacityWeight}</span>
          ${
            p.blackoutDates && p.blackoutDates.length
              ? p.blackoutDates.map((d) => `<span class="tag tag-blackout">${escHtml(d)}</span>`).join(" ")
              : ""
          }
        </div>
        <button class="btn btn-danger btn-sm" data-action="remove-person" data-id="${p.id}" aria-label="Remove ${escHtml(p.name)}">&times;</button>
      </li>`
      )
      .join("");
    saveState();
  }

  function addPerson(name, weight, blackouts) {
    const id = generateId();
    state.people.push({ id, name, capacityWeight: weight, blackoutDates: blackouts });
    renderPeople();
  }

  function removePerson(id) {
    state.people = state.people.filter((p) => p.id !== id);
    state.schedule = [];
    state.ledger = {};
    renderPeople();
    renderSchedule();
  }

  personForm.addEventListener("submit", function (e) {
    e.preventDefault();
    const name = personName.value.trim();
    if (!name) return;
    const weight = parseInt(capacityWeight.value, 10) || 1;
    const raw = blackoutDates.value.trim();
    const blackouts = raw
      ? raw
          .split(/[,\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    addPerson(name, weight, blackouts);
    personForm.reset();
    capacityWeight.value = 1;
    personName.focus();
  });

  peopleList.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-action='remove-person']");
    if (btn) removePerson(btn.dataset.id);
  });

  clearPeopleBtn.addEventListener("click", function () {
    if (state.people.length === 0) return;
    if (confirm("Remove all people?")) {
      state.people = [];
      state.schedule = [];
      state.ledger = {};
      renderPeople();
      renderSchedule();
    }
  });

  /* ---- Slots CRUD ---- */
  function renderSlots() {
    if (state.slots.length === 0) {
      slotsList.innerHTML = '<li class="empty-state">No slots added yet.</li>';
      return;
    }
    slotsList.innerHTML = state.slots
      .map(
        (s, i) => `
      <li>
        <div class="list-item-info">
          <span>#${i}</span>
          <strong>${escHtml(formatDate(s.date))}</strong>
          <span class="tag burden-badge">${s.burdenWeight}</span>
        </div>
        <button class="btn btn-danger btn-sm" data-action="remove-slot" data-index="${i}" aria-label="Remove slot #${i}">&times;</button>
      </li>`
      )
      .join("");
    saveState();
  }

  function addSlot(date, burden) {
    state.slots.push({ date, burdenWeight: burden });
    state.schedule = [];
    state.ledger = {};
    renderSlots();
    renderSchedule();
  }

  function removeSlot(index) {
    state.slots.splice(index, 1);
    state.schedule = [];
    state.ledger = {};
    renderSlots();
    renderSchedule();
  }

  slotForm.addEventListener("submit", function (e) {
    e.preventDefault();
    const date = slotDate.value;
    if (!date) return;
    const burden = parseInt(burdenWeight.value, 10) || 1;
    addSlot(date, burden);
    slotForm.reset();
    burdenWeight.value = 1;
    slotDate.value = new Date().toISOString().slice(0, 10);
    slotDate.focus();
  });

  slotsList.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-action='remove-slot']");
    if (btn) removeSlot(parseInt(btn.dataset.index, 10));
  });

  clearSlotsBtn.addEventListener("click", function () {
    if (state.slots.length === 0) return;
    if (confirm("Remove all slots?")) {
      state.slots = [];
      state.schedule = [];
      state.ledger = {};
      renderSlots();
      renderSchedule();
    }
  });

  /* ---- Recurring weekly slots ---- */
  genRecurringBtn.addEventListener("click", function () {
    const start = recurStart.value;
    if (!start) {
      toast("Select a start date first.");
      return;
    }
    const weeks = parseInt(recurWeeks.value, 10) || 4;
    const burden = parseInt(recurBurden.value, 10) || 1;
    const dayOfWeek = getDayOfWeek(start);
    for (let w = 0; w < weeks; w++) {
      const date = addDays(start, w * 7);
      addSlot(date, burden);
    }
    toast(`Added ${weeks} weekly slots starting ${formatDate(start)}`);
  });

  /* ---- Presets ---- */
  const PRESET_FILES = ["carpool", "chores", "on-call"];

  async function loadPresets() {
    presetsContainer.innerHTML = '<span style="color:var(--text-secondary);font-size:0.85rem;">Loading...</span>';
    for (const name of PRESET_FILES) {
      try {
        const resp = await fetch(`examples/${name}.json`);
        if (!resp.ok) throw new Error("Not found");
        const data = await resp.json();
        const btn = document.createElement("button");
        btn.className = "btn btn-secondary";
        btn.textContent = data.name || name;
        btn.dataset.preset = JSON.stringify(data);
        btn.title = data.description || "";
        btn.addEventListener("click", function () {
          applyPreset(data);
        });
        presetsContainer.appendChild(btn);
      } catch {
        console.warn("Failed to load preset:", name);
        const btn = document.createElement("button");
        btn.className = "btn btn-secondary";
        btn.textContent = name;
        btn.disabled = true;
        btn.title = "Example not available";
        presetsContainer.appendChild(btn);
      }
    }
  }

  function applyPreset(data) {
    state.people = data.people.map((p) => ({
      ...p,
      blackoutDates: p.blackoutDates || [],
    }));
    state.slots = data.slots.map((s) => ({
      date: s.date,
      burdenWeight: s.burdenWeight,
    }));
    state.schedule = [];
    state.ledger = {};
    renderPeople();
    renderSlots();
    renderSchedule();
    toast(`Loaded "${data.name}" example`);
  }

  /* ---- Generate Schedule ---- */
  generateBtn.addEventListener("click", function () {
    if (state.people.length === 0) {
      toast("Add at least one person.");
      return;
    }
    if (state.slots.length === 0) {
      toast("Add at least one slot.");
      return;
    }
    state.seed = state.seed || Date.now();
    const result = generateSchedule(state.people, state.slots, { seed: state.seed });
    state.schedule = result.schedule;
    state.ledger = result.ledger;
    renderSchedule();
    saveState();
    resultsCard.style.display = "";
    resultsCard.scrollIntoView({ behavior: "smooth" });
    toast("Schedule generated!");
  });

  /* ---- Display Schedule ---- */
  function renderSchedule() {
    if (!state.schedule || state.schedule.length === 0) {
      resultsCard.style.display = "none";
      return;
    }
    resultsCard.style.display = "";

    const maxBurden = Math.max(1, ...Object.values(state.ledger).map((l) => l.cumulativeBurden));

    scheduleContainer.innerHTML = `
      <div class="schedule-wrap">
      <table class="schedule-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Date</th>
            <th>Burden</th>
            <th>Assigned To</th>
          </tr>
        </thead>
        <tbody>
          ${state.schedule
            .map(
              (s, i) => `
            <tr>
              <td>${i}</td>
              <td>${escHtml(formatDate(s.date))}</td>
              <td><span class="burden-badge">${s.burdenWeight}</span></td>
              <td>${
                s.assignedPersonId
                  ? escHtml(getPersonName(s.assignedPersonId))
                  : '<span class="unassigned">No one available</span>'
              }</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
      </div>
    `;

    ledgerContainer.innerHTML = `
      <h3>Cumulative Burden</h3>
      <div class="ledger-summary">
        ${state.people
          .map((p) => {
            const l = state.ledger[p.id] || { cumulativeBurden: 0 };
            const pct = maxBurden > 0 ? (l.cumulativeBurden / maxBurden) * 100 : 0;
            const ratio =
              p.capacityWeight > 0
                ? (l.cumulativeBurden / p.capacityWeight).toFixed(2)
                : "0.00";
            return `
            <div class="ledger-card">
              <div class="name">${escHtml(p.name)}</div>
              <div class="burden">${l.cumulativeBurden}</div>
              <div class="ratio">ratio ${ratio}</div>
              <div class="cumulative-bar" style="margin-top:0.5rem;">
                <div class="cumulative-bar-fill" style="width:${pct}%"></div>
              </div>
            </div>`;
          })
          .join("")}
      </div>
    `;
  }

  function getPersonName(id) {
    const p = state.people.find((p) => p.id === id);
    return p ? p.name : "Unknown";
  }

  /* ---- Swap ---- */
  swapBtn.addEventListener("click", function () {
    const a = parseInt(swapA.value, 10);
    const b = parseInt(swapB.value, 10);
    if (isNaN(a) || isNaN(b)) {
      toast("Enter two slot numbers.");
      return;
    }
    if (
      a < 0 ||
      b < 0 ||
      a >= state.schedule.length ||
      b >= state.schedule.length
    ) {
      toast("Slot numbers out of range.");
      return;
    }
    if (a === b) {
      toast("Pick two different slots.");
      return;
    }
    applySwap(state.schedule, state.ledger, a, b);
    renderSchedule();
    saveState();
    toast(`Swapped slot #${a} with slot #${b}`);
    swapA.value = "";
    swapB.value = "";
  });

  clearScheduleBtn.addEventListener("click", function () {
    state.schedule = [];
    state.ledger = {};
    renderSchedule();
    saveState();
  });

  /* ---- Export / Import ---- */
  function exportJSON() {
    const data = {
      people: state.people,
      slots: state.slots,
      schedule: state.schedule,
      ledger: state.ledger,
      seed: state.seed,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fairshare-config.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("Config exported");
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const data = JSON.parse(e.target.result);
        if (!data.people || !data.slots) {
          throw new Error("Invalid format");
        }
        state.people = data.people.map((p) => ({
          ...p,
          blackoutDates: p.blackoutDates || [],
        }));
        state.slots = data.slots.map((s) => ({
          date: s.date,
          burdenWeight: s.burdenWeight,
        }));
        state.schedule = data.schedule || [];
        state.ledger = data.ledger || {};
        state.seed = data.seed || null;
        renderPeople();
        renderSlots();
        renderSchedule();
        toast("Config imported");
      } catch (err) {
        toast("Invalid JSON file");
        console.error(err);
      }
    };
    reader.readAsText(file);
  }

  exportBtn.addEventListener("click", exportJSON);
  exportJsonBtn.addEventListener("click", exportJSON);

  importFile.addEventListener("change", function () {
    if (this.files[0]) importJSON(this.files[0]);
    this.value = "";
  });
  importJsonBtn.addEventListener("change", function () {
    if (this.files[0]) importJSON(this.files[0]);
    this.value = "";
  });

  /* ---- HTML escape ---- */
  function escHtml(str) {
    const div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  /* ---- Init ---- */
  loadState();
  initDarkMode();
  renderPeople();
  renderSlots();
  renderSchedule();
  loadPresets();

  // Set default dates
  const today = new Date();
  slotDate.value = today.toISOString().slice(0, 10);
  recurStart.value = today.toISOString().slice(0, 10);
})();
