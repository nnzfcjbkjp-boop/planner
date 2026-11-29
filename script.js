const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "routine_ref_design_v1";
const DAY_LABELS = ["M", "D", "W", "D", "V", "Z", "Z"];
const DAY_NAMES = ["Zondag", "Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag"];
const PRIORITIES = ["high", "medium", "low"];
const PRIORITY_LABELS = { high: "Hoog", medium: "Midden", low: "Laag", none: "Geen" };

const iso = (date) => {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const today = () => iso(new Date());

const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const makeId = () =>
  (window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(16).slice(2));

let activeTab = "home";
let currentView = "home";
let editingId = null;
let todoFilter = "today";
let calendarDate = new Date();
let selectedDate = today();
let data = loadData();

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");

    if (Array.isArray(saved)) {
      return saved.map((item) => ({
        ...item,
        done: Array.isArray(item.done) ? item.done : [],
        priority: item.priority || "none"
      }));
    }
  } catch (error) {
    console.warn("Plannergegevens konden niet worden gelezen:", error);
  }

  return [
    {
      id: "a",
      type: "routine",
      name: "Yoga class",
      icon: "🧘",
      days: [1, 3, 5],
      time: "",
      done: [],
      priority: "medium"
    },
    {
      id: "b",
      type: "routine",
      name: "Write my journey",
      icon: "✏️",
      days: [1, 2, 3, 4, 5, 6],
      time: "",
      done: [],
      priority: "low"
    },
    {
      id: "c",
      type: "routine",
      name: "Clean my flat",
      icon: "🧹",
      days: [3, 6],
      time: "",
      done: [],
      priority: "low"
    },
    {
      id: "d",
      type: "routine",
      name: "Cook dinner",
      icon: "🍲",
      days: [5],
      time: "",
      done: [],
      priority: "medium"
    }
  ];
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.style.display = "none";
  }, 1900);
}

function dateLabel(dateString) {
  if (!dateString) return "";

  return new Date(dateString + "T12:00:00").toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short"
  });
}

function isDone(item, date = today()) {
  return (item.done || []).includes(date);
}

function priorityBadge(priority) {
  if (!priority || priority === "none") return "";

  return `<span class="priority ${priority}">${PRIORITY_LABELS[priority]}</span>`;
}

/* =========================================================
   TODO HERHALING
   ========================================================= */

function todoOccursOn(item, dateString) {
  if (!item.date || dateString < item.date) return false;

  const repeat = item.repeat || "none";

  if (repeat === "none") {
    return item.date === dateString;
  }

  const start = new Date(item.date + "T12:00:00");
  const current = new Date(dateString + "T12:00:00");

  if (repeat === "daily") {
    return true;
  }

  if (repeat === "weekly") {
    return start.getDay() === current.getDay();
  }

  if (repeat === "monthly") {
    const lastDay = new Date(
      current.getFullYear(),
      current.getMonth() + 1,
      0
    ).getDate();

    return current.getDate() === Math.min(start.getDate(), lastDay);
  }

  return item.date === dateString;
}

function itemsForDate(dateString) {
  const weekday = new Date(dateString + "T12:00:00").getDay();

  return data.flatMap((item) => {
    if (
      item.type === "routine" &&
      (item.days || []).includes(weekday)
    ) {
      return [{
        ...item,
        occurrenceDate: dateString
      }];
    }

    if (
      item.type === "todo" &&
      todoOccursOn(item, dateString)
    ) {
      return [{
        ...item,
        date: dateString,
        occurrenceDate: dateString
      }];
    }

    return [];
  });
}

function countOpen(items, dateString = today()) {
  return items.filter((item) => !isDone(item, dateString)).length;
}

/* =========================================================
   NAVIGATIE
   ========================================================= */

function setHeader(title, eyebrow = "ROUTINE PLANNER") {
  $("headerTitle").textContent = title;
  $("headerDate").textContent = eyebrow;
}

function setActiveNav(tab) {
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });
}

function setPage(view, tab = activeTab) {
  currentView = view;
  activeTab = tab;

  setActiveNav(tab);

  $("fab").style.display = [
    "home",
    "todo",
    "routine",
    "event",
    "checklist"
  ].includes(view) ? "grid" : "none";

  render();
}

/* =========================================================
   RIJEN
   ========================================================= */

function taskRow(item, dateString = today()) {
  const done = isDone(item, dateString);

  const meta = [
    item.time,
    item.date && item.date !== dateString
      ? dateLabel(item.date)
      : ""
  ].filter(Boolean).join(" · ");

  return `
    <div class="task-row ${done ? "completed" : ""}">
      <input
        class="check"
        type="checkbox"
        data-toggle="${escapeHTML(item.id)}"
        data-date="${dateString}"
        ${done ? "checked" : ""}
        aria-label="Taak afronden"
      >

      <div class="task-copy">
        <div class="task-name">
          ${escapeHTML(item.icon || "")}
          ${escapeHTML(item.name)}
        </div>

        ${meta ? `
          <div class="task-meta">
            ${escapeHTML(meta)}
          </div>
        ` : ""}
      </div>

      ${priorityBadge(item.priority)}

      <button
        class="row-action"
        data-edit="${escapeHTML(item.id)}"
        aria-label="Bewerken"
      >···</button>
    </div>
  `;
}

function routineRow(item) {
  const days = (item.days || [])
    .map((day) => DAY_LABELS[(day + 6) % 7])
    .join(" ");

  return `
    <div class="routine-row">
      <div class="row-icon">
        ${escapeHTML(item.icon || "↻")}
      </div>

      <div class="row-copy">
        <div class="row-title">
          ${escapeHTML(item.name)}
        </div>

        <div class="row-sub">
          ${escapeHTML(days)}
          ${item.time ? " · " + escapeHTML(item.time) : ""}
        </div>
      </div>

      ${priorityBadge(item.priority)}

      <button
        class="row-action"
        data-edit="${escapeHTML(item.id)}"
        aria-label="Bewerken"
      >›</button>
    </div>
  `;
}

function eventRow(item) {
  return `
    <div class="event-row">
      <div class="row-icon">▦</div>

      <div class="row-copy">
        <div class="row-title">
          ${escapeHTML(item.name)}
        </div>

        <div class="row-sub">
          ${dateLabel(item.date)}
          ${item.time ? " · " + escapeHTML(item.time) : ""}
          ${item.location ? " · " + escapeHTML(item.location) : ""}
        </div>
      </div>

      <button
        class="row-action"
        data-edit="${escapeHTML(item.id)}"
        aria-label="Bewerken"
      >›</button>
    </div>
  `;
}

/* =========================================================
   HOME
   ========================================================= */

function renderHome() {
  const now = new Date();
  const todayItems = itemsForDate(today());
  const openCount = countOpen(todayItems);

  const highCount = data.filter((item) =>
    item.type === "todo" &&
    item.priority === "high" &&
    !isDone(item, item.date || today())
  ).length;

  const upcoming = data
    .filter((item) =>
      item.type === "event" &&
      item.date >= today()
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const tasks = todayItems.slice(0, 4);

  setHeader(
    "Routine Planner",
    now.toLocaleDateString("nl-NL", {
      weekday: "long",
      day: "numeric",
      month: "long"
    })
  );

  $("view").innerHTML = `
    <div class="stats-grid">

      <div class="stat-card">
        <div class="stat-number">${openCount}</div>
        <div class="stat-label">Open taken<br>vandaag</div>
      </div>

      <div class="stat-card">
        <div class="stat-number">${highCount}</div>
        <div class="stat-label">Hoge<br>prioriteiten</div>
      </div>

      <div class="stat-card">
        <div class="stat-number">${upcoming.length}</div>
        <div class="stat-label">Aankomende<br>events</div>
      </div>

    </div>

    <div class="section-head">
      <h2>Prioriteiten</h2>
      <button class="text-link" data-view="priorities">
        Bekijk alles ›
      </button>
    </div>

    <div class="priority-grid">
      ${PRIORITIES.map((priority) => {
        const count = data.filter((item) =>
          item.type === "todo" &&
          item.priority === priority &&
          !isDone(item, item.date || today())
        ).length;

        return `
          <button
            class="priority-card ${priority}"
            data-priority-view="${priority}"
          >
            <span class="flag">⚑</span>

            <span>
              <strong>${PRIORITY_LABELS[priority]}</strong>
              <small>
                ${count} openstaande
                ${count === 1 ? "taak" : "taken"}
              </small>
            </span>

            <span class="row-action">›</span>
          </button>
        `;
      }).join("")}
    </div>

    <div class="section-head">
      <h2>Vandaag</h2>
      <button class="text-link" data-tab-link="todo">
        Bekijk alles ›
      </button>
    </div>

    <div class="task-list">
      ${tasks.length
        ? tasks.map((item) => taskRow(item)).join("")
        : `<div class="empty">Je hebt vandaag geen geplande taken.</div>`
      }
    </div>

    <div class="section-head">
      <h2>Komende events</h2>
      <button class="text-link" data-tab-link="event">
        Agenda ›
      </button>
    </div>

    <div class="event-list">
      ${upcoming.length
        ? upcoming.map(eventRow).join("")
        : `<div class="empty">Er staan nog geen events gepland.</div>`
      }
    </div>
  `;
}

/* =========================================================
   TODO
   ========================================================= */

function renderTodo() {
  setHeader("Todo", "TAKEN OVERZICHT");

  let list = [];

  if (todoFilter === "today") {
    list = itemsForDate(today());

  } else if (todoFilter === "week") {
    const start = new Date();

    start.setDate(
      start.getDate() - ((start.getDay() + 6) % 7)
    );

    for (let offset = 0; offset < 7; offset++) {
      const date = new Date(start);

      date.setDate(start.getDate() + offset);

      list.push(...itemsForDate(iso(date)));
    }

  } else {
    list = data.filter((item) =>
      item.type === "todo" ||
      item.type === "routine"
    );
  }

  list = [...list].sort((a, b) => {
    const order = {
      high: 0,
      medium: 1,
      low: 2,
      none: 3
    };

    return (
      order[a.priority || "none"] -
      order[b.priority || "none"]
    ) ||
    (a.date || "").localeCompare(b.date || "") ||
    a.name.localeCompare(b.name);
  });

  $("view").innerHTML = `
    <div class="segmented">

      <button
        data-filter="today"
        class="${todoFilter === "today" ? "active" : ""}"
      >Vandaag</button>

      <button
        data-filter="week"
        class="${todoFilter === "week" ? "active" : ""}"
      >Deze week</button>

      <button
        data-filter="all"
        class="${todoFilter === "all" ? "active" : ""}"
      >Alle taken</button>

    </div>

    <div class="task-list">
      ${list.length
        ? list.map((item) =>
            taskRow(
              item,
              item.occurrenceDate || item.date || today()
            )
          ).join("")
        : `<div class="empty">Geen taken gevonden. Voeg een taak toe met de plusknop.</div>`
      }
    </div>
  `;
}

/* =========================================================
   ROUTINES
   ========================================================= */

function renderRoutine() {
  setHeader("Routine", "JOUW TERUGKERENDE GEWOONTES");

  const routines = data.filter((item) =>
    item.type === "routine"
  );

  $("view").innerHTML = `
    <div class="section-head">
      <h2>Mijn routines</h2>
      <span class="task-meta">
        ${routines.length} routines
      </span>
    </div>

    <div class="routine-list">
      ${routines.length
        ? routines.map(routineRow).join("")
        : `<div class="empty">Nog geen routines toegevoegd.</div>`
      }
    </div>

    <div class="section-head">
      <h2>Deze week</h2>
    </div>

    <div class="card">
      <div class="row-sub">
        Je routines worden automatisch op de geselecteerde
        weekdagen aan je dagelijkse Todo toegevoegd.
        Vink ze af bij Todo om ze voor die dag te voltooien.
      </div>
    </div>
  `;
}

/* =========================================================
   AGENDA
   ========================================================= */

function renderCalendar() {
  setHeader("Agenda", "KALENDER EN EVENEMENTEN");

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;

  const daysInMonth = new Date(
    year,
    month + 1,
    0
  ).getDate();

  const cells = [];

  for (let i = 0; i < offset; i++) {
    cells.push(
      `<span class="calendar-date muted"></span>`
    );
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateString = iso(
      new Date(year, month, day)
    );

    const hasEvent = data.some((item) =>
      item.type === "event" &&
      item.date === dateString
    );

    cells.push(`
      <button
        class="calendar-date ${dateString === selectedDate ? "selected" : ""}"
        data-select-date="${dateString}"
      >
        ${day}${hasEvent ? " •" : ""}
      </button>
    `);
  }

  const events = data.filter((item) =>
    item.type === "event" &&
    item.date === selectedDate
  );

  $("view").innerHTML = `
    <div class="calendar-head">

      <button data-month="-1" aria-label="Vorige maand">
        ‹
      </button>

      <strong>
        ${calendarDate.toLocaleDateString("nl-NL", {
          month: "long",
          year: "numeric"
        })}
      </strong>

      <button data-month="1" aria-label="Volgende maand">
        ›
      </button>

    </div>

    <div class="calendar-grid">
      ${["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"]
        .map((day) =>
          `<div class="calendar-day">${day}</div>`
        ).join("")
      }

      ${cells.join("")}
    </div>

    <div class="section-head">
      <h2>
        ${selectedDate === today()
          ? "Vandaag"
          : dateLabel(selectedDate)
        }
      </h2>
    </div>

    <div class="event-list">
      ${events.length
        ? events.map(eventRow).join("")
        : `<div class="empty">Geen events op deze dag.</div>`
      }
    </div>

    <div class="section-head">
      <h2>Aankomend</h2>
    </div>

    <div class="event-list">
      ${data
        .filter((item) =>
          item.type === "event" &&
          item.date > selectedDate
        )
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5)
        .map(eventRow)
        .join("") ||
        `<div class="empty">Geen aankomende events.</div>`
      }
    </div>
  `;
}

/* =========================================================
   MORE
   ========================================================= */

function renderMore() {
  setHeader("More", "EXTRA ONDERDELEN");

  $("view").innerHTML = `
    <div class="more-grid">

      <button class="more-tile" data-view="checklist">
        <span>☷</span>
        <strong>Checklists</strong>
      </button>

      <button class="more-tile" data-view="priorities">
        <span>⚑</span>
        <strong>Prioriteiten</strong>
      </button>

      <button class="more-tile" data-view="notes">
        <span>▤</span>
        <strong>Notities</strong>
      </button>

      <button class="more-tile" data-view="settings">
        <span>⚙</span>
        <strong>Instellingen</strong>
      </button>

      <button class="more-tile" data-action="export">
        <span>⇧</span>
        <strong>Exporteer data</strong>
      </button>

      <button class="more-tile" data-action="import">
        <span>⇩</span>
        <strong>Importeer data</strong>
      </button>

    </div>

    <input
      type="file"
      id="importFile"
      accept="application/json,.json"
      hidden
    >
  `;
}

/* =========================================================
   CHECKLISTS
   ========================================================= */

function renderChecklist() {
  setHeader("Checklists", "LIJSTEN EN OVERZICHTEN");

  const lists = data.filter((item) =>
    item.type === "checklist"
  );

  $("view").innerHTML = `
    <div class="section-head">
      <h2>Mijn checklists</h2>
    </div>

    <div class="checklist-list">
      ${lists.length
        ? lists.map((item) => `
            <div class="list-row">

              <div class="row-icon">☷</div>

              <div class="row-copy">
                <div class="row-title">
                  ${escapeHTML(item.name)}
                </div>

                <div class="row-sub">
                  ${escapeHTML(item.description || "Checklist")}
                </div>
              </div>

              <button
                class="row-action"
                data-edit="${escapeHTML(item.id)}"
              >···</button>

            </div>
          `).join("")
        : `<div class="empty">Nog geen checklists. Voeg een lijst toe met de plusknop.</div>`
      }
    </div>
  `;
}

/* =========================================================
   PRIORITEITEN
   ========================================================= */

function renderPriorities(priority = null) {
  setHeader(
    priority ? PRIORITY_LABELS[priority] : "Prioriteiten",
    "TAKEN OP BELANGRIJKHEID"
  );

  const list = data.filter((item) =>
    item.type === "todo" &&
    (
      priority
        ? item.priority === priority
        : PRIORITIES.includes(item.priority)
    )
  );

  $("view").innerHTML = `
    <div class="priority-grid">

      ${PRIORITIES
        .filter((p) => !priority || p === priority)
        .map((p) => {
          const items = list.filter((item) =>
            item.priority === p
          );

          return `
            <div>

              <div class="section-head">
                <h2>${PRIORITY_LABELS[p]}</h2>

                <span class="task-meta">
                  ${items.length} taken
                </span>
              </div>

              <div class="task-list">
                ${items.length
                  ? items.map((item) =>
                      taskRow(item, item.date || today())
                    ).join("")
                  : `<div class="empty">Geen ${PRIORITY_LABELS[p].toLowerCase()}e prioriteiten.</div>`
                }
              </div>

            </div>
          `;
        }).join("")
      }

    </div>
  `;
}

/* =========================================================
   NOTITIES
   ========================================================= */

function renderNotes() {
  setHeader("Notities", "PERSOONLIJKE NOTITIES");

  const note = localStorage.getItem(
    "routine_planner_note_v1"
  ) || "";

  $("view").innerHTML = `
    <div class="form-panel">

      <div class="field">
        <label>Mijn notities</label>

        <textarea
          id="notesText"
          rows="10"
          placeholder="Schrijf hier je notities..."
        >${escapeHTML(note)}</textarea>
      </div>

      <button class="primary-btn" id="saveNotes">
        Notities opslaan
      </button>

    </div>
  `;
}

/* =========================================================
   INSTELLINGEN
   ========================================================= */

function renderSettings() {
  setHeader("Instellingen", "PLANNER BEHEREN");

  $("view").innerHTML = `
    <div class="form-panel">

      <h2>Gegevens</h2>

      <p class="task-meta">
        Je planner bewaart gegevens in de lokale opslag
        van deze browser. Gebruik export regelmatig om
        een reservekopie te maken.
      </p>

      <div class="form-actions">
        <button class="primary-btn" data-action="export">
          Exporteer gegevens
        </button>
      </div>

      <div class="form-actions">
        <button class="danger-btn" data-action="clear">
          Wis alle plannergegevens
        </button>
      </div>

    </div>
  `;
}

/* =========================================================
   RENDER
   ========================================================= */

function render() {
  const views = {
    home: renderHome,
    todo: renderTodo,
    routine: renderRoutine,
    event: renderCalendar,
    more: renderMore,
    checklist: renderChecklist,
    priorities: () => renderPriorities(),
    notes: renderNotes,
    settings: renderSettings
  };

  (views[currentView] || renderHome)();
}

/* =========================================================
   FORMULIEREN
   ========================================================= */

function openForm(item = null, forcedType = null) {
  editingId = item?.id || null;

  const type = forcedType ||
    item?.type ||
    (
      activeTab === "routine"
        ? "routine"
        : activeTab === "event"
          ? "event"
          : currentView === "checklist"
            ? "checklist"
            : "todo"
    );

  const days = item?.days || [];

  const title = item
    ? "Onderdeel bewerken"
    : ({
        todo: "Nieuwe taak",
        routine: "Nieuwe routine",
        event: "Nieuw event",
        checklist: "Nieuwe checklist"
      }[type]);

  const priority = item?.priority || "medium";
  const repeat = item?.repeat || "none";

  $("fab").style.display = "none";

  $("view").innerHTML = `
    <div class="form-panel">

      <h2>${title}</h2>

      <div class="field">
        <label>Naam</label>

        <input
          id="fName"
          maxlength="90"
          placeholder="Naam"
          value="${escapeHTML(item?.name || "")}"
        >
      </div>

      <div class="field">
        <label>Icoon (optioneel)</label>

        <input
          id="fIcon"
          maxlength="8"
          placeholder="Bijvoorbeeld ✨"
          value="${escapeHTML(item?.icon || "")}"
        >
      </div>

      ${type === "routine" ? `

        <div class="field">
          <label>Herhalen op</label>

          <div class="day-pick">
            ${DAY_LABELS.map((day, index) => {
              const actualDay = (index + 1) % 7;

              return `
                <label>
                  <input
                    type="checkbox"
                    value="${actualDay}"
                    ${days.includes(actualDay) ? "checked" : ""}
                  >
                  <span>${day}</span>
                </label>
              `;
            }).join("")}
          </div>
        </div>

        <div class="field">
          <label>Tijd (optioneel)</label>

          <input
            id="fTime"
            type="time"
            value="${escapeHTML(item?.time || "")}"
          >
        </div>

        <div class="field">
          <label>Prioriteit</label>
          <select id="fPriority">
            ${priorityOptions(priority)}
          </select>
        </div>

      ` : type === "event" ? `

        <div class="field">
          <label>Datum</label>

          <input
            id="fDate"
            type="date"
            value="${escapeHTML(item?.date || selectedDate || today())}"
          >
        </div>

        <div class="field">
          <label>Tijd (optioneel)</label>

          <input
            id="fTime"
            type="time"
            value="${escapeHTML(item?.time || "")}"
          >
        </div>

        <div class="field">
          <label>Locatie (optioneel)</label>

          <input
            id="fLocation"
            maxlength="100"
            value="${escapeHTML(item?.location || "")}"
            placeholder="Locatie"
          >
        </div>

      ` : type === "todo" ? `

        <div class="field">
          <label>Datum</label>

          <input
            id="fDate"
            type="date"
            value="${escapeHTML(item?.date || today())}"
          >
        </div>

        <div class="field">
          <label>Tijd (optioneel)</label>

          <input
            id="fTime"
            type="time"
            value="${escapeHTML(item?.time || "")}"
          >
        </div>

        <div class="field">
          <label>Prioriteit</label>

          <select id="fPriority">
            ${priorityOptions(priority)}
          </select>
        </div>

        <div class="field">
          <label>Herhaling</label>

          <select id="fRepeat">
            <option value="none" ${repeat === "none" ? "selected" : ""}>
              Eenmalig
            </option>

            <option value="daily" ${repeat === "daily" ? "selected" : ""}>
              Dagelijks
            </option>

            <option value="weekly" ${repeat === "weekly" ? "selected" : ""}>
              Wekelijks
            </option>

            <option value="monthly" ${repeat === "monthly" ? "selected" : ""}>
              Maandelijks
            </option>
          </select>
        </div>

      ` : `

        <div class="field">
          <label>Omschrijving (optioneel)</label>

          <textarea
            id="fDescription"
            rows="3"
            placeholder="Waarvoor is deze checklist?"
          >${escapeHTML(item?.description || "")}</textarea>
        </div>

      `}

      <div class="form-actions">
        <button class="secondary-btn" id="cancelForm">
          Annuleren
        </button>

        <button class="primary-btn" id="saveForm">
          Opslaan
        </button>
      </div>

      ${item ? `
        <div class="form-actions">
          <button class="danger-btn" id="deleteForm">
            Verwijderen
          </button>
        </div>
      ` : ""}

    </div>
  `;

  $("cancelForm").onclick = () => {
    render();

    $("fab").style.display = [
      "home",
      "todo",
      "routine",
      "event",
      "checklist"
    ].includes(currentView) ? "grid" : "none";
  };

  $("saveForm").onclick = () => {
    const name = $("fName").value.trim();

    if (!name) {
      showToast("Vul een naam in.");
      return;
    }

    const obj = {
      ...(item || {}),
      id: editingId || makeId(),
      type,
      name,
      icon: $("fIcon").value.trim(),
      done: item?.done || [],
      priority: item?.priority || "none"
    };

    if (type === "routine") {
      obj.days = [
        ...document.querySelectorAll(".day-pick input:checked")
      ].map((input) => Number(input.value));

      obj.time = $("fTime").value;
      obj.priority = $("fPriority").value;

      if (!obj.days.length) {
        showToast("Kies minimaal één dag.");
        return;
      }

    } else if (type === "todo") {
      obj.date = $("fDate").value || today();
      obj.time = $("fTime").value;
      obj.priority = $("fPriority").value;
      obj.repeat = $("fRepeat").value;

    } else if (type === "event") {
      obj.date = $("fDate").value || today();
      obj.time = $("fTime").value;
      obj.location = $("fLocation").value.trim();

    } else {
      obj.description = $("fDescription").value.trim();
    }

    if (editingId) {
      data = data.map((entry) =>
        entry.id === editingId ? obj : entry
      );
    } else {
      data.push(obj);
    }

    saveData();

    showToast("Opgeslagen");

    render();

    $("fab").style.display = [
      "home",
      "todo",
      "routine",
      "event",
      "checklist"
    ].includes(currentView) ? "grid" : "none";
  };

  if (item) {
    $("deleteForm").onclick = () => {
      if (
        confirm(
          "Weet je zeker dat je dit onderdeel wilt verwijderen?"
        )
      ) {
        data = data.filter((entry) =>
          entry.id !== item.id
        );

        saveData();
        render();

        $("fab").style.display = [
          "home",
          "todo",
          "routine",
          "event",
          "checklist"
        ].includes(currentView) ? "grid" : "none";

        showToast("Verwijderd");
      }
    };
  }
}

function priorityOptions(selected) {
  return `
    <option value="high" ${selected === "high" ? "selected" : ""}>
      Hoog
    </option>

    <option value="medium" ${selected === "medium" ? "selected" : ""}>
      Midden
    </option>

    <option value="low" ${selected === "low" ? "selected" : ""}>
      Laag
    </option>

    <option value="none" ${selected === "none" ? "selected" : ""}>
      Geen
    </option>
  `;
}

/* =========================================================
   TAKEN AFVINKEN
   ========================================================= */

function toggleDone(id, dateString, checked) {
  const item = data.find((entry) =>
    entry.id === id
  );

  if (!item) return;

  item.done = Array.isArray(item.done)
    ? item.done
    : [];

  item.done = checked
    ? [...new Set([...item.done, dateString])]
    : item.done.filter((date) =>
        date !== dateString
      );

  saveData();
  render();
}

/* =========================================================
   EXPORT
   ========================================================= */

function exportData() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
    note: localStorage.getItem(
      "routine_planner_note_v1"
    ) || ""
  };

  const blob = new Blob(
    [JSON.stringify(payload, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `routine-planner-backup-${today()}.json`;
  link.click();

  URL.revokeObjectURL(url);

  showToast("Back-up geëxporteerd");
}

/* =========================================================
   IMPORT
   ========================================================= */

function importData(file) {
  const reader = new FileReader();

  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);

      const imported = Array.isArray(parsed)
        ? parsed
        : parsed.data;

      if (!Array.isArray(imported)) {
        throw new Error("Ongeldig bestand");
      }

      if (
        !confirm(
          "Importeren vervangt de huidige plannergegevens. Heb je eerst een back-up gemaakt?"
        )
      ) {
        return;
      }

      data = imported.map((item) => ({
        ...item,
        done: Array.isArray(item.done)
          ? item.done
          : [],
        priority: item.priority || "none"
      }));

      saveData();

      if (parsed.note) {
        localStorage.setItem(
          "routine_planner_note_v1",
          parsed.note
        );
      }

      setPage("home", "home");

      showToast("Gegevens geïmporteerd");

    } catch (error) {
      showToast("Dit JSON-bestand is niet geldig.");
    }
  };

  reader.readAsText(file);
}

/* =========================================================
   KNOPPEN EN INTERACTIES
   ========================================================= */

$("fab").addEventListener("click", () => {
  openForm();
});

$("headerAction").addEventListener("click", () => {
  setPage("settings", "more");
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    setPage(
      button.dataset.tab,
      button.dataset.tab
    );
  });
});

/* =========================================================
   ALGEMENE KLIKACTIES
   ========================================================= */

document.body.addEventListener("click", (event) => {

  const editButton = event.target.closest("[data-edit]");

  if (editButton) {
    const item = data.find((entry) =>
      entry.id === editButton.dataset.edit
    );

    if (item) {
      openForm(item);
    }

    return;
  }

  const tabLink = event.target.closest("[data-tab-link]");

  if (tabLink) {
    setPage(
      tabLink.dataset.tabLink,
      tabLink.dataset.tabLink
    );

    return;
  }

  const viewLink = event.target.closest("[data-view]");

  if (viewLink) {
    setPage(viewLink.dataset.view, "more");
    return;
  }

  const priorityLink = event.target.closest("[data-priority-view]");

  if (priorityLink) {
    renderPriorities(priorityLink.dataset.priorityView);

    currentView = "priorities";
    activeTab = "home";

    setActiveNav("home");

    $("fab").style.display = "none";

    return;
  }

  const filter = event.target.closest("[data-filter]");

  if (filter) {
    todoFilter = filter.dataset.filter;
    renderTodo();

    return;
  }

  const monthButton = event.target.closest("[data-month]");

  if (monthButton) {
    calendarDate.setMonth(
      calendarDate.getMonth() +
      Number(monthButton.dataset.month)
    );

    renderCalendar();

    return;
  }

  const dateButton = event.target.closest("[data-select-date]");

  if (dateButton) {
    selectedDate = dateButton.dataset.selectDate;

    renderCalendar();

    return;
  }

  const action = event.target.closest("[data-action]");

  if (action) {

    if (action.dataset.action === "export") {
      exportData();
    }

    if (action.dataset.action === "import") {
      $("importFile").click();
    }

    if (
      action.dataset.action === "clear" &&
      confirm(
        "Alle plannergegevens definitief wissen? Maak eerst een back-up als je ze wilt bewaren."
      )
    ) {
      data = [];

      saveData();

      setPage("home", "home");

      showToast("Plannergegevens gewist");
    }

    return;
  }

  if (event.target.id === "saveNotes") {
    localStorage.setItem(
      "routine_planner_note_v1",
      $("notesText").value
    );

    showToast("Notities opgeslagen");

    return;
  }

});

/* =========================================================
   CHECKBOXES EN IMPORT
   ========================================================= */

document.body.addEventListener("change", (event) => {

  if (event.target.matches("[data-toggle]")) {
    toggleDone(
      event.target.dataset.toggle,
      event.target.dataset.date,
      event.target.checked
    );
  }

  if (
    event.target.id === "importFile" &&
    event.target.files?.[0]
  ) {
    importData(event.target.files[0]);
  }

});

/* =========================================================
   START PLANNER
   ========================================================= */

/* =========================================================
 /* =========================================================
   PULL TO REFRESH - IPHONE
   ========================================================= */

(() => {
  let startY = 0;
  let startX = 0;
  let pulling = false;
  let refreshing = false;
  let distance = 0;

  const threshold = 85;

  const indicator = document.createElement("div");

  indicator.id = "pullRefreshIndicator";
  indicator.textContent = "↓ Trek omlaag";

  Object.assign(indicator.style, {
    position: "fixed",
    top: "calc(12px + env(safe-area-inset-top))",
    left: "50%",
    transform: "translate(-50%, -65px)",
    padding: "11px 20px",
    background: "#192641",
    color: "#b7f34a",
    border: "1px solid rgba(183,243,74,.25)",
    borderRadius: "30px",
    fontSize: "13px",
    fontWeight: "700",
    zIndex: "99999",
    opacity: "0",
    transition: "opacity .15s, transform .15s",
    pointerEvents: "none",
    whiteSpace: "nowrap"
  });

  document.body.appendChild(indicator);

  function pageIsAtTop() {
    return (
      window.scrollY <= 2 &&
      document.documentElement.scrollTop <= 2 &&
      document.body.scrollTop <= 2
    );
  }

  function hideIndicator() {
    indicator.style.opacity = "0";
    indicator.style.transform = "translate(-50%, -65px)";
  }

  document.addEventListener("touchstart", (event) => {
    if (refreshing || event.touches.length !== 1) return;

    if (!pageIsAtTop()) {
      pulling = false;
      return;
    }

    startY = event.touches[0].clientY;
    startX = event.touches[0].clientX;

    distance = 0;
    pulling = true;
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!pulling || refreshing) return;

    const currentY = event.touches[0].clientY;
    const currentX = event.touches[0].clientX;

    const deltaY = currentY - startY;
    const deltaX = currentX - startX;

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      pulling = false;
      hideIndicator();
      return;
    }

    if (deltaY <= 0) {
      distance = 0;
      hideIndicator();
      return;
    }

    distance = deltaY;

    if (distance > 10) {
      event.preventDefault();

      indicator.style.opacity = "1";
      indicator.style.transform =
        `translate(-50%, ${Math.min(distance * 0.65 - 65, 15)}px)`;

      indicator.textContent =
        distance >= threshold
          ? "↑ Laat los om te verversen"
          : "↓ Trek omlaag";
    }
  }, { passive: false });

  document.addEventListener("touchend", () => {
    if (!pulling || refreshing) return;

    pulling = false;

    if (distance >= threshold) {
      refreshing = true;

      indicator.textContent = "↻ Verversen...";

      indicator.style.transform = "translate(-50%, 15px)";
      indicator.style.opacity = "1";

      setTimeout(() => {
        window.location.reload();
      }, 300);

    } else {
      hideIndicator();
    }

    distance = 0;
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    pulling = false;
    distance = 0;
    hideIndicator();
  });
})();

setPage("home", "home");