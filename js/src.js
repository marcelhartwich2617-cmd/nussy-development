import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://mxenuyyaqjtmbnurafda.supabase.co",
  "sb_publishable_XOif159IXXj5sF68hWfpRA_uw0iH-H7",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const T = {
  de: {
    pill: "Exklusiv für den Sim Racing Club",
    chip: "Websites · Discord-Bots · Software & Apps",
    valid: "Gültig ab dem 18. Dezember 2026 · nur für SRC-Mitglieder · einmal pro Person",
    code: "Dein Code", name: "Name", discord: "Discord-Name", email: "E-Mail",
    project: "Was möchtest du bauen lassen? (optional)", go: "Rabatt sichern",
    privacy: 'Wir speichern Name, Discord-Name, E-Mail und deine Nachricht nur, um dich zu deinem Projekt zu kontaktieren. Mehr in der <a href="/datenschutz.html">Datenschutzerklärung</a>.',
    doneT: "Code eingelöst ✔",
    doneP: "Danke! Wir melden uns bei dir per E-Mail oder Discord, um dein Projekt zu besprechen. Der Rabatt von 50% gilt für dein Projekt, der Umfang und Preis werden schriftlich festgehalten.",
    call: "Discovery Call buchen", other: "EN", title: "SRC-Rabatt | Nussy Development",
    e_invalid_code: "Dieser Code ist nicht gültig.",
    e_not_yet: "Der Code ist ab dem 18. Dezember 2026 einlösbar.",
    e_invalid_input: "Bitte prüfe Name, Discord-Name und E-Mail.",
    e_already_used: "Mit diesen Daten wurde der Code schon eingelöst.",
    e_generic: "Das hat nicht geklappt. Bitte versuche es später erneut.",
  },
  en: {
    pill: "Exclusive for Sim Racing Club",
    chip: "Websites · Discord Bots · Software & Apps",
    valid: "Valid from December 18, 2026 · SRC members only · once per person",
    code: "Your code", name: "Name", discord: "Discord name", email: "Email",
    project: "What would you like us to build? (optional)", go: "Claim discount",
    privacy: 'We store your name, Discord name, email and message only to contact you about your project. More in the <a href="/privacy.html">privacy policy</a>.',
    doneT: "Code redeemed ✔",
    doneP: "Thanks! We will contact you by email or Discord to discuss your project. The 50% discount applies to your project; scope and price are agreed in writing.",
    call: "Book a discovery call", other: "DE", title: "SRC discount | Nussy Development",
    e_invalid_code: "This code is not valid.",
    e_not_yet: "The code can be redeemed from December 18, 2026.",
    e_invalid_input: "Please check your name, Discord name and email.",
    e_already_used: "The code was already redeemed with these details.",
    e_generic: "Something went wrong. Please try again later.",
  },
};

const $ = (id) => document.getElementById(id);
let lang = localStorage.getItem("src-lang") || ((navigator.language || "de").toLowerCase().startsWith("en") ? "en" : "de");
let lastErr = "";

function apply() {
  const t = T[lang];
  document.documentElement.lang = lang;
  document.title = t.title;
  document.querySelectorAll("[data-i]").forEach((el) => {
    const k = el.dataset.i;
    if (k === "privacy") el.innerHTML = t[k];
    else el.textContent = t[k];
  });
  $("lang").textContent = t.other;
  if (lastErr) $("msg").textContent = t["e_" + lastErr] || t.e_generic;
}
$("lang").addEventListener("click", () => {
  lang = lang === "de" ? "en" : "de";
  localStorage.setItem("src-lang", lang);
  apply();
});
apply();

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("msg");
  lastErr = "";
  msg.textContent = "";
  const f = $("form");
  if (!f.checkValidity()) { lastErr = "invalid_input"; msg.textContent = T[lang].e_invalid_input; return; }
  $("go").disabled = true;
  try {
    const { data, error } = await sb.rpc("redeem_src_code", {
      p_code: $("code").value,
      p_name: $("name").value,
      p_discord: $("discord").value,
      p_email: $("email").value,
      p_project: $("project").value,
    });
    if (error || !data) throw error || new Error("no data");
    if (!data.ok) { lastErr = data.error; msg.textContent = T[lang]["e_" + data.error] || T[lang].e_generic; return; }
    f.hidden = true;
    $("done").hidden = false;
  } catch {
    lastErr = "generic";
    msg.textContent = T[lang].e_generic;
  } finally {
    $("go").disabled = false;
  }
});
