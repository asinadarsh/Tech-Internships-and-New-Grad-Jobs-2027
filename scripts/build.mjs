// Rebuilds README.md from Hyriko's public early-career feed.
// Run: node scripts/build.mjs   (Node 18+, no dependencies)
import { readFileSync, writeFileSync } from "node:fs";

const FEED = "https://hyriko.com/api/feeds/early-career";
const res = await fetch(FEED, { headers: { "User-Agent": "hyriko-early-career-list (+https://github.com)" } });
if (!res.ok) throw new Error(`feed ${res.status}`);
const feed = await res.json();
if (!Array.isArray(feed.jobs) || feed.jobs.length === 0) throw new Error("empty feed, keeping the old README");

const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
const age = (iso) => {
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000);
  return d <= 0 ? "today" : `${d}d`;
};
const MODE = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };
const SECTIONS = [
  ["US", "internship", "United States: internships"],
  ["US", "new_grad", "United States: new grad and entry level"],
  ["IN", "internship", "India: internships"],
  ["IN", "new_grad", "India: freshers and entry level"],
  ["CA", "internship", "Canada: internships"],
  ["CA", "new_grad", "Canada: new grad and entry level"],
];
const anchor = (t) => t.toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/ +/g, "-");

const parts = [];
for (const [country, type, title] of SECTIONS) {
  // At most 10 roles per company per section, so one big employer cannot fill it.
  const perCo = new Map();
  const rows = feed.jobs
    .filter((j) => j.country === country && j.type === type)
    .filter((j) => (perCo.set(j.company, (perCo.get(j.company) ?? 0) + 1).get(j.company)) <= 10)
    .slice(0, 250);
  if (!rows.length) continue;
  parts.push({
    title,
    count: rows.length,
    body: [
      `## ${title}`,
      "",
      "| Company | Role | Location | Mode | Posted |",
      "| --- | --- | --- | --- | --- |",
      ...rows.map((j) => `| [${esc(j.company)}](${j.companyUrl}) | [${esc(j.title)}](${j.url}) | ${esc(j.location)} | ${MODE[j.workMode] ?? ""} | ${age(j.postedAt)} |`),
      "",
    ].join("\n"),
  });
}

const updated = new Date(feed.generatedAt).toUTCString().replace(/:\d\d GMT$/, " UTC");
const head = readFileSync(new URL("../HEADER.md", import.meta.url), "utf8")
  .replace("{{UPDATED}}", updated)
  .replace("{{COUNT}}", feed.count.toLocaleString("en-US"))
  .replace("{{DAYS}}", String(feed.days))
  .replace("{{TOC}}", parts.map((p) => `- [${p.title}](#${anchor(p.title)}) (${p.count})`).join("\n"));
writeFileSync(new URL("../README.md", import.meta.url), `${head}\n${parts.map((p) => p.body).join("\n")}`);
console.log(`README: ${feed.count} roles, ${parts.length} sections`);
