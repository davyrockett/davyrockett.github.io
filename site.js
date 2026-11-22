// davyrockett.com: gig calendar, song players and the reel.
// Gig times in gigs.json are San Diego (Pacific) wall-clock times, shown as-is to every visitor.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// The public "All Davy Rockett Gigs" Google Calendar (gigs.json names it too).
let calendarId = "qlfaf5pt3ubfrqb158kub26g98@group.calendar.google.com";

/* ---------- Gigs ---------- */

// Current time in San Diego as "YYYY-MM-DDTHH:MM", comparable with gig times.
function nowPacific() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date()).map(p => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function parts(s) {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow };
}

function clock(s) {
  let h = Number(s.slice(11, 13));
  const min = s.slice(14, 16);
  const ampm = h < 12 ? "am" : "pm";
  h = h % 12 || 12;
  return { text: min === "00" ? `${h}` : `${h}:${min}`, ampm };
}

function timeRange(g) {
  if (g.allDay) return "All day";
  const a = clock(g.start);
  if (!g.end || g.end.slice(0, 10) !== g.start.slice(0, 10)) return `${a.text} ${a.ampm}`;
  const b = clock(g.end);
  return a.ampm === b.ampm ? `${a.text}–${b.text} ${b.ampm}` : `${a.text} ${a.ampm} – ${b.text} ${b.ampm}`;
}

function gigEnd(g) {
  if (g.allDay) return (g.end || g.start).slice(0, 10) + "T23:59";
  return g.end || g.start;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function mapLink(location) {
  const a = el("a", null, location.split("\n")[0]);
  a.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(location);
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

const googleCalendarUrl = () =>
  "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(calendarId);
const appleCalendarUrl = () =>
  "webcal://calendar.google.com/calendar/ical/" + encodeURIComponent(calendarId) + "/public/basic.ics";

// "Add to my calendar" subscribes to every gig: Apple devices get the calendar app, everyone else Google.
function calendarButton() {
  const a = el("a", null, "Add to my calendar");
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  a.href = apple ? appleCalendarUrl() : googleCalendarUrl();
  if (!apple) { a.target = "_blank"; a.rel = "noopener"; }
  return a;
}

// The next-show card in the dark band. With no gig booked it says new dates are coming.
function renderNext(gig, today) {
  const box = document.getElementById("next-gig");
  box.replaceChildren();
  const eyebrow = el("p", "nc-eyebrow", "Next show");
  const buttons = el("div", "nc-buttons");
  box.append(eyebrow);
  if (!gig) {
    box.append(
      el("p", "nc-date", "New dates soon"),
      el("p", "nc-note", "Add the gig calendar and new shows appear in your calendar as soon as they're booked.")
    );
    const cal = calendarButton();
    cal.className = "solid";
    const book = el("a", null, "Book a date");
    book.href = "#book";
    buttons.append(cal, book);
    box.append(buttons);
    return;
  }
  const p = parts(gig.start);
  const isToday = gig.start.slice(0, 10) <= today && gigEnd(gig).slice(0, 10) >= today;
  if (isToday) eyebrow.append(el("span", "tag", "Today"));
  const when = el("div", "nc-when");
  when.append(
    el("p", "nc-date", `${MONTHS[p.m - 1]} ${p.d}`),
    el("p", "nc-day", `${DAYS_LONG[p.dow]} · ${timeRange(gig)}`)
  );
  box.append(when, el("p", "nc-what", gig.title));
  if (gig.location) {
    const where = el("p", "nc-where");
    const link = mapLink(gig.location);
    link.textContent = link.textContent.split(",")[0];  // just the place name; the map has the rest
    where.append(link);
    box.append(where);
  }
  const more = el("button", "solid", "All upcoming gigs");
  more.type = "button";
  more.id = "toggle-gigs";
  more.setAttribute("aria-controls", "gigs");
  more.setAttribute("aria-expanded", "false");
  more.addEventListener("click", () => showGigs(document.getElementById("gigs").hidden));
  buttons.append(more, calendarButton());
  box.append(buttons);
}

// Show or hide the upcoming gigs section (it starts hidden).
function showGigs(open, scroll = true) {
  const section = document.getElementById("gigs");
  if (open) setView("list");  // always opens on the list
  section.hidden = !open;
  const btn = document.getElementById("toggle-gigs");
  if (btn) {
    btn.textContent = open ? "Hide upcoming gigs" : "All upcoming gigs";
    btn.setAttribute("aria-expanded", String(open));
  }
  if (open && scroll) section.scrollIntoView({ behavior: "smooth" });
}

// Closing the gig list takes the visitor back to the next-show card, where it was opened.
function closeGigs() {
  if (document.getElementById("gigs").hidden) return;
  showGigs(false);
  document.getElementById("next-gig")?.scrollIntoView({ behavior: "smooth", block: "center" });
  document.getElementById("toggle-gigs")?.focus({ preventScroll: true });
}

function gigItem(g, today) {
  const p = parts(g.start);
  const li = el("li", "gig");
  if (g.start.slice(0, 10) <= today) li.classList.add("today");
  const block = el("div", "date-block");
  block.append(el("div", "mon", MONTHS[p.m - 1]), el("div", "day", p.d), el("div", "dow", DAYS[p.dow]));
  const info = el("div");
  info.append(el("div", "title", g.title));
  const details = el("div", "details", timeRange(g) + (p.y !== Number(today.slice(0, 4)) ? ` · ${p.y}` : ""));
  if (g.location) {
    details.append(" · ");
    details.append(mapLink(g.location));
  }
  info.append(details);
  li.append(block, info);
  return li;
}

function renderUpcoming(gigs, today) {
  const list = document.getElementById("upcoming");
  list.replaceChildren();
  if (!gigs.length) {
    list.append(el("li", "empty", "No upcoming gigs on the calendar yet. Check back soon!"));
    return;
  }
  for (const g of gigs) list.append(gigItem(g, today));
}

/* ---------- Calendar view ---------- */

const cal = { gigs: [], today: "", year: 0, month: 0, first: 0, last: 0, selected: "" };

function monthIndex(y, m) { return y * 12 + m; }

function setupCalendar(gigs, today) {
  cal.gigs = gigs;
  cal.today = today;
  const t = parts(today);
  cal.first = monthIndex(t.y, t.m - 1);
  const lastGig = gigs.length ? parts(gigs[gigs.length - 1].start) : t;
  cal.last = Math.max(cal.first, monthIndex(lastGig.y, lastGig.m - 1));
  cal.year = t.y;
  cal.month = t.m - 1;
  cal.selected = gigs.length ? gigs[0].start.slice(0, 10) : "";

  document.getElementById("cal-prev").addEventListener("click", () => moveMonth(-1));
  document.getElementById("cal-next").addEventListener("click", () => moveMonth(1));
  renderCalendar();
}

function moveMonth(step) {
  const i = Math.min(cal.last, Math.max(cal.first, monthIndex(cal.year, cal.month) + step));
  cal.year = Math.floor(i / 12);
  cal.month = i % 12;
  // Show the month's first gig straight away.
  const prefix = `${cal.year}-${String(cal.month + 1).padStart(2, "0")}`;
  const first = cal.gigs.find(g => g.start.startsWith(prefix));
  if (first) cal.selected = first.start.slice(0, 10);
  renderCalendar();
}

function renderCalendar() {
  const { year, month, today } = cal;
  const pad = n => String(n).padStart(2, "0");
  document.getElementById("cal-title").textContent = `${MONTHS_LONG[month]} ${year}`;
  const here = monthIndex(year, month);
  document.getElementById("cal-prev").disabled = here <= cal.first;
  document.getElementById("cal-next").disabled = here >= cal.last;

  const byDay = new Map();
  for (const g of cal.gigs) {
    const d = g.start.slice(0, 10);
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(g);
  }

  const grid = document.getElementById("cal-grid");
  grid.replaceChildren();
  for (const d of DAYS) grid.append(el("div", "cal-dow", d));
  const startDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  // Always six weeks, so the calendar keeps the same height from month to month.
  for (let i = 0; i < 42; i++) {
    const day = i - startDow + 1;
    if (day < 1 || day > daysInMonth) {
      grid.append(el("div", "cal-day blank"));
      continue;
    }
    const key = `${year}-${pad(month + 1)}-${pad(day)}`;
    const gigs = byDay.get(key);
    const cell = el(gigs ? "button" : "div", "cal-day");
    cell.append(el("span", "num", day));
    if (key < today) cell.classList.add("past");
    if (key === today) cell.classList.add("is-today");
    if (gigs) {
      cell.type = "button";
      cell.classList.add("has-gig");
      if (key === cal.selected) cell.classList.add("selected");
      cell.setAttribute("aria-label", `${MONTHS_LONG[month]} ${day}: ${gigs.map(g => g.title).join(", ")}`);
      cell.append(el("span", "venue", gigs.map(g => g.title).join(", ")));
      cell.addEventListener("click", () => {
        cal.selected = key;
        renderCalendar();
      });
    }
    grid.append(cell);
  }

  const detail = document.getElementById("cal-detail");
  detail.replaceChildren();
  const chosen = byDay.get(cal.selected);
  if (chosen && cal.selected.startsWith(`${year}-${pad(month + 1)}`)) {
    for (const g of chosen) detail.append(gigItem(g, today));
  } else {
    const count = cal.gigs.filter(g => g.start.startsWith(`${year}-${pad(month + 1)}`)).length;
    detail.append(el("li", "cal-hint",
      count ? "Tap a highlighted day to see the gig." : "No gigs this month yet."));
  }
}

function setView(view) {
  document.querySelectorAll(".view-switch button")
    .forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
  document.getElementById("upcoming").hidden = view !== "list";
  document.getElementById("cal").hidden = view !== "calendar";
}

function setupViewSwitch() {
  document.querySelectorAll(".view-switch button")
    .forEach(btn => btn.addEventListener("click", () => setView(btn.dataset.view)));
}

async function loadGigs() {
  const now = nowPacific();
  const today = now.slice(0, 10);
  try {
    const res = await fetch("gigs.json", { cache: "no-cache" });
    const data = await res.json();
    if (data.calendar) calendarId = data.calendar;
    const upcoming = data.gigs.filter(g => gigEnd(g) >= now);
    renderNext(upcoming[0], today);
    renderUpcoming(upcoming, today);
    setupCalendar(upcoming, today);
  } catch (err) {
    console.error(err);
    renderNext(null, today);
    document.getElementById("upcoming").replaceChildren(
      el("li", "empty", "The gig calendar couldn't load. Please try again in a minute.")
    );
  }
  document.getElementById("sub-google").href = googleCalendarUrl();
  document.getElementById("sub-ical").href = appleCalendarUrl();
  // The "gigs" menu link (or a link to davyrockett.com/#gigs) opens the list.
  document.querySelectorAll('a[href="#gigs"]').forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    showGigs(true);
  }));
  // Ways to close it: the ✕ beside its heading, and the Esc key.
  document.querySelectorAll("[data-close-gigs]").forEach(b => b.addEventListener("click", closeGigs));
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    // Esc closes the reel if it's open, otherwise the gig list.
    if (!document.getElementById("reel").hidden) closeReel();
    else closeGigs();
  });
  if (location.hash === "#gigs") showGigs(true);
}

/* ---------- Song players ---------- */

const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
const audio = new Audio();
audio.preload = "none";
let current = null;

function mmss(sec) {
  if (!isFinite(sec)) return "";
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

function setupTracks() {
  document.querySelectorAll(".track").forEach(track => {
    const btn = el("button", "play");
    btn.type = "button";
    setIcon(btn, true, track.dataset.name);
    const mid = el("div");
    const bar = el("div", "bar");
    bar.append(el("span"));
    mid.append(el("div", "name", track.dataset.name), bar);
    track.append(btn, mid, el("span", "t", ""));

    btn.addEventListener("click", () => {
      if (current === track && !audio.paused) {
        audio.pause();
        setIcon(btn, true, track.dataset.name);  // show it straight away
        return;
      }
      if (current !== track) {
        if (current) resetTrack(current);
        current = track;
        audio.src = track.dataset.src;
      }
      setIcon(btn, false, track.dataset.name);
      audio.play().catch(() => {});  // a pause before it starts is fine
    });
    bar.addEventListener("click", e => {
      if (current !== track || !audio.duration) return;
      const r = bar.getBoundingClientRect();
      audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
    });
  });

  // Only swap the icon when play/pause actually changes. Rebuilding it on every time update
  // (4 times a second) swapped the icon out from under a finger, so phones dropped the tap.
  const sync = () => {
    if (!current) return;
    setIcon(current.querySelector("button"), audio.paused, current.dataset.name);
    current.querySelector(".bar span").style.width = audio.duration ? (100 * audio.currentTime / audio.duration) + "%" : "0";
    current.querySelector(".t").textContent = mmss(audio.currentTime);
  };
  ["play", "pause", "timeupdate", "ended"].forEach(ev => audio.addEventListener(ev, sync));
}

function setIcon(btn, paused, name) {
  const want = paused ? "play" : "pause";
  if (btn.dataset.icon === want) return;
  btn.dataset.icon = want;
  btn.innerHTML = paused ? PLAY : PAUSE;
  btn.setAttribute("aria-label", (paused ? "Play " : "Pause ") + name);
}

function resetTrack(track) {
  setIcon(track.querySelector("button"), true, track.dataset.name);
  track.querySelector(".bar span").style.width = "0";
  track.querySelector(".t").textContent = "";
}

/* ---------- The reel (a strip that opens under the stage band; YouTube loads only then) ---------- */

function closeReel() {
  const strip = document.getElementById("reel");
  if (strip.hidden) return;
  document.getElementById("player").replaceChildren();  // takes the video away, so the sound stops
  strip.hidden = true;
  const btn = document.querySelector(".cta [data-reel]");
  btn.setAttribute("aria-expanded", "false");
  btn.scrollIntoView({ behavior: "smooth", block: "center" });
  btn.focus({ preventScroll: true });
}

function setupReel() {
  const strip = document.getElementById("reel");
  const player = document.getElementById("player");
  const btn = document.querySelector(".cta [data-reel]");
  btn.setAttribute("aria-controls", "reel");
  btn.setAttribute("aria-expanded", "false");
  const open = e => {
    e.preventDefault();
    audio.pause();
    if (strip.hidden) {
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${player.dataset.id}?autoplay=1&rel=0`;
      iframe.title = player.dataset.title;
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      player.replaceChildren(iframe);
      strip.hidden = false;
      btn.setAttribute("aria-expanded", "true");
    }
    strip.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  document.querySelectorAll("[data-reel]").forEach(a => a.addEventListener("click", open));
  strip.querySelector(".reel-close").addEventListener("click", closeReel);
}

/* ---------- Refresh button inside the app suite ----------
   Opened from the Apps app (www.davyrockett.com/apps, a Home Screen app) there's no browser bar, so no way to
   reload. This puts a round ↻ button, styled like suite.js's "All apps" button, just above it (David, 2026-11-21).
   Only there: in a normal browser the browser's own reload does the job. */
function setupRefresh() {
  let fromSuite = false;
  try {
    fromSuite = sessionStorage.getItem("davyrockett-suite") === "1" || localStorage.getItem("davyrockett-suite") === "1";
  } catch (e) { /* blocked */ }
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (!fromSuite || !standalone) return;
  const b = document.createElement("button");
  b.type = "button";
  b.id = "suite-refresh";
  b.setAttribute("aria-label", "Refresh the page");
  b.title = "Refresh";
  b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" ' +
    'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/>' +
    '<path d="M20 4v5h-5"/></svg>';
  b.addEventListener("click", () => {
    b.disabled = true;
    b.style.opacity = ".5";
    location.reload();
  });
  document.body.append(b);
}

setupViewSwitch();
setupRefresh();
loadGigs();
setupTracks();
setupReel();
