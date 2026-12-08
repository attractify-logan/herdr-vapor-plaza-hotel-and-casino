// Subscription usage: how much of each plan's limits is left, for the hand's
// Plaza Points card (hand.js) and its menu. Every 5 minutes (and when you pick
// Check Now) a small shell script runs on each machine, the one with the most
// agents first, and asks every service it finds a login for:
//   Claude       its own usage endpoint, with the login Claude Code keeps in
//                ~/.claude/.credentials.json or the Mac Keychain
//   Codex        its own usage endpoint, with ~/.codex/auth.json, or Pi's
//                ~/.pi/agent/auth.json ("openai-codex")
//   oh-my-pi     `omp usage --json --redact`: every provider it is signed in to
//   Antigravity  `agy usage --json`
// The tokens never leave that machine (curl reads its headers from stdin, so
// they aren't in the process list); only the usage JSON comes back. The result
// is shared "vw.usage" = { list, from }: list holds one service per provider,
// { key, name, plan, windows: [{ kind, label, pct, resets }], extra }, pct being
// the percent used. It is written only when it changes.

import { exec, machines, spaces, agents, shared, setShared, knownAgents } from "herdr";

const EVERY = 5 * 60 * 1000;

// A file of ready-made lines (`claude max {...}`, `codex - {...}`, `omp - {...}`,
// `agy - {...}`) in Herdr's folder stands in for every service: demo data for
// screenshots.
//
// Claude's login file also holds the tokens of its MCP servers, each under
// "accessToken" too, so Claude's own is read from after "claudeAiOauth" and
// nowhere else: no other service's token is ever sent to it.
const SCRIPT = `
d="$HOME/.config/herdr-app/usage-demo.txt"
if [ -f "$d" ]; then cat "$d"; exit 0; fi
have() { command -v "$1" 2>/dev/null && return; for b in "$HOME/.local/bin" "$HOME/.bun/bin" /opt/homebrew/bin /usr/local/bin; do [ -x "$b/$1" ] && { printf '%s\\n' "$b/$1"; return; }; done; }
brief() { if command -v timeout >/dev/null 2>&1; then timeout 20 "$@"; elif command -v perl >/dev/null 2>&1; then perl -e 'alarm 20; exec @ARGV' "$@"; else "$@"; fi; }
j=$(security find-generic-password -s "Claude Code-credentials" -w 2>/dev/null || cat "$HOME/.claude/.credentials.json" 2>/dev/null)
c=$(printf %s "$j" | tr -d '\\n' | sed -n 's/.*"claudeAiOauth"//p')
t=$(printf %s "$c" | grep -o '"accessToken" *: *"[^"]*"' | head -1 | sed 's/.*"\\([^"]*\\)"$/\\1/')
p=$(printf %s "$c" | grep -o '"subscriptionType" *: *"[^"]*"' | head -1 | sed 's/.*"\\([^"]*\\)"$/\\1/')
if [ -n "$t" ]; then
  r=$(printf 'Authorization: Bearer %s\\n' "$t" | curl -fsS -m 10 -H @- -H 'anthropic-beta: oauth-2025-04-20' https://api.anthropic.com/api/oauth/usage 2>/dev/null | tr -d '\\n')
  [ -n "$r" ] && printf 'claude %s %s\\n' "\${p:-?}" "$r"
fi
a=""; id=""
if [ -f "$HOME/.codex/auth.json" ]; then
  j=$(tr -d '\\n' < "$HOME/.codex/auth.json")
  a=$(printf %s "$j" | grep -o '"access_token" *: *"[^"]*"' | head -1 | sed 's/.*"\\([^"]*\\)"$/\\1/')
  id=$(printf %s "$j" | grep -o '"account_id" *: *"[^"]*"' | head -1 | sed 's/.*"\\([^"]*\\)"$/\\1/')
fi
if [ -z "$a" ] && [ -f "$HOME/.pi/agent/auth.json" ]; then
  c=$(tr -d '\\n' < "$HOME/.pi/agent/auth.json" | sed -n 's/.*"openai-codex" *: *{\\([^}]*\\)}.*/\\1/p')
  a=$(printf %s "$c" | grep -o '"access" *: *"[^"]*"' | sed 's/.*"\\([^"]*\\)"$/\\1/')
  id=$(printf %s "$c" | grep -o '"accountId" *: *"[^"]*"' | sed 's/.*"\\([^"]*\\)"$/\\1/')
fi
if [ -n "$a" ]; then
  r=$(printf 'Authorization: Bearer %s\\nChatGPT-Account-Id: %s\\n' "$a" "$id" | curl -fsS -m 10 -H @- -H 'User-Agent: codex_cli_rs' https://chatgpt.com/backend-api/wham/usage 2>/dev/null | tr -d '\\n')
  [ -n "$r" ] && printf 'codex - %s\\n' "$r"
fi
o=$(have omp)
if [ -n "$o" ]; then
  r=$(brief "$o" usage --json --redact 2>/dev/null </dev/null | tr -d '\\n')
  [ -n "$r" ] && printf 'omp - %s\\n' "$r"
fi
g=$(have agy)
if [ -n "$g" ]; then
  r=$(brief "$g" usage --json 2>/dev/null </dev/null | tr -d '\\n')
  [ -n "$r" ] && printf 'agy - %s\\n' "$r"
fi
true
`;

// Kept across the mod's copies and reloads (tasks aren't, so busy times out).
const U = (globalThis.__vaporwaveUsage ??= { at: 0, busy: 0, icons: null });

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const HOUR = 3600 * 1000;

// ---- one shape for every service
//
// A limit is a window of some length. The card has a column per kind of window;
// the menu says exactly what each one is.

/** The card's columns, shortest first: [kind, heading]. */
export const KINDS = [
  ["hours", "5 HR"],
  ["day", "DAY"],
  ["week", "WEEK"],
  ["month", "MONTH"],
];

/** Which column a window of this length belongs in. */
function kindOf(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return ms < 12 * HOUR ? "hours" : ms < 60 * HOUR ? "day" : ms < 15 * 24 * HOUR ? "week" : "month";
}

/** "5-hour limit", "Daily limit", "Weekly limit", "30-day limit". */
function limitName(ms) {
  const h = Math.round(ms / HOUR);
  if (h < 20) return `${h}-hour limit`;
  if (h <= 28) return "Daily limit";
  const d = Math.round(h / 24);
  return d === 7 ? "Weekly limit" : `${d}-day limit`;
}

const iso = (v) => {
  if (v == null || v === "") return null;
  const d = new Date(typeof v === "number" && v < 1e11 ? v * 1000 : v);
  // A reset in 1970 is a service's way of saying "nothing used yet".
  return isNaN(d) || d.getFullYear() < 2000 ? null : d.toISOString();
};

const win = (kind, label, pct, resets) => (kind && Number.isFinite(pct) ? { kind, label, pct: Math.max(0, Math.min(100, pct)), resets: iso(resets) } : null);

function claude(plan, j) {
  let windows = [];
  // The newer answer lists every limit; the older one has a field per window.
  for (const l of Array.isArray(j?.limits) ? j.limits : []) {
    const g = String(l?.group ?? l?.kind ?? "");
    const kind = /session|hour/.test(g) ? "hours" : /week/.test(g) ? "week" : /da(il)?y/.test(g) ? "day" : /month/.test(g) ? "month" : null;
    const of = l?.scope?.model?.display_name ?? l?.scope?.surface?.display_name ?? null;
    const name = kind === "hours" ? "5-hour limit" : kind === "week" ? "Weekly limit" : kind === "day" ? "Daily limit" : "Monthly limit";
    windows.push(win(kind, of ? name.replace(" limit", ` ${of} limit`) : name, l?.percent ?? l?.percent_precise, l?.resets_at));
  }
  windows = windows.filter(Boolean);
  if (!windows.length) {
    const add = (key, kind, label) => {
      const w = j?.[key];
      if (w) windows.push(win(kind, label, w.utilization, w.resets_at));
    };
    add("five_hour", "hours", "5-hour limit");
    add("seven_day", "week", "Weekly limit");
    add("seven_day_opus", "week", "Weekly Opus limit");
    add("seven_day_sonnet", "week", "Weekly Sonnet limit");
    windows = windows.filter(Boolean);
  }
  // Extra usage, when it's on, is a budget in dollars.
  let extra = null;
  const s = j?.spend;
  if (s?.enabled && Number.isFinite(s?.limit?.amount_minor) && Number.isFinite(s?.used?.amount_minor)) {
    const unit = 10 ** (s.limit.exponent ?? 2);
    extra = { used: s.used.amount_minor / unit, limit: s.limit.amount_minor / unit, resets: null };
  }
  for (const v of Object.values(j ?? {}))
    if (!extra && v && Number.isFinite(v.limit_dollars) && Number.isFinite(v.used_dollars)) extra = { used: v.used_dollars, limit: v.limit_dollars, resets: v.resets_at ?? null };
  return { key: "claude", name: "Claude", plan: plan && plan !== "?" ? cap(plan) : "", windows, extra };
}

function codex(j) {
  const windows = [];
  for (const w of [j?.rate_limit?.primary_window, j?.rate_limit?.secondary_window])
    if (w) windows.push(win(kindOf(w.limit_window_seconds * 1000), limitName(w.limit_window_seconds * 1000), w.used_percent, w.reset_at));
  return { key: "codex", name: "Codex", plan: j?.plan_type ? cap(j.plan_type) : "", windows: windows.filter(Boolean), extra: null };
}

// oh-my-pi's names for the providers, as [our key, a name for people].
const OMP = {
  anthropic: ["claude", "Claude"],
  "openai-codex": ["codex", "Codex"],
  openai: ["openai", "OpenAI"],
  "google-antigravity": ["antigravity", "Antigravity"],
  "antigravity-cli": ["antigravity", "Antigravity"],
  "google-gemini-cli": ["gemini", "Gemini"],
  "gemini-cli": ["gemini", "Gemini"],
  google: ["gemini", "Gemini"],
  "github-copilot": ["copilot", "Copilot"],
  cursor: ["cursor", "Cursor"],
  xai: ["grok", "Grok"],
  "kimi-code": ["kimi", "Kimi"],
  kimi: ["kimi", "Kimi"],
  moonshot: ["kimi", "Kimi"],
  zai: ["zai", "Z.ai"],
  minimax: ["minimax", "MiniMax"],
  deepseek: ["deepseek", "DeepSeek"],
  qwen: ["qwen", "Qwen"],
};

/** oh-my-pi's report: one service per provider. Several accounts of one provider count as
 *  one pool, so each of its windows shows the average of them. */
function omp(j) {
  const by = new Map();
  for (const r of Array.isArray(j?.reports) ? j.reports : []) {
    const id = String(r?.provider ?? "");
    if (!id) continue;
    const [key, name] = OMP[id] ?? [id, id.split(/[-_]/).map(cap).join(" ")];
    const s = by.get(key) ?? { key, name, plan: r?.metadata?.planType ? cap(String(r.metadata.planType)) : "", sums: new Map(), extra: null };
    by.set(key, s);
    for (const l of Array.isArray(r?.limits) ? r.limits : []) {
      const a = l?.amount ?? {};
      const used = Number.isFinite(a.usedFraction) ? a.usedFraction : Number.isFinite(a.remainingFraction) ? 1 - a.remainingFraction : a.limit > 0 && Number.isFinite(a.used) ? a.used / a.limit : null;
      const ms = l?.window?.durationMs;
      const kind = kindOf(ms);
      if (used === null || !kind) continue;
      // A limit for one model or tier carries its own name beside the window's.
      const own = l.label && l.label !== l.window?.label ? ` (${l.label})` : "";
      const label = limitName(ms) + own;
      const e = s.sums.get(label) ?? { kind, label, sum: 0, n: 0, resets: null };
      e.sum += used * 100;
      e.n++;
      const at = iso(l.window?.resetsAt);
      if (at && (!e.resets || at < e.resets)) e.resets = at;
      s.sums.set(label, e);
    }
  }
  return [...by.values()].map((s) => ({ key: s.key, name: s.name, plan: s.plan, windows: [...s.sums.values()].map((e) => win(e.kind, e.label, e.sum / e.n, e.resets)).filter(Boolean), extra: null }));
}

/** Antigravity's report: groups of models, each with a 5-hour and a weekly limit of its own. */
function agy(j) {
  const windows = [];
  const groups = j?.command?.data?.groups ?? j?.groups ?? [];
  for (const g of Array.isArray(groups) ? groups : [])
    for (const b of Array.isArray(g?.buckets) ? g.buckets : []) {
      if (!Number.isFinite(b?.remaining_fraction)) continue;
      const w = String(b.window ?? "");
      const m = w.match(/^(\d+)\s*h/);
      const ms = m ? Number(m[1]) * HOUR : /week/.test(w) ? 7 * 24 * HOUR : /da(il)?y/.test(w) ? 24 * HOUR : /month/.test(w) ? 30 * 24 * HOUR : null;
      if (!ms) continue;
      const of = String(g.name ?? "").replace(/\s+models$/i, "");
      windows.push(win(kindOf(ms), limitName(ms) + (of ? `, ${of} models` : ""), (1 - b.remaining_fraction) * 100, b.reset_time));
    }
  return { key: "antigravity", name: "Antigravity", plan: "", windows: windows.filter(Boolean), extra: null };
}

/** Machines to ask, the one running the most agents first, This Mac last on a tie. */
function order() {
  const all = spaces();
  const load = (name) => agents().filter((a) => (all.find((s) => s.id === a.space)?.machine ?? null) === name).length;
  return machines()
    .filter((m) => !m.name || m.layout === "ready")
    .map((m) => m.name ?? null)
    .sort((a, b) => load(b) - load(a) || (a ? -1 : 0) - (b ? -1 : 0));
}

// The order the card lists services in: the ones named here first, then the rest by name.
const FIRST = ["claude", "codex", "antigravity", "gemini", "copilot"];
const rank = (s) => (FIRST.indexOf(s.key) + 1 || FIRST.length + 1);
const byPlace = (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name);

/** Asks again (at most every 5 minutes unless now). Each service is taken from the first
 *  machine that knows it, and from its own program before oh-my-pi's copy of the login. */
export async function refreshUsage(now = false) {
  const t = Date.now();
  if (U.busy && t - U.busy < 150000) return;
  if (!now && t - U.at < EVERY) return;
  U.busy = t;
  try {
    const found = new Map();
    const from = [];
    let asked = 0;
    for (const on of order()) {
      const r = await exec("sh", ["-c", SCRIPT], { ...(on ? { on } : {}), timeout: 70000 }).catch(() => null);
      if (r) asked++;
      for (const line of (r?.stdout ?? "").split("\n")) {
        const m = line.match(/^(claude|codex|omp|agy) (\S+) (\{.*\})$/);
        if (!m) continue;
        let j = null;
        try {
          j = JSON.parse(m[3]);
        } catch {
          continue;
        }
        const got = m[1] === "claude" ? [claude(m[2], j)] : m[1] === "codex" ? [codex(j)] : m[1] === "omp" ? omp(j) : [agy(j)];
        for (const s of got) {
          if (found.has(s.key) || !(s.windows.length || s.extra)) continue;
          // Shortest window first (sort keeps the service's own order within a kind).
          s.windows.sort((a, b) => kindAt(a) - kindAt(b));
          found.set(s.key, s);
          const where = on ?? "This Mac";
          if (!from.includes(where)) from.push(where);
        }
      }
    }
    // No machine answered (at launch Herdr may not know them yet): keep the last numbers
    // and ask again on the next minute's tick.
    if (!asked) return;
    U.at = Date.now();
    const out = { list: [...found.values()].sort(byPlace), from: from.join(" and ") || null };
    if (JSON.stringify(out) !== JSON.stringify(shared("vw.usage") ?? null)) setShared("vw.usage", out);
  } finally {
    U.busy = 0;
  }
}

const kindAt = (w) => KINDS.findIndex(([kind]) => kind === w.kind);

/** The services in the shared note (one written by an earlier version has none). */
export function usageList(u = shared("vw.usage")) {
  return Array.isArray(u?.list) ? u.list : [];
}

/** Herdr's program for a service, for its icon: from the agents it knows how to start
 *  (asked once), else from one that is running. */
export function usageIcons() {
  if (!U.icons?.by) {
    U.icons = { by: {} };
    knownAgents()
      .then((list) => {
        for (const a of list) if (a.icon) U.icons.by[a.key] ??= a;
      })
      .catch(() => {});
  }
  for (const a of agents()) if (a.program?.icon) U.icons.by[a.program.key] ??= a.program;
  return U.icons.by;
}

/** The percent used of a service's fullest window of one kind, or null if it has none. */
export function usedOf(s, kind) {
  const of = (s?.windows ?? []).filter((w) => w.kind === kind);
  return of.length ? Math.max(...of.map((w) => w.pct)) : null;
}

/** The percent used of a service's fullest window of any kind. */
export function topPct(s) {
  return s?.windows?.length ? Math.max(...s.windows.map((w) => w.pct)) : null;
}

export const leftOf = (pct) => Math.max(0, Math.round(100 - pct));

function when(isoTime) {
  if (!isoTime) return "";
  const d = new Date(isoTime);
  if (isNaN(d)) return "";
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const pm = h >= 12;
  h = h % 12 || 12;
  const time = `${h}:${m} ${pm ? "PM" : "AM"}`;
  if (d - Date.now() < 20 * 3600 * 1000) return `resets ${time}`;
  return `resets ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]} ${time}`;
}

/** A service in a sentence, for its row's tooltip. */
export function usageSentence(s) {
  const parts = s.windows.map((w) => `${w.label} ${leftOf(w.pct)}% left${w.resets ? ` (${when(w.resets)})` : ""}`);
  return `${s.plan ? `${s.name} ${s.plan}` : s.name}: ${parts.join(" · ")}. Click for all of them.`;
}

/** The usage card's menu: what's left of each service's limits, in plain words. */
export function usageItems() {
  const u = shared("vw.usage");
  const items = [];
  for (const s of usageList(u)) {
    if (items.length) items.push({ sep: true });
    items.push({ label: s.plan ? `${s.name} (${s.plan})` : s.name, header: true });
    for (const w of s.windows) items.push({ label: w.label, detail: `${leftOf(w.pct)}% left${w.resets ? `, ${when(w.resets)}` : ""}` });
    if (s.extra) items.push({ label: "Extra usage", detail: `$${Math.max(0, Math.round(s.extra.limit - s.extra.used))} of $${Math.round(s.extra.limit)} left` });
  }
  if (!items.length) items.push({ label: "No plan login found on any machine", disabled: true });
  items.push({ sep: true });
  const at = U.at ? new Date(U.at) : null;
  if (at) items.push({ label: `Updated ${when(at.toISOString()).replace("resets ", "")}${u?.from ? ` from ${u.from}` : ""}`, disabled: true });
  items.push({ label: "Check Now", act: { usage: true } });
  return items;
}
