import { seasonError } from './season.js';

// ==========================================
// SHARED GOOGLE SHEET / CSV PIPELINE
// ==========================================
// One published Google Sheet drives both the public dashboard (App.jsx) and
// the ops admin panel (admin). Each tab is fetched as CSV via the gviz/tq
// endpoint — the sheet just needs to be link-viewable ("Anyone with the
// link -> Viewer"); no "Publish to web" needed.
//
//   • Roster          -> the default first tab (raw Google Form responses).
//   • Config          -> a tab named "Config" (scholarship $, goal, show/hide bar).
//   • SeedBoardPublic -> a tab named "SeedBoardPublic" (Name | Event | Rank) —
//                        the SANITIZED, public-safe seed board. See note below.
//   • Photos          -> a tab named "Photos" (image URL | Caption).
//   • Courts          -> a tab named "Courts" (Court | Now | Next) — live court board.
//   • Matches         -> a tab named "Matches" (Event | Round | Num | Player A/B | ...) — live scores.
//   • Aces            -> a tab named "Aces" (Count) — live ace counter.
//
// Any tab that doesn't exist yet is simply ignored and callers fall back to
// static defaults — so tabs can be added one at a time. The last four
// (SeedBoardPublic, Courts, Matches, Aces) are written automatically by the
// Apps Script in apps-script/ops-write-back.js the first time the admin panel
// saves seeds, publishes a court board, posts a match, or taps +1 on the live
// ace tracker — you don't have to create them by hand.
//
// --- PUBLIC / COMMITTEE DATA SEPARATION ------------------------------------
// This spreadsheet is link-viewable ("Anyone with the link -> Viewer"), which
// means EVERY tab in it — not just the ones this app reads — is fetchable by
// anyone who has the link and knows (or guesses) a tab name via the gviz/tq
// CSV export. That makes it the wrong place to ever store committee-internal
// data: seed-committee notes/deliberation, votes, raw player submissions,
// payment details, etc.
//
// So "SeedBoardPublic" is intentionally a *separate, sanitized* tab —
// Name | Event | Rank ONLY — that the Apps Script writes as the one and only
// publish target for seeding. The admin's full committee view (with notes)
// lives solely in that device's localStorage (see admin/store.js); raw notes
// are stripped before anything ever leaves the browser AND the Apps Script
// (the actual write boundary into this link-viewable sheet) only persists
// the three sanitized columns no matter what a client sends. Never add a
// "Seeds"/"Committee"/notes-bearing tab back into this spreadsheet, and never
// point SEED_BOARD_PUBLIC_CSV_URL (or the public site) at anything else.
export const SHEET_ID = "1u94hz6xL-WbLEQAOW9HLgSvKJ9B1LoqFX7lW1JMnjNM";
// PROD (Cloudflare Pages) routes reads through the edge-cached /api/sheet
// Function so 50+ phones polling collapse into ~1 Google fetch per tab/window.
// (Once the sheet is set to "Restricted", that Function reads it via the
// owner-run Apps Script doGet — see functions/api/sheet.js + apps-script/.)
// DEV (vite) has no Function, so it hits gviz directly — which means local dev
// reads FALL BACK to the static defaults once the sheet is private (gviz 403s).
// That's fine: the admin panel still works fully on localStorage in dev.
const READ_BASE = import.meta.env?.PROD ? "/api/sheet?tab=" : "";
export const sheetCsv = (tab = "") =>
  READ_BASE
    ? `${READ_BASE}${encodeURIComponent(tab)}`
    : `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv${tab ? `&sheet=${encodeURIComponent(tab)}` : ""}`;

export const ROSTER_CSV_URL  = sheetCsv();           // default tab = Form responses
export const CONFIG_CSV_URL  = sheetCsv("Config");   // scholarship $ + toggles
// Public-safe seed board ONLY — Name | Event | Rank. The public site must
// never read seed data from anywhere else (see "PUBLIC / COMMITTEE DATA
// SEPARATION" above) — that's how raw committee notes stay off the live site.
export const SEED_BOARD_PUBLIC_CSV_URL = sheetCsv("SeedBoardPublic");
export const PHOTOS_CSV_URL  = sheetCsv("Photos");   // gallery / wheel images
export const COURT_BOARD_CSV_URL = sheetCsv("Courts");  // live court board (Court | Now | Next)
export const MATCHES_CSV_URL     = sheetCsv("Matches"); // live scores (Event | Round | Num | ...)
export const ACES_CSV_URL        = sheetCsv("Aces");    // live ace counter (Count)
export const ACE_PLEDGES_CSV_URL = sheetCsv("AcePledges"); // Ace Pledge joiner count (Count) — read with mapAces
export const OPSSTATUS_CSV_URL   = sheetCsv("OpsStatus"); // admin reg-status overlay (Name | Status)
export const ANNOUNCEMENTS_CSV_URL = sheetCsv("Announcements"); // staff posts (Id | Timestamp | Event | Category | Message)

// Announcement categories — one list shared by the admin composer and the
// public renderer so a posted category always has a public label. 'weather'
// is the emphasized class (amber warning styling on the public site).
export const ANNOUNCE_CATEGORIES = [
  { key: "weather", label: "Weather" },
  { key: "schedule", label: "Schedule" },
  { key: "round", label: "Round update" },
  { key: "courts", label: "Courts" },
  { key: "lost-found", label: "Lost & found" },
  { key: "food", label: "Food & water" },
  { key: "awards", label: "Awards" },
  { key: "general", label: "General" },
];

// --- WRITE-BACK ------------------------------------------------------------
// Google's CSV export is read-only, so by itself the admin panel can only
// write to this browser's localStorage (see pushToSheet in admin/store.js —
// it already fires a POST here on every edit; it's just a no-op while this
// is blank). To make admin edits actually land in the spreadsheet — and
// therefore flow through to the public site's live reads above — deploy the
// ready-to-go Apps Script at apps-script/ops-write-back.js (full setup
// instructions are in that file's header comment) and paste its Web App URL
// below:
//
//   export const SHEET_WRITE_URL = "https://script.google.com/macros/s/AKfycb.../exec";
//
// That one script is what makes Seeds, the Court Board, and Match scores
// actually go live from the admin panel — COURT_BOARD_CSV_URL and
// MATCHES_CSV_URL above are already pointed at the tabs it creates. Until
// it's deployed, every admin screen keeps working fully offline against
// localStorage (and roster reads still come live from ROSTER_CSV_URL) — it
// just doesn't write back to the spreadsheet yet.
export const SHEET_WRITE_URL = "https://script.google.com/macros/s/AKfycby1CP-FQNwOoKYkDiiFEzoUbrEkg2427Iyt4x_GXwjeVsB9rlOPMYJOZQiygkI5fDbM7Q/exec";

// Static fallback for the live court board — shown until COURT_BOARD_CSV_URL
// resolves (or if the fetch ever fails). 9 empty courts; "live" flips to true
// automatically once a real "Courts" tab is found.
export const COURT_BOARD = {
  live: false,
  updated: "",
  courts: Array.from({ length: 9 }, (_, i) => ({ court: i + 1, now: "", next: "" })),
};

// Fallback shown only when ROSTER_CSV_URL is blank or the live fetch fails,
// so neither the dashboard nor the admin panel ever renders an empty roster.
// Coordinators only, no bios: this CAN render publicly on a failed fetch, so
// it must stay free of inside jokes / committee-side commentary.
export const fallbackRoster = [
  { name: "Ashwin Yedavalli", classYear: "19", events: "Singles & Doubles", status: "Verified", bio: "" },
  { name: "Aanan Kashyap", classYear: "19", events: "Doubles", status: "Verified", bio: "" },
  { name: "Venil Tummarakota", classYear: "Alumni", events: "Singles & Doubles", status: "Verified", bio: "" }
];

// Minimal RFC-4180-ish CSV parser (handles quoted fields, commas, newlines).
export function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// Map CSV rows -> roster objects via flexible, case-insensitive header matching.
// Works with both a simple "Name/Class/Events/Status/Bio" sheet AND a raw Google
// Form responses sheet (where Singles/Doubles are separate yes/no questions).
//
// Optional columns that can be added to the form-responses sheet (to the right
// of the auto-filled form columns) to control the public dashboard:
//   • "Status"  -> put "Verified" once the entry is confirmed for the public roster.
//                  Actual payment confirmation is tracked in the admin Payments tab.
//   • "Hide"    -> put "y" (or x/true/1) to hide that person from the dashboard.
export function mapRoster(rows) {
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
  const iName = col("name");
  const iClass = col("class", "year", "grad");
  // A single explicit "Events" column wins; otherwise derive from the two
  // separate Form questions ("Doubles tourney (Saturday…)" / "Singles tourney…").
  const iEvents = headers.findIndex(h => /\bevents?\b/.test(h) && !h.includes("tourney"));
  const iDoubles = headers.findIndex(h => h.includes("doubles") && (h.includes("tourney") || h.includes("saturday")));
  const iSingles = headers.findIndex(h => h.includes("singles") && (h.includes("tourney") || h.includes("sunday")));
  // Status: explicit Status/Verified/Confirm column only — NOT the form's
  // "Payment method" question (which isn't a confirmation of payment).
  const iStatus = col("status", "verif", "confirm");
  // Bio: a committee-curated exact "Bio" column WINS (lets ops clean up an
  // inappropriate self-submitted nickname without touching Form Responses);
  // otherwise fall back to the registrant's optional "yearbook line".
  const iBioOverride = headers.indexOf("bio");
  const iYearbook = col("yearbook", "nickname", "about", "quote");
  // "Did they decline the optional line?" — drop junk like "not really" / "no".
  const declined = v => /^(no|nope|nah|no thanks|not really|n\/?a|none|-+|\.+)$/i.test((v || "").trim());
  const iHide = col("hide", "hidden");
  const iPartner = col("partner");
  const iShirt = col("shirt");
  if (iName < 0) return [];

  // Did they opt in to an event? "Sign me up!" = yes; "No thanks." / "Not
  // playing…" / blank / "N/A" = no.
  const optedIn = v => {
    const s = (v || "").trim().toLowerCase();
    return !!s && !/(no thanks|not playing|^no\b|^n\/a$|^nope$|^-+$)/.test(s);
  };

  return rows.slice(1)
    .filter(r => (r[iName] || "").trim())
    .filter(r => !(iHide >= 0 && /^(y|yes|true|1|hide|x|✓)$/i.test((r[iHide] || "").trim())))
    .map(r => {
      const s = (iStatus >= 0 ? r[iStatus] : "").trim().toLowerCase();
      const verified = /verif|paid|confirm|complete/.test(s) ||
        ["y", "yes", "true", "1", "done", "✓"].includes(s);
      let events = iEvents >= 0 ? (r[iEvents] || "").trim() : "";
      if (!events) {
        const d = iDoubles >= 0 && optedIn(r[iDoubles]);
        const g = iSingles >= 0 && optedIn(r[iSingles]);
        events = d && g ? "Singles & Doubles" : d ? "Doubles" : g ? "Singles" : "Supporter";
      }
      const partnerRaw = iPartner >= 0 ? (r[iPartner] || "").trim() : "";
      const partner = (events.includes("Doubles") && optedIn(partnerRaw))
        ? partnerRaw.replace(/\b\w/g, c => c.toUpperCase())
        : "";
      // Blank out a non-answer class year ("N/A", "none", "-", …) so it renders
      // empty everywhere instead of a literal "N/A". `declined` deliberately
      // does NOT match "Alumni", which stays a valid class label.
      const classYearRaw = iClass >= 0 ? (r[iClass] || "").trim() : "";
      return {
        name: r[iName].trim(),
        classYear: declined(classYearRaw) ? "" : classYearRaw,
        events,
        partner,
        status: verified ? "Verified" : "Pending",
        bio: (() => {
          const curated = iBioOverride >= 0 ? (r[iBioOverride] || "").trim() : "";
          const line = iYearbook >= 0 ? (r[iYearbook] || "").trim() : "";
          const b = curated || line;
          return declined(b) ? "" : b;
        })(),
        shirtSize: iShirt >= 0 ? (r[iShirt] || "").trim() : "",
      };
    });
}

// --- CONFIG TAB -> { raised, goal, showBar, seedsFinal } -------------------
// Expects a two-column "Key | Value" tab. Recognized keys (case/spacing
// insensitive): "raised" (authoritative public scholarship total), "goal"
// (target $), "show bar" (yes/no), "seeds final" (yes/no — locks the field:
// seed board flips to "Final Seeds" and open bracket lines become BYEs).
// Returns only the keys it actually found, so unset keys keep their defaults.
export function mapConfig(rows) {
  if (!rows || rows.length < 1) return {};
  const out = {};
  const truthy = v => /^(y|yes|true|1|on|show)$/i.test((v || "").trim());
  const falsy = v => /^(n|no|false|0|off|hide)$/i.test((v || "").trim());
  rows.forEach(r => {
    const key = (r[0] || "").trim().toLowerCase().replace(/\s+/g, " ");
    const val = (r[1] || "").trim();
    if (!key || key === "key") return; // skip a header row if present
    if (/raised|funding|amount|current/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n)) out.raised = n;
    } else if (/goal|target/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n)) out.goal = n;
    } else if (key === 'season2027') {
      // A missing row is a fresh season. A malformed or duplicate row must
      // never activate a form or be overwritten by the admin's defaults.
      try {
        const season = JSON.parse(val);
        if ('season' in out || seasonError(season)) out.season = null;
        else out.season = season;
      } catch { out.season = null; }
    } else if (/final|lock/.test(key) && !/min/.test(key)) {
      // !min guard: without it this branch swallows "Finals min" (a schedule
      // number handled further down) and that knob silently never applies.
      if (truthy(val)) out.seedsFinal = true;
      else if (falsy(val)) out.seedsFinal = false;
    } else if (/bar|meter|progress|scholarship/.test(key)) {
      if (truthy(val)) out.showBar = true;
      else if (falsy(val)) out.showBar = false;
    } else if (/court/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n > 0) out.courts = n;
    } else if (/doub/.test(key) && /min/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n > 0) out.doublesMin = n;
    } else if (/sing/.test(key) && /min/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n > 0) out.singlesMin = n;
    } else if (/(r1|first.?round|round.?1)/.test(key) && /min/.test(key)) {
      // "R1 min" — singles round 1 (+ Comeback R1) shorter format; 0 = off
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n >= 0) out.r1Min = n;
    } else if (/(qf|quarter|pro.?set)/.test(key) && /min/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n > 0) out.qfMin = n;
    } else if (/warm/.test(key)) {
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n >= 0) out.warmupMin = n;
    } else if (/back.?draw|consol/.test(key) && /min/.test(key)) {
      // "Backdraw min" — shorter pro sets for West/North/South/consolation
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n > 0) out.backdrawMin = n;
    } else if (/rest|break/.test(key) && /min/.test(key)) {
      // "Rest min" — minimum turnaround between a team's matches
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n >= 0) out.restMin = n;
    } else if (/final/.test(key) && /min/.test(key)) {
      // "Finals min" — singles semis/finals as best-of-3 (0 = pro sets)
      const n = parseInt(val.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(n) && n >= 0) out.finalsMin = n;
    }
  });
  return out;
}

// --- SeedBoardPublic TAB -> [{ name, type, rank, result, utr, wtn, notes }] -
// Columns (flexible, any order): Name | Event | Rank, plus optional
// Result | UTR | WTN | Note IF a sheet owner deliberately adds them by hand.
// NOTE: the live write-back (apps-script/ops-write-back.js) only ever
// publishes Name | Event | Rank — Result/UTR/WTN/Note come back blank for any
// row it writes. Those extra columns exist purely so a human can curate a
// short, *reviewed* blurb directly in the sheet if they want one; they are
// never populated from raw admin/committee free text. Treat anything in this
// tab as already public — never wire raw committee data into it.
export function mapSeeds(rows) {
  if (!rows || rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
  const iName = col("name", "team", "player");
  const iType = col("event", "type", "draw");
  const iRank = col("rank", "seed");
  const iResult = col("result");
  const iUtr = col("utr");
  const iWtn = col("wtn");
  const iNotes = col("note", "blurb", "comment");
  if (iName < 0 || iType < 0) return [];
  return rows.slice(1)
    .filter(r => (r[iName] || "").trim())
    .map(r => {
      const typeRaw = (r[iType] || "").trim().toLowerCase();
      const type = typeRaw.includes("doub") ? "Doubles" : "Singles";
      const rank = parseInt(String(r[iRank] || "").replace(/[^0-9]/g, ""), 10);
      return {
        name: r[iName].trim(),
        type,
        rank: isNaN(rank) ? 99 : rank,
        result: iResult >= 0 ? (r[iResult] || "").trim() : "",
        utr: iUtr >= 0 ? (r[iUtr] || "").trim() : "",
        wtn: iWtn >= 0 ? (r[iWtn] || "").trim() : "",
        notes: iNotes >= 0 ? (r[iNotes] || "").trim() : "",
      };
    })
    .sort((a, b) => a.rank - b.rank);
}

// --- PHOTOS TAB -> [{ src, caption }] --------------------------------------
// Columns (flexible): URL (or Image/Link/Photo) | Caption (or Year/Label).
// URLs must be DIRECT image links (end in .jpg/.png, or be hotlinkable).
export function mapGallery(rows) {
  if (!rows || rows.length < 1) return [];
  let headers = rows[0].map(h => h.trim().toLowerCase());
  const looksLikeHeader = headers.some(h => /url|image|link|photo|caption|year|label/.test(h));
  let body = rows;
  let iUrl = 0, iCap = 1;
  if (looksLikeHeader) {
    const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
    iUrl = col("url", "image", "link", "photo", "src");
    iCap = col("caption", "year", "label", "title");
    body = rows.slice(1);
    if (iUrl < 0) iUrl = 0;
  }
  return body
    .map(r => ({ src: (r[iUrl] || "").trim(), caption: iCap >= 0 ? (r[iCap] || "").trim() : "" }))
    .filter(p => /^https?:\/\//i.test(p.src));
}

// Parse the court-board CSV into 9 court rows (overlaid onto empty courts).
export function mapCourtBoard(rows) {
  if (rows.length < 2) return null;
  const headers = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
  const iCourt = col("court"), iNow = col("now", "current", "on"), iNext = col("next", "up");
  if (iCourt < 0) return null;
  const by = {};
  rows.slice(1).forEach(r => {
    const c = parseInt(String(r[iCourt] || "").replace(/\D/g, ""), 10);
    if (c >= 1 && c <= 9) by[c] = { now: iNow >= 0 ? (r[iNow] || "").trim() : "", next: iNext >= 0 ? (r[iNext] || "").trim() : "" };
  });
  return Array.from({ length: 9 }, (_, i) => ({ court: i + 1, now: by[i + 1]?.now || "", next: by[i + 1]?.next || "" }));
}

// --- MATCHES TAB -> [{ event, round, num, a, b, court, status, score, winner }]
// Columns (flexible): Event | Round | Num | Player A | Player B | Court | Status | Score | Winner
// This is what the public "Live Scores" section reads — it's written
// automatically by apps-script/ops-write-back.js as the admin scores matches.
// Announcements tab -> [{ id, ts, event, category, message }], newest first,
// capped so a season of posts can't bloat the payload. Header-flexible like
// mapMatches; rows without a message are dropped.
export function mapAnnouncements(rows) {
  if (!rows || rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
  const iId = col("id");
  const iTs = col("timestamp", "time", "date");
  const iEvent = col("event");
  const iCat = col("category", "type");
  const iMsg = col("message", "text", "announcement");
  if (iMsg < 0) return [];
  return rows.slice(1)
    .map(r => ({
      id: iId >= 0 ? (r[iId] || "").toString().trim() : "",
      ts: iTs >= 0 ? (r[iTs] || "").toString().trim() : "",
      event: (iEvent >= 0 ? (r[iEvent] || "").toString().trim() : "") || "Both",
      category: ((iCat >= 0 ? (r[iCat] || "").toString().trim() : "") || "general").toLowerCase(),
      message: (r[iMsg] || "").toString().trim(),
    }))
    .filter(a => a.message)
    .sort((a, b) => new Date(b.ts) - new Date(a.ts))
    .slice(0, 20);
}

// Google Sheets auto-coerces set scores that LOOK like dates — "6-2" becomes
// June 2, and the Apps Script read path stringifies the Date back out as
// "Tue Jun 02 2026 00:00:00 GMT-0700 (…)". Reverse the mangling on read:
// month → first number, day → second ("Jun 02" → "6-2", "Oct 07" → "10-7").
// Scores Sheets can't parse as dates ("6-0", "4-2, 4-1") pass through
// untouched, so this only ever fires on the mangled form.
const MONTH_NUM = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const cleanScore = (raw) => {
  const v = (raw || "").toString().trim();
  const m = v.match(/^(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) ([A-Z][a-z]{2}) (\d{1,2}) \d{4} /);
  if (m && MONTH_NUM[m[1]]) return `${MONTH_NUM[m[1]]}-${parseInt(m[2], 10)}`;
  return v;
};

export function mapMatches(rows) {
  if (!rows || rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  const col = (...names) => headers.findIndex(h => names.some(n => h.includes(n)));
  const iEvent = col("event", "draw");
  const iRound = col("round");
  const iNum = col("num", "match");
  const iA = col("player a", "team a", "side a");
  const iB = col("player b", "team b", "side b");
  const iCourt = col("court");
  const iStatus = col("status");
  const iScore = col("score");
  const iWinner = col("winner");
  const iId = headers.findIndex(h => h === "id"); // exact — avoid matching other headers
  if (iA < 0 || iB < 0) return [];
  return rows.slice(1)
    .filter(r => (r[iA] || r[iB] || "").toString().trim())
    .map(r => {
      const typeRaw = (iEvent >= 0 ? r[iEvent] : "").toString().trim().toLowerCase();
      return {
        id: iId >= 0 ? (r[iId] || "").toString().trim() : "",
        event: typeRaw.includes("doub") ? "Doubles" : "Singles",
        round: iRound >= 0 ? (r[iRound] || "").toString().trim() : "",
        num: iNum >= 0 ? (r[iNum] || "").toString().trim() : "",
        a: (r[iA] || "").toString().trim(),
        b: (r[iB] || "").toString().trim(),
        court: iCourt >= 0 ? (r[iCourt] || "").toString().trim() : "",
        status: (iStatus >= 0 ? (r[iStatus] || "").toString().trim().toLowerCase() : "") || "scheduled",
        score: iScore >= 0 ? cleanScore(r[iScore]) : "",
        winner: iWinner >= 0 ? (r[iWinner] || "").toString().trim().toLowerCase() : "",
      };
    });
}

// --- ACES TAB -> { count } | null -------------------------------------------
// Single "Count" column, written by writeAces_ in apps-script/ops-write-back.js
// every time the admin taps +1/-1 on the live Ace Tracker. Returns null until
// that first tap creates the tab + writes a row, so the public Ace Tracker
// (App.jsx, Brackets tab) stays hidden rather than showing a premature "0".
export function mapAces(rows) {
  if (!rows || rows.length < 2) return null;
  const n = parseInt(String(rows[1][0] || "").replace(/[^0-9]/g, ""), 10);
  return { count: isNaN(n) ? 0 : n };
}

// --- OPSSTATUS TAB -> { "<lowercased name>": "Verified" | "Pending" } --------
// Display-safe Name|Status overlay written by writeStatus_ in
// apps-script/ops-write-back.js when the admin taps a registration-status chip
// (src/admin/sections/Registrations.jsx). App.jsx merges it over the roster's
// own Status column on read, so an admin "Confirmed" flips the public board to
// Verified/Confirmed WITHOUT writing into the raw Form-responses tab — see the "WHY
// participant ISN'T HANDLED" note in ops-write-back.js for why that tab is
// off-limits. Only Name + Verified/Pending crosses the wire (no PII). Keyed by
// lowercased/trimmed name for a case-insensitive match against the roster.
export function mapOpsStatus(rows) {
  const map = {};
  if (!rows || rows.length < 2) return map;
  for (let i = 1; i < rows.length; i++) {
    const name = String(rows[i][0] || "").trim().toLowerCase();
    const status = String(rows[i][1] || "").trim();
    if (name.startsWith("__")) continue;
    if (name) map[name] = /^verif/i.test(status) ? "Verified" : "Pending";
  }
  return map;
}

// --- MERCH (Gear Locker) -----------------------------------------------------
// Standalone items sold via Venmo (see VENMO_URL in App.jsx). Each item carries
// its own `price` (public sale price) and `cost` (contract unit cost) so the
// admin can show live margin / scholarship contribution. Shared between the
// public Gear Locker cards and the admin's "Other gear" order/stock planner
// (src/admin/sections/Merch.jsx) so the two never drift — the public site can't
// sell something the gear-locker table isn't tracking.
//
// Pricing is cost-aware "accessible" tier: clean Venmo-friendly numbers that
// clear cost comfortably while still selling through. Labels/descriptions and
// colorways mirror the final placed order + product art:
//   hats = black (white AR) or gold (maroon AR)
//   towels = white with a maroon or gold AR
//   sweatbands = maroon, white, or black wrist pair, each with the gold AR
// `key` is also the localStorage order/stock key in admin Merch, so keep keys
// stable even when a label changes (sweatbands still keys off "wristbands").
export const MERCH_ITEMS = [
  { key: "hat", label: "AR Hat", price: 20, cost: 13, img: "/merch-hat.jpg", desc: "Embroidered AR cap — white with red AR text (this year's run)." },
  { key: "wristbands", label: "Sweatbands", price: 10, cost: 6.25, img: "/merch-sweatbands.jpg", desc: "Wrist pair — maroon/gold, black/white, or white/gold AR." },
  { key: "towel", label: "Court Towel", price: 12, cost: 9, img: "/merch-towel.jpg", desc: "White sideline towel with a maroon or gold AR." },
];

// Extra Vegas Gold tees beyond the one included with each $40 entry. Sold to
// non-players / anyone wanting a spare; buyers put their size in the Venmo note.
// Cost mirrors the contract sheet ($11.75); inventory is the leftover order tracked
// per-size in the admin shirt planner.
export const TEE_PRICE = 20;
export const TEE_COST = 11.75;

// "Locker Bundle" — all three extras in one Venmo note for a small discount,
// to lift multi-item sales and clear the lower-velocity towels/sweatbands.
// `keys` reference MERCH_ITEMS so the bundle can never list an untracked item.
export const MERCH_BUNDLE = {
  label: "Locker Bundle",
  price: 36, // hat $20 + towel $12 + sweatbands $10 = $42, save $6
  keys: ["hat", "towel", "wristbands"],
  desc: "AR hat + court towel + sweatbands — one Venmo note, save $6.",
};
