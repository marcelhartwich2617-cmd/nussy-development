import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://mxenuyyaqjtmbnurafda.supabase.co",
  "sb_publishable_XOif159IXXj5sF68hWfpRA_uw0iH-H7",
);

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let profile = null;
let openEntry = null;
let tick = null;
let mode = "login";

const fmtDur = (ms) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
const fmtClock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};
const fmtDate = (d) => new Date(d).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
const fmtTime = (d) => new Date(d).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const entryMs = (e) => (e.check_out ? new Date(e.check_out) : new Date()) - new Date(e.check_in);

function show(which) {
  for (const id of ["auth", "pending", "app"]) $(id).hidden = id !== which;
  $("barRight").hidden = which === "auth";
}

/* ---------- Auth ---------- */
document.querySelectorAll(".tab").forEach((b) =>
  b.addEventListener("click", () => {
    mode = b.dataset.mode;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === b));
    $("nameRow").hidden = mode !== "signup";
    $("fullName").required = mode === "signup";
    $("authBtn").textContent = mode === "signup" ? "Konto erstellen" : "Anmelden";
    $("password").autocomplete = mode === "signup" ? "new-password" : "current-password";
    $("authMsg").textContent = "";
  }),
);

$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("authMsg");
  msg.className = "msg";
  msg.textContent = "";
  $("authBtn").disabled = true;
  const email = $("email").value.trim();
  const password = $("password").value;
  try {
    if (mode === "signup") {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: location.origin + "/team.html", data: { full_name: $("fullName").value.trim(), app: "nussy-team" } },
      });
      if (error) throw error;
      if (!data.session) {
        msg.className = "msg ok";
        msg.textContent = "Fast fertig: Bitte bestätige den Link in deiner E-Mail und melde dich dann an.";
      }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (err) {
    msg.textContent =
      err.message === "Invalid login credentials" ? "E-Mail oder Passwort ist falsch." : err.message;
  } finally {
    $("authBtn").disabled = false;
  }
});

$("logout").addEventListener("click", () => sb.auth.signOut());
$("recheck").addEventListener("click", () => boot());

sb.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION") boot();
});

async function boot() {
  const { data } = await sb.auth.getSession();
  clearInterval(tick);
  if (!data.session) {
    profile = null;
    show("auth");
    return;
  }
  const { data: p } = await sb.from("profiles").select("*").eq("id", data.session.user.id).maybeSingle();
  profile = p;
  $("who").textContent = p?.full_name || data.session.user.email;
  $("barRight").hidden = false;
  if (!p || !p.approved) {
    show("pending");
    return;
  }
  const isAdmin = p.role === "admin";
  $("teamTab").hidden = !isAdmin && !p.team_view;
  // Team-Ansicht ohne Admin-Rechte: nur lesen (Schreibrechte sperrt zusaetzlich die Datenbank)
  document.querySelectorAll("[data-admin]").forEach((el) => (el.hidden = !isAdmin));
  show("app");
  await loadMine();
}

/* ---------- Meine Zeit ---------- */
async function loadMine() {
  const { data, error } = await sb
    .from("time_entries")
    .select("*")
    .eq("user_id", profile.id)
    .order("check_in", { ascending: false })
    .limit(200);
  if (error) return ($("clockMsg").textContent = error.message);
  openEntry = data.find((e) => !e.check_out) || null;
  renderMine(data);
  clearInterval(tick);
  tick = setInterval(() => renderClock(data), 1000);
}

function startOfWeek(d) {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

function renderClock(entries) {
  const on = !!openEntry;
  $("status").className = "status" + (on ? " on" : "");
  $("status").textContent = on ? `Eingestempelt seit ${fmtTime(openEntry.check_in)}` : "Nicht eingestempelt";
  $("timer").textContent = on ? fmtClock(Date.now() - new Date(openEntry.check_in)) : "00:00:00";
  const t = $("toggle");
  t.textContent = on ? "Ausstempeln" : "Einstempeln";
  t.classList.toggle("out", on);
  const now = new Date();
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const week0 = startOfWeek(now);
  const month0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const sum = (from) => entries.filter((e) => new Date(e.check_in) >= from).reduce((a, e) => a + entryMs(e), 0);
  $("sToday").textContent = fmtDur(sum(day0));
  $("sWeek").textContent = fmtDur(sum(week0));
  $("sMonth").textContent = fmtDur(sum(month0));
}

function renderMine(entries) {
  renderClock(entries);
  $("myRows").innerHTML =
    entries
      .slice(0, 30)
      .map(
        (e) =>
          `<tr><td>${fmtDate(e.check_in)}</td><td>${fmtTime(e.check_in)}</td><td>${e.check_out ? fmtTime(e.check_out) : "läuft…"}</td><td>${fmtDur(entryMs(e))} h</td><td>${esc(e.note)}</td></tr>`,
      )
      .join("") || `<tr><td colspan="5" class="muted">Noch keine Einträge.</td></tr>`;
}

$("toggle").addEventListener("click", async () => {
  const btn = $("toggle");
  btn.disabled = true;
  $("clockMsg").textContent = "";
  const note = $("note").value.trim() || null;
  const { error } = await sb.rpc(openEntry ? "check_out" : "check_in", { p_note: note });
  btn.disabled = false;
  if (error) {
    $("clockMsg").textContent = error.message;
  } else {
    $("note").value = "";
  }
  await loadMine();
});

/* ---------- Team (Admin) ---------- */
document.querySelectorAll(".subtab").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll(".subtab").forEach((t) => t.classList.toggle("active", t === b));
    const view = b.dataset.view;
    $("viewMe").hidden = view !== "me";
    $("viewCust").hidden = view !== "cust";
    $("viewTeam").hidden = view !== "team";
    if (view === "cust") { loadCustomers(); loadSrc(); }
    if (view === "team") loadTeam();
  }),
);

const STATUS = { lead: "Lead", call: "Discovery Call", angebot: "Angebot", gewonnen: "Gewonnen", verloren: "Verloren" };
const eur = (n) => Number(n || 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const inRange = (d, from, to) => d && new Date(d) >= from && new Date(d) < to;
const quote = (won, lost) => (won + lost ? Math.round((won / (won + lost)) * 100) + " %" : "–");
const kpi = (label, value) => `<div class="card stat"><span class="muted">${label}</span><strong>${value}</strong></div>`;
const statusSelect = (c, locked) =>
  locked
    ? `<span class="pill ok">${STATUS[c.status]}</span>`
    : `<select data-cust="${c.id}" data-field="status">${Object.entries(STATUS)
        .map(([k, v]) => `<option value="${k}"${k === c.status ? " selected" : ""}>${v}</option>`)
        .join("")}</select>`;
const commissionInput = (c) =>
  `<input class="money" type="number" min="0" step="0.01" value="${Number(c.commission)}" data-cust="${c.id}" data-field="commission" />`;

/* ---------- Kunden ---------- */
let myCustomers = [];

async function loadCustomers() {
  const { data, error } = await sb
    .from("customers")
    .select("*")
    .eq("owner_id", profile.id)
    .order("created_at", { ascending: false });
  if (error) return ($("custMsg").textContent = error.message);
  myCustomers = data;
  const n = new Date();
  const from = new Date(n.getFullYear(), n.getMonth(), 1);
  const to = new Date(n.getFullYear(), n.getMonth() + 1, 1);
  const won = data.filter((c) => c.status === "gewonnen");
  const wonM = won.filter((c) => inRange(c.closed_at, from, to));
  const lost = data.filter((c) => c.status === "verloren");
  const sum = (l) => l.reduce((s, c) => s + Number(c.commission), 0);
  $("myKpis").innerHTML =
    kpi("Offene Kontakte", data.length - won.length - lost.length) +
    kpi("Gewonnen (Monat)", wonM.length) +
    kpi("Gewonnen (gesamt)", won.length) +
    kpi("Abschlussquote", quote(won.length, lost.length)) +
    kpi("Provision (Monat)", eur(sum(wonM))) +
    kpi("Provision (gesamt)", eur(sum(won)));
  const admin = profile.role === "admin";
  $("custRows").innerHTML =
    data
      .map(
        (c) =>
          `<tr><td>${esc(c.name)}</td><td>${statusSelect(c, !admin && c.status === "gewonnen")}</td><td>${admin ? commissionInput(c) : eur(c.commission)}</td><td>${esc(c.note)}</td></tr>`,
      )
      .join("") || `<tr><td colspan="4" class="muted">Noch keine Kontakte.</td></tr>`;
}

const SRC_STATUS = ["neu", "kontaktiert", "gewonnen", "abgelehnt"];

async function loadSrc() {
  const { data, error } = await sb.from("src_redemptions").select("*").order("created_at", { ascending: false });
  if (error) return ($("srcMsg").textContent = error.message);
  const admin = profile.role === "admin";
  $("srcCount").textContent = data.length ? "(" + data.length + ", davon " + data.filter((r) => r.status === "neu").length + " neu)" : "";
  $("srcRows").innerHTML =
    data
      .map(
        (r) =>
          `<tr><td>${fmtDate(r.created_at)}</td><td>${esc(r.name)}</td><td>${esc(r.discord)}</td><td><a href="mailto:${esc(r.email)}">${esc(r.email)}</a></td><td>${esc(r.project)}</td><td><select data-src="${esc(r.id)}">${SRC_STATUS.map((s) => `<option value="${s}"${s === r.status ? " selected" : ""}>${s}</option>`).join("")}</select></td><td>${admin ? `<button class="btn ghost" data-srcdel="${esc(r.id)}">Löschen</button>` : ""}</td></tr>`,
      )
      .join("") || `<tr><td colspan="7" class="muted">Noch keine Einlösungen.</td></tr>`;
}

$("viewCust").addEventListener("change", async (e) => {
  const el = e.target.closest("[data-src]");
  if (!el) return;
  const { error } = await sb.from("src_redemptions").update({ status: el.value }).eq("id", el.dataset.src);
  if (error) alert(error.message);
  loadSrc();
});
$("viewCust").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-srcdel]");
  if (!b || !confirm("Diese Einlösung endgültig löschen?")) return;
  const { error } = await sb.from("src_redemptions").delete().eq("id", b.dataset.srcdel);
  if (error) alert(error.message);
  loadSrc();
});

$("custForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("custMsg").textContent = "";
  const { error } = await sb
    .from("customers")
    .insert({ owner_id: profile.id, name: $("custName").value.trim(), note: $("custNote").value.trim() || null });
  if (error) return ($("custMsg").textContent = error.message);
  e.target.reset();
  loadCustomers();
});

async function onCustomerChange(e) {
  const el = e.target.closest("[data-cust]");
  if (!el) return;
  const value = el.dataset.field === "commission" ? Math.max(0, Number(el.value) || 0) : el.value;
  const { error } = await sb.from("customers").update({ [el.dataset.field]: value }).eq("id", el.dataset.cust);
  if (error) alert(error.message);
  if (!$("viewTeam").hidden) loadTeam();
  else loadCustomers();
}
$("viewCust").addEventListener("change", onCustomerChange);
$("viewTeam").addEventListener("change", onCustomerChange);

const now0 = new Date();
$("monthPick").value = `${now0.getFullYear()}-${String(now0.getMonth() + 1).padStart(2, "0")}`;
$("monthPick").addEventListener("change", loadTeam);

let teamEntries = [];
let people = [];
let customers = [];

async function loadTeam() {
  const [y, m] = $("monthPick").value.split("-").map(Number);
  const from = new Date(y, m - 1, 1).toISOString();
  const to = new Date(y, m, 1).toISOString();
  const [{ data: ps }, { data: es }, { data: cs }] = await Promise.all([
    sb.from("profiles").select("*").order("created_at"),
    sb.from("time_entries").select("*").gte("check_in", from).lt("check_in", to).order("check_in", { ascending: false }),
    sb.from("customers").select("*").order("created_at", { ascending: false }),
  ]);
  customers = cs || [];
  people = ps || [];
  teamEntries = es || [];
  renderTeam();
}

const nameOf = (id) => {
  const p = people.find((x) => x.id === id);
  return p ? p.full_name || p.email : "?";
};

function renderTeam() {
  const admin = profile.role === "admin";
  $("people").innerHTML = people
    .map((p) => {
      const self = p.id === profile.id;
      return `<div class="person"><div>${esc(p.full_name || p.email)}<span class="pill ${p.approved ? "ok" : "wait"}">${p.approved ? (p.role === "admin" ? "Admin" : "Aktiv") : "wartet"}</span><br><span class="muted">${esc(p.email)}</span></div>${
        self
          ? ""
          : `<div class="row-gap">${
              p.approved && p.role !== "admin"
                ? `<button class="btn ghost" data-act="${p.team_view ? "hideTeam" : "showTeam"}" data-id="${p.id}">${p.team_view ? "Team-Ansicht entziehen" : "Team-Ansicht erlauben"}</button>`
                : ""
            }${
              p.approved
                ? `<button class="btn ghost danger" data-act="revoke" data-id="${p.id}">Sperren</button>`
                : `<button class="btn" data-act="approve" data-id="${p.id}">Freischalten</button><button class="btn ghost danger" data-act="reject" data-id="${p.id}">Ablehnen</button>`
            }</div>`
      }</div>`;
    })
    .join("");

  const [y, m] = $("monthPick").value.split("-").map(Number);
  const from = new Date(y, m - 1, 1);
  const to = new Date(y, m, 1);
  const sum = (l) => l.reduce((a, c) => a + Number(c.commission), 0);
  const wonM = customers.filter((c) => c.status === "gewonnen" && inRange(c.closed_at, from, to));
  const lostM = customers.filter((c) => c.status === "verloren" && inRange(c.closed_at, from, to));
  const newM = customers.filter((c) => inRange(c.created_at, from, to));
  const open = customers.filter((c) => !["gewonnen", "verloren"].includes(c.status));
  const hoursMs = teamEntries.reduce((a, x) => a + entryMs(x), 0);

  $("teamKpis").innerHTML =
    kpi("Gewonnene Kunden", wonM.length) +
    kpi("Provision", eur(sum(wonM))) +
    kpi("Abschlussquote", quote(wonM.length, lostM.length)) +
    kpi("Neue Kontakte", newM.length) +
    kpi("Offene Pipeline", open.length) +
    kpi("Teamstunden", fmtDur(hoursMs));

  $("sumRows").innerHTML =
    people
      .filter((p) => p.approved)
      .map((p) => {
        const mine = (l) => l.filter((c) => c.owner_id === p.id);
        const es = teamEntries.filter((x) => x.user_id === p.id);
        const ms = es.reduce((a, x) => a + entryMs(x), 0);
        const on = es.some((x) => !x.check_out);
        return { won: mine(wonM).length, html: `<tr><td>${esc(p.full_name || p.email)}${on ? '<span class="pill ok">eingestempelt</span>' : ""}</td><td>${fmtDur(ms)} h</td><td>${mine(newM).length}</td><td><strong>${mine(wonM).length}</strong></td><td>${quote(mine(wonM).length, mine(lostM).length)}</td><td>${eur(sum(mine(wonM)))}</td></tr>` };
      })
      .sort((a, b) => b.won - a.won)
      .map((r) => r.html)
      .join("") || `<tr><td colspan="6" class="muted">Keine Mitarbeiter.</td></tr>`;

  const months = Array.from({ length: 6 }, (_, i) => {
    const a = new Date(y, m - 6 + i, 1);
    const b = new Date(y, m - 5 + i, 1);
    const l = customers.filter((c) => c.status === "gewonnen" && inRange(c.closed_at, a, b));
    return { label: a.toLocaleDateString("de-DE", { month: "short" }), n: l.length, money: sum(l) };
  });
  const max = Math.max(1, ...months.map((x) => x.n));
  $("chart").innerHTML = months
    .map((x) => `<div class="col"><span>${x.n}</span><div class="bar-fill" style="height:${Math.round((x.n / max) * 100)}px"></div><small>${x.label}</small><small class="muted">${eur(x.money)}</small></div>`)
    .join("");

  const total = Math.max(1, customers.length);
  $("pipeline").innerHTML = Object.entries(STATUS)
    .map(([k, v]) => {
      const n = customers.filter((c) => c.status === k).length;
      return `<div class="pipe"><span>${v}</span><div><i style="width:${(n / total) * 100}%"></i></div><b>${n}</b></div>`;
    })
    .join("");

  $("teamCustRows").innerHTML =
    customers
      .map(
        (c) =>
          `<tr><td>${esc(nameOf(c.owner_id))}</td><td>${esc(c.name)}</td><td>${statusSelect(c, !admin)}</td><td>${admin ? commissionInput(c) : eur(c.commission)}</td><td>${esc(c.note)}</td><td>${admin ? `<button class="btn ghost danger" data-act="delCust" data-id="${c.id}">Löschen</button>` : ""}</td></tr>`,
      )
      .join("") || `<tr><td colspan="6" class="muted">Noch keine Kunden.</td></tr>`;

  $("allRows").innerHTML =
    teamEntries
      .map(
        (e) =>
          `<tr><td>${esc(nameOf(e.user_id))}</td><td>${fmtDate(e.check_in)}</td><td>${fmtTime(e.check_in)}</td><td>${e.check_out ? fmtTime(e.check_out) : "läuft…"}</td><td>${fmtDur(entryMs(e))} h</td><td>${esc(e.note)}</td><td>${admin ? `<button class="btn ghost danger" data-act="del" data-id="${e.id}">Löschen</button>` : ""}</td></tr>`,
      )
      .join("") || `<tr><td colspan="7" class="muted">Keine Einträge in diesem Monat.</td></tr>`;
}

$("viewTeam").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const { act, id } = b.dataset;
  if (act === "approve" || act === "revoke") {
    await sb.from("profiles").update({ approved: act === "approve" }).eq("id", id);
  } else if (act === "reject") {
    if (!confirm("Anfrage von " + nameOf(id) + " ablehnen und aus der Liste entfernen?")) return;
    const { data, error } = await sb.from("profiles").delete().eq("id", id).select();
    if (error) alert(error.message);
    else if (!data.length) alert("Nicht entfernt: Zu diesem Konto gibt es schon Zeiten oder Kunden. Es bleibt gesperrt.");
  } else if (act === "showTeam" || act === "hideTeam") {
    await sb.from("profiles").update({ team_view: act === "showTeam" }).eq("id", id);
  } else if (act === "delCust") {
    if (!confirm("Diesen Kunden wirklich löschen?")) return;
    await sb.from("customers").delete().eq("id", id);
  } else if (act === "del") {
    if (!confirm("Diesen Zeiteintrag wirklich löschen?")) return;
    await sb.from("time_entries").delete().eq("id", id);
  }
  loadTeam();
});

function downloadCsv(rows, name) {
  const blob = new Blob(["\ufeff" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

$("csvCust").addEventListener("click", () => {
  // Zellen mit fuehrendem = + - @ nicht als Formel ausfuehren lassen
  const q = (s) => `"${String(s ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [["Mitarbeiter", "Kunde", "Status", "Provision EUR", "Angelegt", "Abgeschlossen", "Notiz"].join(";")];
  for (const c of customers) {
    lines.push(
      [
        q(nameOf(c.owner_id)),
        q(c.name),
        STATUS[c.status],
        Number(c.commission).toFixed(2).replace(".", ","),
        new Date(c.created_at).toLocaleDateString("de-DE"),
        c.closed_at ? new Date(c.closed_at).toLocaleDateString("de-DE") : "",
        q(c.note),
      ].join(";"),
    );
  }
  downloadCsv(lines, "kunden.csv");
});

$("csv").addEventListener("click", () => {
  const q = (s) => `"${String(s ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [["Mitarbeiter", "Datum", "Von", "Bis", "Stunden", "Notiz"].join(";")];
  for (const e of [...teamEntries].reverse()) {
    lines.push(
      [
        q(nameOf(e.user_id)),
        new Date(e.check_in).toLocaleDateString("de-DE"),
        fmtTime(e.check_in),
        e.check_out ? fmtTime(e.check_out) : "",
        (entryMs(e) / 3600000).toFixed(2).replace(".", ","),
        q(e.note),
      ].join(";"),
    );
  }
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `arbeitszeiten-${$("monthPick").value}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});

