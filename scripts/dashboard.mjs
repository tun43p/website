/* global console, URL */
// Draws the site's btop as two SVGs, for the profile README at github.com/tun43p:
// an image there cannot run scripts or load fonts, so this is a still of the same data.
import { readFileSync, writeFileSync } from "node:fs";

import { EMAIL } from "../src/core/constants";
import { PROCS, STACK } from "../src/core/content";

// same palettes as src/app.css
const THEMES = {
  dark: {
    ink: "#000",
    bone: "#e8e6e1",
    ash: "#8f8d88",
    dim: "#57554f",
    rule: "#262624",
    accent: "#43e3b3",
    warn: "#f5c344",
    hot: "#ff5c39",
  },
  light: {
    ink: "#fbfbf8",
    bone: "#1d1d1b",
    ash: "#6b6964",
    dim: "#9a978f",
    rule: "#e3e2dd",
    accent: "#08785a",
    warn: "#e0a800",
    hot: "#d23d1c",
  },
};

const W = 880;
const DOT = 4; // pitch of the dot matrix
const ROWS = 28;
const CELL = 7; // pitch of a meter's cells
const CELLS = 16;

const FACTS = [
  ["role", "independent developer"],
  ["company", "jofnu"],
  ["builds", "ai workflows, trading bots, automation"],
  ["contact", EMAIL],
];

const esc = (s) => String(s).replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const text = (x, y, s, cls = "bone", extra = "") =>
  `<text x="${x}" y="${y}" class="${cls}" ${extra}>${esc(s)}</text>`;
const right = 'text-anchor="end"';

// a rounded box with its title cut into the top border and a hint into the bottom one
function box(x, y, w, h, label, hint) {
  const cut = (s, cx, cy) =>
    `<rect x="${cx}" y="${cy - 6}" width="${s.length * 7.3 + 10}" height="12" class="ink"/>`;
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" class="border"/>`,
    cut(label, x + 10, y),
    text(x + 15, y + 4, label),
    cut(hint, x + w - 20 - hint.length * 7.3, y + h),
    text(x + w - 15, y + h + 4, hint, "ash", right),
  ].join("");
}

function weeks() {
  try {
    const { total, days } = JSON.parse(
      readFileSync(
        new URL("../src/core/contributions.json", import.meta.url),
        "utf8",
      ),
    );
    const list = [];
    for (let i = 0; i < days.length; i += 7) {
      const week = days.slice(i, i + 7);
      list.push({
        date: week[0].date,
        count: week.reduce((s, d) => s + d.count, 0),
      });
    }
    return { total, list };
  } catch {
    return undefined; // contributions.mjs skipped: the box says so instead
  }
}

// contributions per week as btop's cpu graph, two dot columns a week
function graph(x, y, data) {
  const h = ROWS * DOT;
  const max = Math.max(1, ...data.list.map((w) => w.count));
  const out = [
    `<rect x="${x}" y="${y}" width="${data.list.length * 2 * DOT}" height="${h}" fill="url(#grid)"/>`,
  ];
  let month = "";
  data.list.forEach((w, i) => {
    const wx = x + i * 2 * DOT;
    const rows = w.count ? Math.max(1, Math.round((w.count / max) * ROWS)) : 0;
    if (rows) {
      out.push(
        `<rect x="${wx}" y="${y + h - rows * DOT}" width="${2 * DOT}" height="${rows * DOT}" fill="url(#level)" mask="url(#dots)"/>`,
      );
    }
    const m = new Date(w.date).toLocaleString("en-US", {
      month: "short",
      timeZone: "UTC",
    });
    // a label on the very last week would run into the border
    if (m !== month && i < data.list.length - 1) {
      out.push(text(wx, y + h + 16, m.toLowerCase(), "ash small"));
    }
    month = m;
  });
  return out.join("");
}

function meter(x, y, value) {
  return `<rect x="${x}" y="${y}" width="${CELLS * CELL}" height="9" class="rule" mask="url(#cells)"/><rect x="${x}" y="${y}" width="${Math.round(CELLS * value) * CELL}" height="9" fill="url(#meter)" mask="url(#cells)"/>`;
}

function dashboard(c) {
  const data = weeks();
  const gy = 196; // top of the cpu and mem boxes
  const gh = 160;
  const graphY = gy + 16;
  const meterX = 586;
  const py = gy + gh + 24;
  const ph = PROCS.length * 21 + 42;
  const H = py + ph + 42;

  const facts = FACTS.map(
    ([k, v], i) => text(400, 84 + i * 20, k, "ash") + text(480, 84 + i * 20, v),
  );
  const stack = STACK.map((s, i) => {
    const y = gy + 30 + i * 21;
    return (
      text(490, y, s.name) +
      meter(meterX, y - 9, s.use) +
      text(W - 28, y, s.note, "ash", right)
    );
  });
  const procs = PROCS.map((p, i) => {
    const y = py + 46 + i * 21;
    const on = p.state === "R";
    const state = { R: "accent", S: "ash", Z: "hot" }[p.state];
    return (
      text(58, y, p.pid, "ash", right) +
      text(76, y, p.name, on ? "bone" : "ash") +
      text(196, y, p.cmd, "ash") +
      text(440, y, p.stack ?? "", on ? "bone" : "ash") +
      text(W - 28, y, p.state, state, right)
    );
  });
  const running = PROCS.filter((p) => p.state === "R").length;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="tun43p, independent developer: a process monitor">
<style>
text { font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, "DejaVu Sans Mono", monospace; white-space: pre; }
.small { font-size: 10px; }
.name { font-size: 92px; font-weight: 800; letter-spacing: -6px; }
.ink { fill: ${c.ink}; } .bone { fill: ${c.bone}; } .ash { fill: ${c.ash}; }
.rule { fill: ${c.rule}; } .accent { fill: ${c.accent}; } .hot { fill: ${c.hot}; } .bar { fill: #000; }
.border { fill: none; stroke: ${c.dim}; } .line { stroke: ${c.rule}; }
.caret { animation: blink 1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .caret { animation: none; } }
</style>
<defs>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="8"/></clipPath>
<pattern id="grid" width="${DOT * 2}" height="${DOT * 2}" patternUnits="userSpaceOnUse" x="28" y="${graphY}"><rect y="${DOT}" width="3" height="3" class="rule"/></pattern>
<pattern id="dot" width="${DOT}" height="${DOT}" patternUnits="userSpaceOnUse" x="28" y="${graphY}"><rect width="3" height="3" fill="#fff"/></pattern>
<mask id="dots" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#dot)"/></mask>
<pattern id="cell" width="${CELL}" height="9" patternUnits="userSpaceOnUse" x="${meterX}"><rect width="5" height="9" fill="#fff"/></pattern>
<mask id="cells" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#cell)"/></mask>
<linearGradient id="level" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${graphY + ROWS * DOT}" y2="${graphY}"><stop offset=".5" stop-color="${c.accent}"/><stop offset=".5" stop-color="${c.warn}"/><stop offset=".8" stop-color="${c.warn}"/><stop offset=".8" stop-color="${c.hot}"/></linearGradient>
<linearGradient id="meter" gradientUnits="userSpaceOnUse" x1="${meterX}" x2="${meterX + CELLS * CELL}" y1="0" y2="0"><stop stop-color="${c.accent}"/><stop offset=".6" stop-color="${c.warn}"/><stop offset="1" stop-color="${c.hot}"/></linearGradient>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" class="ink"/>
${text(14, 19, "whoami", "accent")}
<path d="M0 28.5H${W}M0 170.5H${W}" class="line"/>
${text(14, 50, "tun43p@jofnu", "accent")}${text(107, 50, "~ % whoami", "ash")}<rect x="186" y="40" width="7" height="13" class="bone caret"/>
${text(10, 144, "tun43p", "bone name")}
${facts.join("\n")}
${box(14, gy, 452, gh, "cpu", data ? `${data.total} contributions, last year` : "no data")}
${data ? graph(28, graphY, data) : ""}
${box(476, gy, W - 490, gh, "mem", "stack")}
${stack.join("\n")}
${box(14, py, W - 28, ph, "proc", `${PROCS.length} processes, ${running} running`)}
${text(58, py + 24, "pid", "ash", right)}${text(76, py + 24, "program", "ash")}${text(196, py + 24, "command", "ash")}${text(440, py + 24, "stack", "ash")}${text(W - 28, py + 24, "s", "ash", right)}
${procs.join("\n")}
<rect y="${H - 24}" width="${W}" height="24" fill="#43e3b3"/>
${text(14, H - 8, "[tun43p]  0:btop*", "bar")}${text(W - 14, H - 8, '"tun43p.com"', "bar", right)}
</g>
</svg>
`;
}

for (const [name, colors] of Object.entries(THEMES)) {
  writeFileSync(
    new URL(`../public/dashboard-${name}.svg`, import.meta.url),
    dashboard(colors),
  );
}
console.log("dashboard: written");
