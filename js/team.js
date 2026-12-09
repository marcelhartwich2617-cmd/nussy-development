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
        options: { emailRedirectTo: location.origin + "/team.html", data: { full_name: $("fullName").value.trim() } },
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
  $("teamTab").hidden = p.role !== "admin";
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
    const team = b.dataset.view === "team";
    $("viewMe").hidden = team;
    $("viewTeam").hidden = !team;
    if (team) loadTeam();
  }),
);

const now0 = new Date();
$("monthPick").value = `${now0.getFullYear()}-${String(now0.getMonth() + 1).padStart(2, "0")}`;
$("monthPick").addEventListener("change", loadTeam);

let teamEntries = [];
let people = [];

async function loadTeam() {
  const [y, m] = $("monthPick").value.split("-").map(Number);
  const from = new Date(y, m - 1, 1).toISOString();
  const to = new Date(y, m, 1).toISOString();
  const [{ data: ps }, { data: es }] = await Promise.all([
    sb.from("profiles").select("*").order("created_at"),
    sb.from("time_entries").select("*").gte("check_in", from).lt("check_in", to).order("check_in", { ascending: false }),
  ]);
  people = ps || [];
  teamEntries = es || [];
  renderTeam();
}

const nameOf = (id) => {
  const p = people.find((x) => x.id === id);
  return p ? p.full_name || p.email : "?";
};

function renderTeam() {
  $("people").innerHTML = people
    .map((p) => {
      const self = p.id === profile.id;
      return `<div class="person"><div>${esc(p.full_name || p.email)}<span class="pill ${p.approved ? "ok" : "wait"}">${p.approved ? (p.role === "admin" ? "Admin" : "Aktiv") : "wartet"}</span><br><span class="muted">${esc(p.email)}</span></div>${
        self
          ? ""
          : `<div class="row-gap">${
              p.approved
                ? `<button class="btn ghost danger" data-act="revoke" data-id="${p.id}">Sperren</button>`
                : `<button class="btn" data-act="approve" data-id="${p.id}">Freischalten</button>`
            }</div>`
      }</div>`;
    })
    .join("");

  const rows = people
    .filter((p) => p.approved)
    .map((p) => {
      const es = teamEntries.filter((e) => e.user_id === p.id);
      const ms = es.reduce((a, e) => a + entryMs(e), 0);
      const on = es.some((e) => !e.check_out);
      return `<tr><td>${esc(p.full_name || p.email)}</td><td>${on ? "ja" : "–"}</td><td>${es.length}</td><td><strong>${fmtDur(ms)} h</strong></td></tr>`;
    });
  $("sumRows").innerHTML = rows.join("") || `<tr><td colspan="4" class="muted">Keine Mitarbeiter.</td></tr>`;

  $("allRows").innerHTML =
    teamEntries
      .map(
        (e) =>
          `<tr><td>${esc(nameOf(e.user_id))}</td><td>${fmtDate(e.check_in)}</td><td>${fmtTime(e.check_in)}</td><td>${e.check_out ? fmtTime(e.check_out) : "läuft…"}</td><td>${fmtDur(entryMs(e))} h</td><td>${esc(e.note)}</td><td><button class="btn ghost danger" data-act="del" data-id="${e.id}">Löschen</button></td></tr>`,
      )
      .join("") || `<tr><td colspan="7" class="muted">Keine Einträge in diesem Monat.</td></tr>`;
}

$("viewTeam").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const { act, id } = b.dataset;
  if (act === "approve" || act === "revoke") {
    await sb.from("profiles").update({ approved: act === "approve" }).eq("id", id);
  } else if (act === "del") {
    if (!confirm("Diesen Zeiteintrag wirklich löschen?")) return;
    await sb.from("time_entries").delete().eq("id", id);
  }
  loadTeam();
});

$("csv").addEventListener("click", () => {
  const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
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

