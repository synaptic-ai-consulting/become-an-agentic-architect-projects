import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const cdpPath =
  process.argv[2] ||
  "C:/Users/Carmelo/.cursor/browser-logs/cdp-response-Runtime.evaluate-2026-12-15T12-31-09-430Z.json";

function saoPauloParts(iso) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).formatToParts(new Date(iso));
}

function formatDate(iso) {
  // Match Maven CLP dates (school timezone America/Sao_Paulo).
  const parts = saoPauloParts(iso);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  const monthRaw = get("month");
  const monthMap = {
    Jan: "Jan",
    Feb: "Feb",
    Mar: "Mar",
    Apr: "Apr",
    May: "May",
    Jun: "June",
    Jul: "July",
    Aug: "Aug",
    Sep: "Sep",
    Oct: "Oct",
    Nov: "Nov",
    Dec: "Dec",
  };
  return `${monthMap[monthRaw] || monthRaw} ${Number(get("day"))}, ${get("year")}`;
}

function slugify(name) {
  return String(name || "anon")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function dateSlug(iso) {
  const parts = saoPauloParts(iso);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  const monthNum = {
    Jan: "01",
    Feb: "02",
    Mar: "03",
    Apr: "04",
    May: "05",
    Jun: "06",
    Jul: "07",
    Aug: "08",
    Sep: "09",
    Oct: "10",
    Nov: "11",
    Dec: "12",
  }[get("month")];
  return `${get("year")}-${monthNum}-${get("day")}`;
}

const cdp = JSON.parse(fs.readFileSync(cdpPath, "utf8"));
const apiReviews = cdp.result.value.reviews.slice();
// Chronological oldest → newest for index numbering
apiReviews.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

const oldManifest = JSON.parse(
  fs.readFileSync(path.join(root, "assets/reviews/manifest.json"), "utf8")
);
const oldByKey = new Map();
for (const r of oldManifest.reviews || []) {
  oldByKey.set(`${String(r.name).toLowerCase()}|${r.date}`, r);
  oldByKey.set(String(r.name).toLowerCase(), r);
}

const reviews = apiReviews.map((r, i) => {
  const date = formatDate(r.created_at);
  const nameKey = String(r.name).toLowerCase();
  const old =
    oldByKey.get(`${nameKey}|${date}`) ||
    oldByKey.get(nameKey) ||
    null;
  const index = i + 1;
  const pad = String(index).padStart(2, "0");
  const file =
    old?.file && fs.existsSync(path.join(root, "assets/reviews", old.file))
      ? old.file
      : `${pad}-${slugify(r.name)}-${dateSlug(r.created_at)}.png`;
  const text = String(r.review || "").trim();
  return {
    index,
    file,
    name: r.name,
    title: r.title || "",
    date,
    badge: r.badge || "LIVE COHORT",
    truncated_in_ui: text.length > 280,
    review_text: text,
  };
});

const manifest = {
  source: "https://maven.com/carmelo-iaria/agentic-architect#course-reviews",
  captured: new Date().toISOString().slice(0, 10),
  count: reviews.length,
  maven_rating: "4.9",
  maven_ratings: 40,
  stage: "R — Referrals (post-course alumni proof)",
  note: "Synced from Maven course reviews API (api.maven.com/courses/16876/reviews). PNG filenames retained when a prior local crop existed; new entries keep a stable filename even if no PNG was captured.",
  reviews,
  ordering: `Chronological by review date received (oldest = 01, newest = ${String(
    reviews.length
  ).padStart(2, "0")}).`,
};

const out = path.join(root, "assets/reviews/manifest.json");
fs.writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`Wrote ${reviews.length} reviews to ${out}`);
console.log(
  "Newest:",
  reviews
    .slice(-8)
    .map((r) => `${r.index}:${r.name}`)
    .join(", ")
);
