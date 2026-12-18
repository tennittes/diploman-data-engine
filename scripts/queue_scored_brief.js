#!/usr/bin/env node
/**
 * Diploman Times - Scored Editorial & Subdomain Queue Builder (Governance Score)
 * File: scripts/queue_scored_brief.js
 */

const fs = require("fs");
const path = require("path");

const MAIN_DOMAIN_URL = "https://www.diplomantimes.com";
const GOV_SUBDOMAIN_URL = "https://governancescore.diplomantimes.com";
const TERMINAL_URL = "https://governancescore.diplomantimes.com/p/daily-macro-intelligence-terminal.html";
const TRACKER_URL = "https://governancescore.diplomantimes.com/p/daily-policy-tracker.html";

const GOV_SCHEDULE = {
  vertical: "governancescore",
  prefix: "scored-gov",
  subdomainPrefix: "sub-gov",
  publishAfterTimeUtc: "10:00:00.000Z",
  subdomainPublishAfterTimeUtc: "07:00:00.000Z",
  windowUtc: "10:00-10:59 UTC",
  windowWat: "11:00-11:59 WAT",
  subdomainWindowUtc: "07:00-07:59 UTC",
  subdomainWindowWat: "08:00-08:59 WAT"
};

const EXECUTIVE_BY_KEY = {
  abia: "Governor Alex Otti",
  adamawa: "Governor Ahmadu Fintiri",
  "akwa-ibom": "Governor Umo Eno",
  anambra: "Governor Chukwuma Soludo",
  bauchi: "Governor Bala Mohammed",
  bayelsa: "Governor Douye Diri",
  benue: "Governor Hyacinth Alia",
  borno: "Governor Babagana Zulum",
  "cross-river": "Governor Bassey Otu",
  delta: "Governor Sheriff Oborevwori",
  ebonyi: "Governor Francis Nwifuru",
  edo: "Governor Monday Okpebholo",
  ekiti: "Governor Biodun Oyebanji",
  enugu: "Governor Peter Mbah",
  fct: "Minister Nyesom Wike",
  gombe: "Governor Inuwa Yahaya",
  imo: "Governor Hope Uzodimma",
  jigawa: "Governor Umar Namadi",
  kaduna: "Governor Uba Sani",
  kano: "Governor Abba Kabir Yusuf",
  katsina: "Governor Dikko Radda",
  kebbi: "Governor Nasir Idris",
  kogi: "Governor Usman Ododo",
  kwara: "Governor AbdulRahman AbdulRazaq",
  lagos: "Governor Babajide Sanwo-Olu",
  nasarawa: "Governor Abdullahi Sule",
  niger: "Governor Umar Bago",
  ogun: "Governor Dapo Abiodun",
  ondo: "Governor Lucky Aiyedatiwa",
  osun: "Governor Ademola Adeleke",
  oyo: "Governor Seyi Makinde",
  plateau: "Governor Caleb Mutfwang",
  rivers: "Governor Siminalayi Fubara",
  sokoto: "Governor Ahmad Aliyu",
  taraba: "Governor Agbu Kefas",
  yobe: "Governor Mai Mala Buni",
  zamfara: "Governor Dauda Lawal"
};

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIndex = token.indexOf("=");
    if (eqIndex !== -1) {
      args[token.slice(2, eqIndex)] = token.slice(eqIndex + 1);
    } else {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = "true";
      }
    }
  }
  return args;
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function readJson(filePath, fallback = null) {
  if (!filePath || !fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function normalizeUtcDate(dateStr, fallbackDate) {
  const raw = String(dateStr || "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return fallbackDate;
}

function shiftUtcDays(dateStr, deltaDays) {
  const clean = normalizeUtcDate(dateStr, "2026-01-01");
  const d = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return clean;
  d.setUTCDate(d.getUTCDate() + Number(deltaDays || 0));
  return d.toISOString().slice(0, 10);
}

function getUtcDow(dateStr) {
  const clean = normalizeUtcDate(dateStr, "2026-01-01");
  const d = new Date(`${clean}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? 1 : d.getUTCDay();
}

function deriveMondayOfWeek(dateStr) {
  const clean = normalizeUtcDate(dateStr, "2026-01-01");
  const dow = getUtcDow(clean);
  const offset = dow === 0 ? -6 : 1 - dow;
  return shiftUtcDays(clean, offset);
}

function normalizeJurisdictionKey(entity) {
  const raw = String(entity || "").trim();
  const lower = raw.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (lower === "fct" || lower === "fct abuja" || lower === "abuja") return "fct";
  return lower.replace(/\s+/g, "-");
}

function sameEntity(a, b) {
  const na = normalizeJurisdictionKey(a);
  const nb = normalizeJurisdictionKey(b);
  return Boolean(na && nb && na === nb);
}

function slugify(str) {
  return normalizeJurisdictionKey(str) || "default";
}

function escapeXml(str) {
  const amp = String.fromCharCode(38);
  const lt = String.fromCharCode(60);
  const gt = String.fromCharCode(62);
  const quot = String.fromCharCode(34);
  const apos = String.fromCharCode(39);
  return String(str ?? "")
    .split(amp).join(`${amp}amp;`)
    .split(lt).join(`${amp}lt;`)
    .split(gt).join(`${amp}gt;`)
    .split(quot).join(`${amp}quot;`)
    .split(apos).join(`${amp}apos;`);
}

function formatNum(val, decimals = 1) {
  const n = Number(val);
  if (!Number.isFinite(n)) return (0).toFixed(decimals);
  return n.toFixed(decimals);
}

function formatDelta(val, decimals = 1) {
  const n = Number(val);
  if (!Number.isFinite(n)) return (0).toFixed(decimals);
  const rounded = Math.abs(Number(n.toFixed(decimals))) === 0 ? 0 : Number(n.toFixed(decimals));
  if (rounded > 0) return `+${rounded.toFixed(decimals)}`;
  return rounded.toFixed(decimals);
}

function getExecutiveTitle(entity, registryMap = {}) {
  const key = normalizeJurisdictionKey(entity);
  const regEntry = registryMap[entity] || registryMap[key] || null;
  if (regEntry && typeof regEntry === "object") {
    const fromReg = regEntry.executive || regEntry.governor || regEntry.title || "";
    if (String(fromReg).trim()) return String(fromReg).trim();
  }
  return EXECUTIVE_BY_KEY[key] || `${String(entity || "Jurisdiction").trim()} Executive`;
}

function getGovernorsImageMap(rootDir) {
  const candidates = [
    path.join(rootDir, "governors-registry.json"),
    path.join(rootDir, "config/governors-registry.json"),
    path.join(rootDir, "registry/governors-registry.json"),
    path.join(rootDir, "governors_images.json"),
    path.join(rootDir, "config/governors_images.json"),
    path.join(rootDir, "data/governors_images.json"),
    path.join(rootDir, "state/governancescore/governors_images.json")
  ];

  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    const raw = readJson(p, null);
    if (!raw) continue;

    if (Array.isArray(raw)) {
      const normalized = {};
      for (const item of raw) {
        const key = item?.state || item?.jurisdiction || item?.entity || item?.name;
        if (key) {
          normalized[key] = item;
          normalized[normalizeJurisdictionKey(key)] = item;
        }
      }
      return normalized;
    }

    if (typeof raw === "object") {
      const sourceObj =
        raw.governors && typeof raw.governors === "object" && !Array.isArray(raw.governors)
          ? raw.governors
          : raw.jurisdictions && typeof raw.jurisdictions === "object" && !Array.isArray(raw.jurisdictions)
          ? raw.jurisdictions
          : raw;

      const normalized = { ...sourceObj };
      for (const [k, v] of Object.entries(sourceObj)) {
        const normKey = normalizeJurisdictionKey(k);
        if (normKey && !normalized[normKey]) normalized[normKey] = v;
      }
      return normalized;
    }
  }
  return {};
}

function buildFeaturedImage(entity, govImagesMap, targetUrl) {
  const cleanEntity = String(entity || "Jurisdiction").trim();
  const exec = getExecutiveTitle(cleanEntity, govImagesMap);
  const normKey = normalizeJurisdictionKey(cleanEntity);
  const entry = govImagesMap[cleanEntity] || govImagesMap[normKey] || govImagesMap[slugify(cleanEntity)] || null;

  if (entry && typeof entry === "string") {
    return {
      src: entry,
      alt: `${cleanEntity} ${exec}`,
      aria_label: `${cleanEntity} ${exec} Governance Policy Intelligence`,
      target_url: targetUrl
    };
  }
  if (entry && typeof entry === "object") {
    const resolvedSrc =
      entry.src ||
      entry.image_url ||
      entry.imageUrl ||
      entry.photo_url ||
      entry.photoUrl ||
      entry.url ||
      entry.image ||
      entry.featured_image?.src ||
      "";
    return {
      src: resolvedSrc,
      alt: entry.alt || `${cleanEntity} ${exec}`,
      aria_label: entry.aria_label || `${cleanEntity} ${exec} Governance Policy Intelligence`,
      target_url: entry.target_url || targetUrl
    };
  }
  return {
    src: "",
    alt: `${cleanEntity} ${exec}`,
    aria_label: `${cleanEntity} ${exec} Governance Policy Intelligence`,
    target_url: targetUrl
  };
}

function getIsoWeekInfo(dateStr) {
  const clean = normalizeUtcDate(dateStr, "2026-01-01");
  const date = new Date(`${clean}T00:00:00Z`);
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  return {
    isoYear: date.getUTCFullYear(),
    isoWeek: weekNo,
    isoWeekStr: `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`
  };
}

function resolveScheduleFields(runDateUtc, nowIso = new Date().toISOString(), isSubdomain = false) {
  const todayUtc = nowIso.slice(0, 10);
  const targetDate = normalizeUtcDate(runDateUtc, todayUtc);
  const isDue = targetDate <= todayUtc;
  const afterTime = isSubdomain ? GOV_SCHEDULE.subdomainPublishAfterTimeUtc : GOV_SCHEDULE.publishAfterTimeUtc;
  const winUtc = isSubdomain ? GOV_SCHEDULE.subdomainWindowUtc : GOV_SCHEDULE.windowUtc;
  const winWat = isSubdomain ? GOV_SCHEDULE.subdomainWindowWat : GOV_SCHEDULE.windowWat;

  return {
    run_date_utc: targetDate,
    status: isDue ? "queued" : "scheduled_future",
    queued_at_utc: isDue ? nowIso : null,
    publish_after_utc: `${targetDate}T${afterTime}`,
    publish_window_utc: winUtc,
    publish_window_wat: winWat,
    prepared_at_utc: nowIso
  };
}

function promoteDueScheduledItems(items, nowIso = new Date().toISOString(), isSubdomain = false) {
  const todayUtc = nowIso.slice(0, 10);
  const afterTime = isSubdomain ? GOV_SCHEDULE.subdomainPublishAfterTimeUtc : GOV_SCHEDULE.publishAfterTimeUtc;
  const winUtc = isSubdomain ? GOV_SCHEDULE.subdomainWindowUtc : GOV_SCHEDULE.windowUtc;
  const winWat = isSubdomain ? GOV_SCHEDULE.subdomainWindowWat : GOV_SCHEDULE.windowWat;

  return (Array.isArray(items) ? items : []).map((item) => {
    if (!item || item.published === true) return item;
    const itemRunDate = normalizeUtcDate(item.run_date_utc, todayUtc);
    const isDue = itemRunDate <= todayUtc;
    if (isDue && (item.status === "scheduled_future" || !item.queued_at_utc)) {
      return {
        ...item,
        status: "queued",
        queued_at_utc: nowIso,
        publish_after_utc: item.publish_after_utc || `${itemRunDate}T${afterTime}`,
        publish_window_utc: item.publish_window_utc || winUtc,
        publish_window_wat: item.publish_window_wat || winWat
      };
    }
    return item;
  });
}

function computeZoneAveragesFromRows(rows, primaryField, secondaryField) {
  const grouped = {};
  for (const r of rows) {
    const z = r.zone || "N/A";
    if (!grouped[z]) grouped[z] = { zone: z, pSum: 0, sSum: 0, count: 0 };
    grouped[z].pSum += Number(r[primaryField]) || 0;
    grouped[z].sSum += Number(r[secondaryField]) || 0;
    grouped[z].count += 1;
  }
  return Object.values(grouped)
    .map((g) => ({
      zone: g.zone,
      primaryMean: Number((g.pSum / Math.max(1, g.count)).toFixed(1)),
      secondaryMean: Number((g.sSum / Math.max(1, g.count)).toFixed(1)),
      entityCount: g.count
    }))
    .sort((a, b) => b.primaryMean - a.primaryMean);
}

function computeZoneTelemetry(rows) {
  const grouped = {};
  for (const r of rows) {
    const z = r.zone || "N/A";
    if (!grouped[z]) {
      grouped[z] = { zone: z, pSum: 0, sSum: 0, dSum: 0, count: 0, topState: r };
    }
    grouped[z].pSum += Number(r.PSI) || 0;
    grouped[z].sSum += Number(r.SIS) || 0;
    grouped[z].dSum += Number(r.PSI_delta) || 0;
    grouped[z].count += 1;
    if (Number(r.PSI || 0) > Number(grouped[z].topState?.PSI || -Infinity)) {
      grouped[z].topState = r;
    }
  }
  return Object.values(grouped)
    .map((g) => ({
      zone: g.zone,
      primaryMean: Number((g.pSum / Math.max(1, g.count)).toFixed(2)),
      secondaryMean: Number((g.sSum / Math.max(1, g.count)).toFixed(2)),
      deltaMean: Number((g.dSum / Math.max(1, g.count)).toFixed(2)),
      entityCount: g.count,
      topState: g.topState
    }))
    .sort((a, b) => b.primaryMean - a.primaryMean || b.deltaMean - a.deltaMean);
}

function getWeekendRollupBlock(metrics, selection, runDateStr) {
  const dow = getUtcDow(runDateStr);
  const role = String(selection?.role || "").toLowerCase();
  const cadenceMode = String(selection?.cadence_mode || metrics?.cadence_mode || "").toLowerCase();
  const summaryType = String(selection?.weekend_summary_context?.summary_type || "").toLowerCase();
  const angleId = String(selection?.selected_angle_id || "").padStart(2, "0");
  const angleNum = Number(angleId || 0);

  const isSaturday =
    role === "saturday_weekly_summary" ||
    cadenceMode === "weekend_weekly_summary" ||
    summaryType === "weekly_ending_friday" ||
    (angleNum >= 26 && angleNum <= 28) ||
    dow === 6;

  const isSunday =
    !isSaturday &&
    (role === "sunday_monthly_average" ||
      role === "sunday_monthly_cumulative" ||
      role === "sunday_synthesis" ||
      cadenceMode === "weekend_monthly_average" ||
      cadenceMode === "weekend_monthly_cumulative" ||
      summaryType === "monthly_average_shift_mtd" ||
      summaryType === "monthly_cumulative_mtd" ||
      (angleNum >= 29 && angleNum <= 31) ||
      dow === 0);

  if (!isSaturday && !isSunday) return null;

  const rollups = metrics?.weekend_rollups || {};
  const ctx = selection?.weekend_summary_context || {};
  const fallbackJurisdictions = Array.isArray(metrics?.jurisdictions) ? metrics.jurisdictions : [];

  if (isSaturday) {
    const rawWeekly = Array.isArray(rollups.weekly_rankings) ? rollups.weekly_rankings : [];
    const rows = (rawWeekly.length > 0 ? rawWeekly : fallbackJurisdictions)
      .map((r) => ({
        entity: r.entity,
        zone: r.zone || "N/A",
        daysTracked: Number(r.days_tracked ?? rollups.days_tracked_in_week ?? ctx.days_tracked_in_week ?? 5),
        weeklyMean: Number(r.weekly_mean ?? r.PSI ?? 3.0),
        weeklyNetDelta: Number(r.weekly_net_delta ?? r.PSI_delta ?? 0),
        fridayScore: Number(r.friday_score ?? r.PSI ?? 3.0),
        secondaryMean: Number(r.secondary_mean ?? r.SIS ?? 2.2),
        headline: String(r.headline || r.dailyBrief || "").trim()
      }))
      .sort((a, b) => b.weeklyMean - a.weeklyMean || b.weeklyNetDelta - a.weeklyNetDelta);

    const rawZones = Array.isArray(rollups.weekly_zone_rankings) ? rollups.weekly_zone_rankings : [];
    const computedZones = computeZoneAveragesFromRows(rows, "weeklyMean", "secondaryMean");
    const sisByZone = Object.fromEntries(computedZones.map((z) => [z.zone, z.secondaryMean]));

    const zoneRows =
      rawZones.length > 0
        ? rawZones
            .map((z) => ({
              zone: z.zone,
              primaryMean: Number(z.mean_score ?? 0),
              secondaryMean: sisByZone[z.zone] ?? 2.2,
              entityCount: Number(z.entity_count ?? 0)
            }))
            .sort((a, b) => b.primaryMean - a.primaryMean)
        : computedZones;

    const topMoverObj = rollups.weekly_top_mover;
    const topClimber =
      topMoverObj && topMoverObj.entity
        ? {
            entity: topMoverObj.entity,
            zone: topMoverObj.zone || "N/A",
            weeklyMean: Number(topMoverObj.weekly_mean ?? 0),
            weeklyNetDelta: Number(topMoverObj.weekly_net_delta ?? 0),
            fridayScore: Number(topMoverObj.friday_score ?? 0),
            headline: String(topMoverObj.headline || topMoverObj.dailyBrief || "").trim()
          }
        : [...rows].sort((a, b) => b.weeklyNetDelta - a.weeklyNetDelta)[0] || rows[0];

    const endDate =
      rollups.week_end_date ||
      rollups.week_ending_friday ||
      ctx.week_ending_friday ||
      metrics?.effective_data_date ||
      runDateStr;
    const startDate =
      rollups.week_start_date ||
      ctx.week_start_date ||
      deriveMondayOfWeek(endDate);
    const daysTracked = Number(rollups.days_tracked_in_week ?? ctx.days_tracked_in_week ?? 5);
    const isoWeek = rollups.iso_week || ctx.iso_week || metrics?.iso_week || getIsoWeekInfo(endDate).isoWeekStr;

    return {
      mode: "saturday_weekly",
      cadenceMode: "weekend_weekly_summary",
      isoWeek,
      startDate,
      endDate,
      daysTracked,
      rows,
      top3: rows.slice(0, 3),
      bottom3: [...rows].sort((a, b) => a.weeklyMean - b.weeklyMean || a.weeklyNetDelta - b.weeklyNetDelta).slice(0, 3),
      topClimber,
      sisSorted: [...rows].sort((a, b) => b.secondaryMean - a.secondaryMean),
      zoneRows,
      topZone: zoneRows[0] || { zone: "SW", primaryMean: 0, secondaryMean: 2.2, entityCount: 0 },
      bottomZone: zoneRows[zoneRows.length - 1] || { zone: "NE", primaryMean: 0, secondaryMean: 2.2, entityCount: 0 }
    };
  }

  // Sunday: Averages, Shifts & Deltas ONLY (no cumulative sums)
  const rawMonthly = Array.isArray(rollups.monthly_rankings) ? rollups.monthly_rankings : [];
  const rows = (rawMonthly.length > 0 ? rawMonthly : fallbackJurisdictions)
    .map((r) => ({
      entity: r.entity,
      zone: r.zone || "N/A",
      daysTracked: Number(r.days_tracked ?? rollups.days_tracked_in_month ?? ctx.days_tracked_in_month ?? 9),
      mtdMean: Number(r.mtd_mean ?? r.PSI ?? 3.0),
      mtdNetDelta: Number(r.mtd_net_delta ?? r.PSI_delta ?? 0),
      fridayScore: Number(r.friday_score ?? r.PSI ?? 3.0),
      mtdSecondaryMean: Number(r.mtd_secondary_mean ?? r.SIS ?? 2.2),
      headline: String(r.headline || r.dailyBrief || "").trim()
    }))
    .sort((a, b) => b.mtdMean - a.mtdMean || b.mtdNetDelta - a.mtdNetDelta);

  const rawMonthlyZones = Array.isArray(rollups.monthly_zone_rankings) ? rollups.monthly_zone_rankings : [];
  const computedMonthlyZones = computeZoneAveragesFromRows(rows, "mtdMean", "mtdSecondaryMean");
  const mtdSisByZone = Object.fromEntries(computedMonthlyZones.map((z) => [z.zone, z.secondaryMean]));

  const zoneRows =
    rawMonthlyZones.length > 0
      ? rawMonthlyZones
          .map((z) => ({
            zone: z.zone,
            primaryMean: Number(z.mean_score ?? 0),
            secondaryMean: mtdSisByZone[z.zone] ?? 2.2,
            entityCount: Number(z.entity_count ?? 0)
          }))
          .sort((a, b) => b.primaryMean - a.primaryMean)
      : computedMonthlyZones;

  const topMonthlyMoverObj = rollups.monthly_top_mover;
  const topClimber =
    topMonthlyMoverObj && topMonthlyMoverObj.entity
      ? {
          entity: topMonthlyMoverObj.entity,
          zone: topMonthlyMoverObj.zone || "N/A",
          mtdMean: Number(topMonthlyMoverObj.mtd_mean ?? 0),
          mtdNetDelta: Number(topMonthlyMoverObj.mtd_net_delta ?? 0),
          fridayScore: Number(topMonthlyMoverObj.friday_score ?? 0),
          headline: String(topMonthlyMoverObj.headline || topMonthlyMoverObj.dailyBrief || "").trim()
        }
      : [...rows].sort((a, b) => b.mtdNetDelta - a.mtdNetDelta)[0] || rows[0];

  const monthKey = rollups.month_key || ctx.month_key || metrics?.month_key || String(runDateStr).slice(0, 7);
  const daysTracked = Number(rollups.days_tracked_in_month ?? ctx.days_tracked_in_month ?? 9);
  const endDate =
    rollups.week_end_date ||
    rollups.week_ending_friday ||
    ctx.week_ending_friday ||
    metrics?.effective_data_date ||
    runDateStr;

  return {
    mode: "sunday_monthly",
    cadenceMode: "weekend_monthly_average",
    monthKey,
    endDate,
    daysTracked,
    rows,
    top3: rows.slice(0, 3),
    bottom3: [...rows].sort((a, b) => a.mtdMean - b.mtdMean || a.mtdNetDelta - b.mtdNetDelta).slice(0, 3),
    topClimber,
    sisSorted: [...rows].sort((a, b) => b.mtdSecondaryMean - a.mtdSecondaryMean),
    zoneRows,
    topZone: zoneRows[0] || { zone: "SW", primaryMean: 0, secondaryMean: 2.2, entityCount: 0 },
    bottomZone: zoneRows[zoneRows.length - 1] || { zone: "NE", primaryMean: 0, secondaryMean: 2.2, entityCount: 0 }
  };
}

function buildGovernanceWeekendTableHtml(rollup) {
  const isWeekly = rollup.mode === "saturday_weekly";
  const headerTitle = isWeekly
    ? `WEEKLY GOVERNANCE CHART-TOPPERS LEDGER (${escapeXml(rollup.isoWeek)} | ${escapeXml(rollup.startDate)} to ${escapeXml(rollup.endDate)} | ${escapeXml(rollup.daysTracked)} Sessions)`
    : `MONTH-TO-DATE AVERAGE & SHIFT GOVERNANCE LEDGER (${escapeXml(rollup.monthKey)} | Through ${escapeXml(rollup.endDate)} | ${escapeXml(rollup.daysTracked)} Sessions)`;

  const headers = isWeekly
    ? ["Rank", "Jurisdiction", "Zone", "Weekly Avg PSI", "Weekly Net Δ", "Fri Close", "Avg SIS", "Key Weekly Policy Action"]
    : ["Rank", "Jurisdiction", "Zone", "MTD Avg PSI", "MTD Net Δ", "Fri Close", "Avg SIS", "Key MTD Policy Action"];

  const rowsHtml = rollup.rows
    .map((r, idx) => {
      const rank = idx + 1;
      const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
      const netVal = isWeekly ? r.weeklyNetDelta : r.mtdNetDelta;
      const deltaColor = netVal > 0 ? "#15803d" : netVal < 0 ? "#b91c1c" : "#475569";
      const headlineText = escapeXml(
        r.headline || r.dailyBrief || "Sustained routine administrative governance across state ministries and public agencies."
      );
      const stickyCellStyle = `padding:7px 10px;font-weight:700;color:#0f172a;white-space:nowrap;position:sticky;left:0;z-index:2;background:${bg};box-shadow:2px 0 4px rgba(15,23,42,0.06);`;
      const numCellStyle = "padding:7px 10px;white-space:nowrap;";
      const actionCellStyle = "padding:7px 10px;font-size:12px;line-height:1.35;min-width:220px;color:#334155;";

      if (isWeekly) {
        return `<tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
  <td style="${numCellStyle}font-weight:700;color:#0f172a;">#${rank}</td>
  <td style="${stickyCellStyle}">${escapeXml(r.entity)}</td>
  <td style="${numCellStyle}color:#475569;">${escapeXml(r.zone)}</td>
  <td style="${numCellStyle}font-weight:700;color:#0f172a;">${formatNum(r.weeklyMean)}</td>
  <td style="${numCellStyle}font-weight:600;color:${deltaColor};">${formatDelta(r.weeklyNetDelta)}</td>
  <td style="${numCellStyle}color:#334155;">${formatNum(r.fridayScore, 1)}</td>
  <td style="${numCellStyle}color:#334155;">${formatNum(r.secondaryMean)}</td>
  <td style="${actionCellStyle}">${headlineText}</td>
</tr>`;
      }

      return `<tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
  <td style="${numCellStyle}font-weight:700;color:#0f172a;">#${rank}</td>
  <td style="${stickyCellStyle}">${escapeXml(r.entity)}</td>
  <td style="${numCellStyle}color:#475569;">${escapeXml(r.zone)}</td>
  <td style="${numCellStyle}font-weight:700;color:#0f172a;">${formatNum(r.mtdMean)}</td>
  <td style="${numCellStyle}font-weight:600;color:${deltaColor};">${formatDelta(r.mtdNetDelta)}</td>
  <td style="${numCellStyle}color:#334155;">${formatNum(r.fridayScore, 1)}</td>
  <td style="${numCellStyle}color:#334155;">${formatNum(r.mtdSecondaryMean)}</td>
  <td style="${actionCellStyle}">${headlineText}</td>
</tr>`;
    })
    .join("\n");

  const thHtml = headers
    .map((h, i) => {
      if (i === 1) {
        return `<th style="padding:9px 10px;font-weight:700;white-space:nowrap;position:sticky;left:0;z-index:3;background:#f1f5f9;box-shadow:2px 0 4px rgba(15,23,42,0.06);">${escapeXml(h)}</th>`;
      }
      const minW = i === headers.length - 1 ? "min-width:220px;" : "";
      return `<th style="padding:9px 10px;font-weight:700;white-space:nowrap;${minW}">${escapeXml(h)}</th>`;
    })
    .join("");

  return `<div style="margin:20px 0 24px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#ffffff;">
  <div style="padding:11px 14px;background:#0f172a;color:#ffffff;font-size:13px;font-weight:700;letter-spacing:0.4px;line-height:1.35;">
    ${headerTitle}
  </div>
  <div style="width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.35;text-align:left;">
      <thead>
        <tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;color:#0f172a;">
          ${thHtml}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  </div>
</div>`;
}

function buildGovernanceWeekdayTableHtml(sortedPsi, effectiveDataDate) {
  const tableRows = sortedPsi
    .map((r, idx) => {
      const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
      const deltaVal = Number(r.PSI_delta || 0);
      const deltaColor = deltaVal > 0 ? "#15803d" : deltaVal < 0 ? "#b91c1c" : "#475569";
      const actionText = escapeXml(
        r.headline || r.dailyBrief || "Sustained routine administrative governance across state ministries and public agencies."
      );
      return `<tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
  <td style="padding:7px 10px;font-weight:700;color:#0f172a;white-space:nowrap;">#${idx + 1}</td>
  <td style="padding:7px 10px;font-weight:700;color:#0f172a;white-space:nowrap;position:sticky;left:0;z-index:2;background:${bg};box-shadow:2px 0 4px rgba(15,23,42,0.06);">${escapeXml(r.entity)}</td>
  <td style="padding:7px 10px;color:#475569;white-space:nowrap;">${escapeXml(r.zone || "N/A")}</td>
  <td style="padding:7px 10px;font-weight:700;color:#0f172a;white-space:nowrap;">${formatNum(r.PSI, 1)}</td>
  <td style="padding:7px 10px;font-weight:600;color:${deltaColor};white-space:nowrap;">${formatDelta(r.PSI_delta)}</td>
  <td style="padding:7px 10px;color:#334155;white-space:nowrap;">${formatNum(r.SIS, 1)}</td>
  <td style="padding:7px 10px;font-size:12px;line-height:1.35;min-width:240px;color:#334155;">${actionText}</td>
</tr>`;
    })
    .join("\n");

  return `<div style="margin:20px 0 24px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#ffffff;">
  <div style="padding:11px 14px;background:#0f172a;color:#ffffff;font-size:13px;font-weight:700;letter-spacing:0.4px;line-height:1.35;">DAILY GOVERNANCE SCORE LEDGER (${escapeXml(effectiveDataDate)})</div>
  <div style="width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.35;text-align:left;">
      <thead><tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;color:#0f172a;">
        <th style="padding:9px 10px;white-space:nowrap;">Rank</th>
        <th style="padding:9px 10px;white-space:nowrap;position:sticky;left:0;z-index:3;background:#f1f5f9;box-shadow:2px 0 4px rgba(15,23,42,0.06);">Jurisdiction</th>
        <th style="padding:9px 10px;white-space:nowrap;">Zone</th>
        <th style="padding:9px 10px;white-space:nowrap;">PSI</th>
        <th style="padding:9px 10px;white-space:nowrap;">Δ</th>
        <th style="padding:9px 10px;white-space:nowrap;">SIS</th>
        <th style="padding:9px 10px;white-space:nowrap;min-width:240px;">Key Action</th>
      </tr></thead>
      <tbody>${tableRows}</tbody>
    </table>
  </div>
</div>`;
}

function buildWeekdayEditorialAngle({
  angleId,
  selection,
  effectiveDataDate,
  top1,
  top2,
  top3,
  mover,
  low1,
  low2,
  sisTop,
  sisLow,
  zoneTelemetry,
  govImagesMap
}) {
  const angleNum = Number(angleId || 0);
  const family = String(selection?.family || selection?.angle_family || "").toLowerCase();
  const angleName = String(selection?.angle_name || selection?.selected_angle_name || "").toLowerCase();

  const execTop1 = getExecutiveTitle(top1.entity, govImagesMap);
  const execTop2 = getExecutiveTitle(top2.entity, govImagesMap);
  const execTop3 = getExecutiveTitle(top3.entity, govImagesMap);
  const execMover = getExecutiveTitle(mover.entity, govImagesMap);
  const moverIsTop1 = sameEntity(mover.entity, top1.entity);

  const zonesByPsi = [...zoneTelemetry].sort((a, b) => b.primaryMean - a.primaryMean);
  const zonesByDelta = [...zoneTelemetry].sort((a, b) => b.deltaMean - a.deltaMean);
  const zonesBySis = [...zoneTelemetry].sort((a, b) => b.secondaryMean - a.secondaryMean);

  const topZone = zonesByPsi[0] || { zone: "SW", primaryMean: 0, secondaryMean: 2.2, deltaMean: 0, entityCount: 0, topState: top1 };
  const secondZone = zonesByPsi[1] || topZone;
  const lowZone = zonesByPsi[zonesByPsi.length - 1] || topZone;
  const moverZone = zonesByDelta[0] || topZone;
  const sisTopZone = zonesBySis[0] || topZone;
  const sisLowZone = zonesBySis[zonesBySis.length - 1] || topZone;

  const risingZoneCount = zoneTelemetry.filter((z) => z.deltaMean > 0).length;
  const zoneSpread = formatNum(topZone.primaryMean - lowZone.primaryMean, 2);
  const zoneTopTwoGap = formatNum(topZone.primaryMean - secondZone.primaryMean, 2);
  const mainSpotlight = topZone.topState || top1;
  const moverSpotlight = moverZone.topState || top1;

  const isMoverAngle =
    [3, 4, 8, 13, 18, 23].includes(angleNum) ||
    family.includes("mover") ||
    family.includes("momentum") ||
    family.includes("breakout") ||
    angleName.includes("mover") ||
    angleName.includes("surge") ||
    angleName.includes("shift");

  if (isMoverAngle) {
    return {
      mainSpotlight: moverSpotlight,
      subSpotlight: moverIsTop1 ? top1 : mover,

      // MAIN DOMAIN: Collective / Zonal Movement
      mainTitle: `${moverZone.zone} Zone Posts ${formatDelta(moverZone.deltaMean, 2)} Avg PSI Shift as ${topZone.zone} Leads 6-Zone Governance Matrix (${formatNum(topZone.primaryMean, 2)})`,
      mainSummary: `${risingZoneCount} of 6 geopolitical zones record net positive PSI movement on ${effectiveDataDate}; ${moverZone.zone} posts the widest collective gain (${formatDelta(moverZone.deltaMean, 2)} avg PSI) while ${topZone.zone} retains the regional lead (${formatNum(topZone.primaryMean, 2)} avg PSI).`,
      mainLead: `Collective regional momentum on ${effectiveDataDate} centered on the ${moverZone.zone} geopolitical zone, which averaged a ${formatDelta(moverZone.deltaMean, 2)} net PSI shift across its ${moverZone.entityCount} jurisdictions in the <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> index, even as ${topZone.zone} (${formatNum(topZone.primaryMean, 2)} avg PSI) held the top zonal ranking ahead of ${secondZone.zone} (${formatNum(secondZone.primaryMean, 2)} avg PSI).`,

      // SUBDOMAIN: Individual State Mover
      subTitle: moverIsTop1
        ? `${top1.entity} (${formatDelta(top1.PSI_delta)} PSI) Leads Daily Movers & #1 Rank (${effectiveDataDate})`
        : `${mover.entity} (${formatDelta(mover.PSI_delta)} PSI) Daily Mover & Momentum Audit (${effectiveDataDate})`,
      subSummary: moverIsTop1
        ? `Daily delta telemetry for ${effectiveDataDate} flags ${top1.entity} (${formatDelta(top1.PSI_delta)} to ${formatNum(top1.PSI, 1)} PSI) as the session's widest gainer ahead of ${top2.entity} (${formatNum(top2.PSI, 1)}) and ${top3.entity} (${formatNum(top3.PSI, 1)}).`
        : `Daily delta telemetry for ${effectiveDataDate} flags ${mover.entity} (${formatDelta(mover.PSI_delta)} to ${formatNum(mover.PSI, 1)} PSI) as the session's widest gainer behind leader ${top1.entity} (${formatNum(top1.PSI, 1)}) and ${top2.entity} (${formatNum(top2.PSI, 1)}).`,
      subLead: moverIsTop1
        ? `Tracking net daily shifts across all 37 jurisdictions on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> for ${effectiveDataDate}, ${top1.entity} (${execTop1}) recorded the session's largest movement at ${formatDelta(top1.PSI_delta)} PSI to secure rank #1 at ${formatNum(top1.PSI, 1)} PSI, ahead of ${top2.entity} (${formatNum(top2.PSI, 1)} PSI) and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI).`
        : `Tracking net daily shifts across all 37 jurisdictions on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> for ${effectiveDataDate}, ${mover.entity} (${execMover}) recorded the session's largest movement at ${formatDelta(mover.PSI_delta)} PSI (reaching ${formatNum(mover.PSI, 1)} PSI), while ${top1.entity} (${formatNum(top1.PSI, 1)} PSI) and ${top2.entity} (${formatNum(top2.PSI, 1)} PSI) anchored the top two spots.`
    };
  }

  const isTrackerSpreadAngle =
    [5, 10, 15, 20, 25].includes(angleNum) ||
    family.includes("instability") ||
    family.includes("spread") ||
    family.includes("stability") ||
    family.includes("tracker") ||
    angleName.includes("sis") ||
    angleName.includes("spread") ||
    angleName.includes("tracker");

  if (isTrackerSpreadAngle) {
    return {
      mainSpotlight,
      subSpotlight: top1,

      // MAIN DOMAIN: Inter-Zone PSI/SIS Spread
      mainTitle: `Regional Governance Spread (${effectiveDataDate}): ${topZone.zone} (${formatNum(topZone.primaryMean, 2)}) vs. ${secondZone.zone} (${formatNum(secondZone.primaryMean, 2)}) Avg PSI`,
      mainSummary: `A ${zoneTopTwoGap}-point gap separates leading zone ${topZone.zone} from runner-up ${secondZone.zone} on ${effectiveDataDate}, while zonal State Instability Score means span ${formatNum(sisLowZone.secondaryMean, 2)} (${sisLowZone.zone}) to ${formatNum(sisTopZone.secondaryMean, 2)} (${sisTopZone.zone}).`,
      mainLead: `A ${zoneTopTwoGap}-point average Policy Strength Index margin separated ${topZone.zone} (${formatNum(topZone.primaryMean, 2)} avg PSI) from ${secondZone.zone} (${formatNum(secondZone.primaryMean, 2)} avg PSI) in the ${effectiveDataDate} <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> regional audit, framing a ${zoneSpread}-point band across all six geopolitical zones.`,

      // SUBDOMAIN: Individual State Tracker Spread
      subTitle: `${top1.entity} (${formatNum(top1.SIS, 1)} SIS) vs. ${top2.entity} (${formatNum(top2.SIS, 1)} SIS) Policy Tracker Spread (${effectiveDataDate})`,
      subSummary: `Cross-referencing PSI execution against SIS stability on ${effectiveDataDate}: ${top1.entity} (${formatNum(top1.PSI, 1)} PSI, ${formatNum(top1.SIS, 1)} SIS) and ${top2.entity} (${formatNum(top2.PSI, 1)} PSI, ${formatNum(top2.SIS, 1)} SIS) pace the 37-jurisdiction matrix.`,
      subLead: `Cross-referenced against the <a href="${TRACKER_URL}">Daily Policy Tracker</a> for ${effectiveDataDate}, ${top1.entity} (${formatNum(top1.PSI, 1)} PSI, ${formatNum(top1.SIS, 1)} SIS) and ${top2.entity} (${formatNum(top2.PSI, 1)} PSI, ${formatNum(top2.SIS, 1)} SIS) set the upper stability benchmark, while federation-wide SIS readings spanned ${formatNum(sisLow.SIS, 1)} (${sisLow.entity}) to ${formatNum(sisTop.SIS, 1)} (${sisTop.entity}).`
    };
  }

  const isFloorAuditAngle =
    [9, 14, 19, 24].includes(angleNum) ||
    family.includes("bottom") ||
    family.includes("laggard") ||
    family.includes("floor") ||
    family.includes("gap") ||
    angleName.includes("bottom") ||
    angleName.includes("gap") ||
    angleName.includes("lower");

  if (isFloorAuditAngle) {
    return {
      mainSpotlight,
      subSpotlight: top1,

      // MAIN DOMAIN: Inter-Zone Execution Gap
      mainTitle: `6-Zone Execution Gap (${effectiveDataDate}): ${topZone.zone} (${formatNum(topZone.primaryMean, 2)}) Outpaces ${lowZone.zone} (${formatNum(lowZone.primaryMean, 2)}) by ${zoneSpread} Avg PSI`,
      mainSummary: `A ${zoneSpread}-point average PSI gap separates top geopolitical zone ${topZone.zone} (${formatNum(topZone.primaryMean, 2)}) from lower-tier ${lowZone.zone} (${formatNum(lowZone.primaryMean, 2)}) across Nigeria's 37 jurisdictions on ${effectiveDataDate}.`,
      mainLead: `Collective scoring on ${effectiveDataDate} shows a ${zoneSpread}-point execution divide between Nigeria's top geopolitical zone, ${topZone.zone} (${formatNum(topZone.primaryMean, 2)} avg PSI), and baseline zone ${lowZone.zone} (${formatNum(lowZone.primaryMean, 2)} avg PSI) in the <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> matrix.`,

      // SUBDOMAIN: Individual State Lower-Bound Cohort
      subTitle: `37-Jurisdiction Delivery & Baseline Spread (${effectiveDataDate}): ${top1.entity} (${formatNum(top1.PSI, 1)}) vs. Lower-Bound Cohort`,
      subSummary: `Full-table dispersion audit for ${effectiveDataDate}: top-ranked ${top1.entity} (${formatNum(top1.PSI, 1)} PSI) leads ${top2.entity} (${formatNum(top2.PSI, 1)}), while ${low1.entity} (${formatNum(low1.PSI, 1)}) anchors the lower bound.`,
      subLead: `Full-spectrum telemetry on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> for ${effectiveDataDate} contrasts frontrunners ${top1.entity} (${formatNum(top1.PSI, 1)} PSI), ${top2.entity} (${formatNum(top2.PSI, 1)} PSI), and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI) against lower-tier baselines ${low1.entity} (${formatNum(low1.PSI, 1)} PSI) and ${low2.entity} (${formatNum(low2.PSI, 1)} PSI).`
    };
  }

  // Default / Podium / Zonal Angle
  const isPodiumVariant = [2, 12, 17, 22].includes(angleNum);
  return {
    mainSpotlight,
    subSpotlight: top1,

    // MAIN DOMAIN: Collective 6-Zone Assessment
    mainTitle: isPodiumVariant
      ? `${topZone.zone}, ${secondZone.zone} Lead 6-Zone Governance Standings (${effectiveDataDate}) as ${risingZoneCount}/6 Zones Advance`
      : `6-Zone Governance Assessment (${effectiveDataDate}): ${topZone.zone} Leads at ${formatNum(topZone.primaryMean, 2)} Avg PSI`,
    mainSummary: `${topZone.zone} (${formatNum(topZone.primaryMean, 2)} avg PSI) tops all six geopolitical zones on ${effectiveDataDate} ahead of ${secondZone.zone} (${formatNum(secondZone.primaryMean, 2)}), with ${risingZoneCount} of 6 zones posting positive net daily shifts.`,
    mainLead: `Regional aggregation on ${effectiveDataDate} places ${topZone.zone} at the top of Nigeria's six geopolitical zones with a ${formatNum(topZone.primaryMean, 2)} average PSI (${formatDelta(topZone.deltaMean, 2)} zonal shift) in the <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> index, followed by ${secondZone.zone} (${formatNum(secondZone.primaryMean, 2)} avg PSI) across all 37 tracked jurisdictions.`,

    // SUBDOMAIN: Individual State Standings
    subTitle: isPodiumVariant
      ? `37-State Governance Podium (${effectiveDataDate}): ${top1.entity} (${formatNum(top1.PSI, 1)}), ${top2.entity} (${formatNum(top2.PSI, 1)}) & ${top3.entity} (${formatNum(top3.PSI, 1)})`
      : `37-Jurisdiction Daily PSI & SIS Telemetry (${effectiveDataDate}): ${top1.entity} (${formatNum(top1.PSI, 1)}) Tops Governance Ledger`,
    subSummary: `Daily 37-state index readout for ${effectiveDataDate}: ${top1.entity} (${formatNum(top1.PSI, 1)} PSI), ${top2.entity} (${formatNum(top2.PSI, 1)} PSI), and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI) lead session standings.`,
    subLead: `Daily session telemetry on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> for ${effectiveDataDate} logs ${top1.entity} (${execTop1}, ${formatNum(top1.PSI, 1)} PSI, ${formatDelta(top1.PSI_delta)}) at rank #1 across 37 tracked jurisdictions, followed by ${top2.entity} (${execTop2}, ${formatNum(top2.PSI, 1)} PSI) and ${top3.entity} (${execTop3}, ${formatNum(top3.PSI, 1)} PSI).`
  };
}

function buildGovernanceDraft({ metrics, selection, runDateStr, effectiveDataDate, govImagesMap }) {
  const weekend = getWeekendRollupBlock(metrics, selection, runDateStr);
  const angleId = String(selection?.selected_angle_id || "").padStart(2, "0");

  if (weekend) {
    const isWeekly = weekend.mode === "saturday_weekly";
    const [first, second, third] = weekend.top3;
    const [low1, low2, low3] = weekend.bottom3;
    const climber = weekend.topClimber;
    const sisTop = weekend.sisSorted[0] || first;
    const sisLow = weekend.sisSorted[weekend.sisSorted.length - 1] || first;
    const zSummary = weekend.zoneRows
      .map((z) => `${z.zone} (${formatNum(z.primaryMean)} avg PSI)`)
      .join(", ");

    const spotlightEntity =
      angleId === "30" && climber?.entity
        ? climber.entity
        : first && first.entity
        ? first.entity
        : climber.entity;
    const featuredImage = buildFeaturedImage(spotlightEntity, govImagesMap, MAIN_DOMAIN_URL);

    if (isWeekly) {
      const climberIsFirst = sameEntity(climber?.entity, first?.entity);
      const mainTitle = `${first.entity} Clinches ${weekend.isoWeek} Governance Crown (${formatNum(first.weeklyMean)} Avg PSI) on Weekly Chart-Toppers Table`;
      const mainSummary = climberIsFirst
        ? `${getExecutiveTitle(first.entity, govImagesMap)} anchors ${first.entity}'s five-session average lead (${formatNum(first.weeklyMean)} avg PSI) and top weekly shift (${formatDelta(first.weeklyNetDelta)} PSI) ahead of ${second.entity} and ${third.entity}.`
        : `${getExecutiveTitle(first.entity, govImagesMap)} anchors ${first.entity}'s five-session average lead (${formatNum(first.weeklyMean)} avg PSI, ${formatDelta(first.weeklyNetDelta)} weekly net) ahead of ${second.entity} and ${third.entity}, while ${climber.entity} posts the sharpest weekly shift (${formatDelta(climber.weeklyNetDelta)} PSI).`;
      const mainLead = `Across the five-session ${weekend.isoWeek} cycle (${weekend.startDate} to ${weekend.endDate}), ${first.entity} (${getExecutiveTitle(first.entity, govImagesMap)}) finished at the top of the 37-jurisdiction Governance Score table with an ${formatNum(first.weeklyMean)} weekly PSI average (${formatDelta(first.weeklyNetDelta)} weekly net shift), edging ${second.entity} (${getExecutiveTitle(second.entity, govImagesMap)}, ${formatNum(second.weeklyMean)} avg PSI) and ${third.entity} (${getExecutiveTitle(third.entity, govImagesMap)}, ${formatNum(third.weeklyMean)} avg PSI).`;
      const mainBody = [
        climberIsFirst
          ? `On the Monday-through-Friday chart-toppers leaderboard, ${first.entity} held first place on the back of ${first.headline || "sustained executive execution"} while also posting the sharpest net weekly shift at ${formatDelta(first.weeklyNetDelta)} PSI to close Friday at ${formatNum(first.fridayScore, 1)} PSI, ahead of ${second.entity} (${formatNum(second.weeklyMean)} avg PSI, ${formatDelta(second.weeklyNetDelta)} weekly net) and ${third.entity} (${formatNum(third.weeklyMean)} avg PSI, ${formatDelta(third.weeklyNetDelta)} weekly net).`
          : `On the Monday-through-Friday chart-toppers leaderboard, ${first.entity} held first place on the back of ${first.headline || "sustained executive execution"}, while ${second.entity} (${formatNum(second.weeklyMean)} avg PSI, ${formatDelta(second.weeklyNetDelta)} weekly net) and ${third.entity} (${formatNum(third.weeklyMean)} avg PSI, ${formatDelta(third.weeklyNetDelta)} weekly net) completed the top three. ${climber.entity} (${getExecutiveTitle(climber.entity, govImagesMap)}) posted the sharpest net weekly shift at ${formatDelta(climber.weeklyNetDelta)} PSI across the five sessions to close Friday at ${formatNum(climber.fridayScore, 1)} PSI (${formatNum(climber.weeklyMean)} weekly average).`,
        `Across the weekly State Instability Score watch, average instability readings stood at ${formatNum(sisTop.secondaryMean)} SIS in ${sisTop.entity} and ${formatNum(sisLow.secondaryMean)} SIS in ${sisLow.entity}, indicating contained security-and-disruption pressure across the federation during ${weekend.isoWeek}.`,
        `Lower-ranked administrations on the ${weekend.isoWeek} five-session average table include ${low1.entity} (${formatNum(low1.weeklyMean)} avg PSI, ${formatDelta(low1.weeklyNetDelta)} weekly net), ${low2.entity} (${formatNum(low2.weeklyMean)} avg PSI, ${formatDelta(low2.weeklyNetDelta)} weekly net), and ${low3.entity} (${formatNum(low3.weeklyMean)} avg PSI, ${formatDelta(low3.weeklyNetDelta)} weekly net), highlighting the weekly gap between active project delivery and baseline continuity.`,
        `Geopolitical zone weekly averages rank ${zSummary} across all 37 jurisdictions. Inspect the full Monday–Friday chart-toppers ledger on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a>.`
      ];

      const subTitle = `37-Jurisdiction Mon–Fri PSI Ledger (${weekend.isoWeek}, ${weekend.startDate}–${weekend.endDate}): ${weekend.topZone.zone} Leads Zonal Weekly Chart-Toppers`;
      const subSummary = `Complete ${weekend.daysTracked}-session dataset for ${weekend.isoWeek}: ${weekend.topZone.zone} leads geopolitical zones (${formatNum(weekend.topZone.primaryMean)} avg PSI) while ${first.entity} (${formatNum(first.weeklyMean)}) and ${second.entity} (${formatNum(second.weeklyMean)}) pace the 37-jurisdiction table.`;
      const subLead = `Compiled from ${weekend.daysTracked} consecutive tracking sessions (${weekend.startDate} through ${weekend.endDate}), the <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> ${weekend.isoWeek} ledger records ${weekend.topZone.zone} as the highest-performing geopolitical zone at ${formatNum(weekend.topZone.primaryMean)} average PSI, with ${first.entity} (${formatNum(first.weeklyMean)} avg PSI, ${formatDelta(first.weeklyNetDelta)} net), ${second.entity} (${formatNum(second.weeklyMean)}), and ${third.entity} (${formatNum(third.weeklyMean)}) topping the national standings.`;
      const subBody = [
        `Telemetry logged in the <a href="${TERMINAL_URL}">Daily Macro Intelligence Terminal</a> shows ${climber.entity} (${getExecutiveTitle(climber.entity, govImagesMap)}) recording the cycle's widest positive shift at ${formatDelta(climber.weeklyNetDelta)} PSI to close Friday at ${formatNum(climber.fridayScore, 1)} PSI, contrasting with lower-tier averages in ${low1.entity} (${formatNum(low1.weeklyMean)}) and ${low2.entity} (${formatNum(low2.weeklyMean)}).`,
        `Cross-referenced against the <a href="${TRACKER_URL}">Daily Policy Tracker</a>, five-day State Instability Score averages ranged from ${formatNum(sisLow.secondaryMean)} SIS (${sisLow.entity}) to ${formatNum(sisTop.secondaryMean)} SIS (${sisTop.entity}). The complete 37-jurisdiction ${weekend.isoWeek} dataset is tabulated below.`
      ];

      return {
        cadenceMode: weekend.cadenceMode,
        isoWeek: weekend.isoWeek,
        monthKey: metrics?.month_key || String(runDateStr).slice(0, 7),
        spotlightEntity,
        subSpotlightEntity: spotlightEntity,
        mainPost: {
          title: mainTitle,
          summary: mainSummary,
          lead_narrative: mainLead,
          story_body: mainBody,
          labels: ["News Report", "Diploman Times", "Governance Score", "Weekly Chart Toppers", weekend.isoWeek, spotlightEntity],
          featured_image: featuredImage,
          social_excerpt: `${mainTitle}\n\n${mainSummary}\n\nRead the full 37-jurisdiction brief: ${MAIN_DOMAIN_URL}`
        },
        subdomainPost: {
          title: subTitle,
          summary: subSummary,
          lead_narrative: subLead,
          story_body: subBody,
          table_html: buildGovernanceWeekendTableHtml(weekend),
          labels: ["Governance Score", "Diploman Governance Score", "Weekly Chart Toppers", weekend.isoWeek, spotlightEntity],
          featured_image: { ...featuredImage, target_url: `${GOV_SUBDOMAIN_URL}/` },
          social_excerpt: `${subTitle}\n\n${subSummary}\n\nRead the full 37-jurisdiction brief: ${GOV_SUBDOMAIN_URL}`
        }
      };
    }

    const climberIsFirst = sameEntity(climber?.entity, first?.entity);
    const isPreMondayBenchmark = angleId === "31";
    const mainTitle = isPreMondayBenchmark
      ? `Pre-Monday Benchmark: ${first.entity} (${formatNum(first.mtdMean)} Avg PSI) Sets ${weekend.monthKey} Threshold Across 37 Jurisdictions`
      : climberIsFirst
      ? `${first.entity} Leads ${weekend.monthKey} Governance Standings (${formatNum(first.mtdMean)} Avg PSI, ${formatDelta(first.mtdNetDelta)} Shift)`
      : `${first.entity} Leads ${weekend.monthKey} Governance Standings (${formatNum(first.mtdMean)} Avg PSI) as ${climber.entity} Shifts ${formatDelta(climber.mtdNetDelta)}`;

    const mainSummary = `${getExecutiveTitle(first.entity, govImagesMap)} paces ${first.entity} across ${weekend.daysTracked} active ${weekend.monthKey} sessions (${formatNum(first.mtdMean)} avg PSI, ${formatDelta(first.mtdNetDelta)} MTD shift) ahead of ${second.entity} (${formatNum(second.mtdMean)}) and ${third.entity} (${formatNum(third.mtdMean)}).`;

    const mainLead = isPreMondayBenchmark
      ? climberIsFirst
        ? `Heading into the next active data cycle from baseline ${effectiveDataDate}, ${first.entity} anchors the ${weekend.monthKey} 37-jurisdiction average benchmark at ${formatNum(first.mtdMean)} average PSI across ${weekend.daysTracked} sessions while posting the widest MTD shift at ${formatDelta(first.mtdNetDelta)}, ahead of ${second.entity} (${formatNum(second.mtdMean)} avg PSI) and ${third.entity} (${formatNum(third.mtdMean)} avg PSI).`
        : `Heading into the next active data cycle from baseline ${effectiveDataDate}, ${first.entity} anchors the ${weekend.monthKey} 37-jurisdiction average benchmark at ${formatNum(first.mtdMean)} average PSI across ${weekend.daysTracked} sessions (${formatDelta(first.mtdNetDelta)} MTD net shift) while ${climber.entity} logs the widest MTD shift at ${formatDelta(climber.mtdNetDelta)}. Across ${weekend.daysTracked} active ${weekend.monthKey} sessions, ${first.entity} (${formatNum(first.mtdMean)} avg PSI), ${second.entity} (${formatNum(second.mtdMean)} avg PSI), and ${third.entity} (${formatNum(third.mtdMean)} avg PSI) form the top three.`
      : `Across ${weekend.daysTracked} active governance sessions in ${weekend.monthKey} (through ${weekend.endDate}), ${first.entity} (${getExecutiveTitle(first.entity, govImagesMap)}) leads the 37-jurisdiction Governance Score table at ${formatNum(first.mtdMean)} average PSI (${formatDelta(first.mtdNetDelta)} MTD net shift), ahead of ${second.entity} (${getExecutiveTitle(second.entity, govImagesMap)}, ${formatNum(second.mtdMean)} avg PSI) and ${third.entity} (${getExecutiveTitle(third.entity, govImagesMap)}, ${formatNum(third.mtdMean)} avg PSI).`;

    const mainBody = [
      climberIsFirst
        ? `On the ${weekend.monthKey} average-and-shift leaderboard (${weekend.daysTracked} tracked sessions, carryover baseline ${effectiveDataDate}), ${first.entity} held first place at ${formatNum(first.mtdMean)} average PSI while also posting the sharpest month-to-date net shift at ${formatDelta(first.mtdNetDelta)} PSI (closing at ${formatNum(first.fridayScore, 1)} PSI), ahead of ${second.entity} (${formatNum(second.mtdMean)} avg PSI, ${formatDelta(second.mtdNetDelta)} MTD shift) and ${third.entity} (${formatNum(third.mtdMean)} avg PSI, ${formatDelta(third.mtdNetDelta)} MTD shift).`
        : `On the ${weekend.monthKey} average-and-shift leaderboard (${weekend.daysTracked} tracked sessions, carryover baseline ${effectiveDataDate}), ${first.entity} held first place at ${formatNum(first.mtdMean)} average PSI (${formatDelta(first.mtdNetDelta)} MTD net shift), ahead of ${second.entity} (${formatNum(second.mtdMean)} avg PSI, ${formatDelta(second.mtdNetDelta)} MTD shift) and ${third.entity} (${formatNum(third.mtdMean)} avg PSI, ${formatDelta(third.mtdNetDelta)} MTD shift). ${climber.entity} (${getExecutiveTitle(climber.entity, govImagesMap)}) registered the sharpest month-to-date net shift at ${formatDelta(climber.mtdNetDelta)} PSI across the ${weekend.daysTracked} sessions, averaging ${formatNum(climber.mtdMean)} PSI and closing at ${formatNum(climber.fridayScore, 1)} PSI.`,
      `On the month-to-date State Instability Score watch, average instability readings stood at ${formatNum(sisTop.mtdSecondaryMean)} SIS in ${sisTop.entity} versus ${formatNum(sisLow.mtdSecondaryMean)} SIS in ${sisLow.entity}.`,
      `Lower-bound jurisdictions on the ${weekend.monthKey} mean-score table include ${low1.entity} (${formatNum(low1.mtdMean)} avg PSI, ${formatDelta(low1.mtdNetDelta)} MTD shift), ${low2.entity} (${formatNum(low2.mtdMean)} avg PSI, ${formatDelta(low2.mtdNetDelta)} MTD shift), and ${low3.entity} (${formatNum(low3.mtdMean)} avg PSI, ${formatDelta(low3.mtdNetDelta)} MTD shift).`,
      `Geopolitical zone month-to-date averages rank ${zSummary} across all 37 jurisdictions. Full period ledgers are archived on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a>.`
    ];

    const subTitle = `37-State ${weekend.monthKey} Governance Matrix (${weekend.daysTracked} Sessions Through ${weekend.endDate}): ${weekend.topZone.zone} Leads Zonal Mean PSI`;
    const subSummary = `Month-to-date average and delta audit across ${weekend.daysTracked} sessions: ${weekend.topZone.zone} tops zonal averages (${formatNum(weekend.topZone.primaryMean)} avg PSI), while ${first.entity} (${formatNum(first.mtdMean)}) and ${second.entity} (${formatNum(second.mtdMean)}) pace the 37-state table.`;
    const subLead = `Aggregating ${weekend.daysTracked} tracked operational sessions in ${weekend.monthKey} through ${weekend.endDate} (carryover from ${effectiveDataDate}), the <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a> matrix places ${weekend.topZone.zone} first among geopolitical zones (${formatNum(weekend.topZone.primaryMean)} avg PSI) and ranks ${first.entity} (${formatNum(first.mtdMean)} avg PSI, ${formatDelta(first.mtdNetDelta)} shift), ${second.entity} (${formatNum(second.mtdMean)}), and ${third.entity} (${formatNum(third.mtdMean)}) atop the national table.`;
    const subBody = [
      `Session-over-session telemetry in the <a href="${TERMINAL_URL}">Daily Macro Intelligence Terminal</a> highlights ${climber.entity} (${getExecutiveTitle(climber.entity, govImagesMap)}) with the largest net shift (${formatDelta(climber.mtdNetDelta)} PSI), whereas ${low1.entity} (${formatNum(low1.mtdMean)} avg PSI) and ${low2.entity} (${formatNum(low2.mtdMean)} avg PSI) anchor the lower bound.`,
      `On the <a href="${TRACKER_URL}">Daily Policy Tracker</a>, average State Instability Score readings span from ${formatNum(sisLow.mtdSecondaryMean)} SIS (${sisLow.entity}) to ${formatNum(sisTop.mtdSecondaryMean)} SIS (${sisTop.entity}). Inspect the full 37-jurisdiction mean and shift matrix below.`
    ];

    return {
      cadenceMode: weekend.cadenceMode,
      isoWeek: metrics?.iso_week || getIsoWeekInfo(effectiveDataDate).isoWeekStr,
      monthKey: weekend.monthKey,
      spotlightEntity,
      subSpotlightEntity: spotlightEntity,
      mainPost: {
        title: mainTitle,
        summary: mainSummary,
        lead_narrative: mainLead,
        story_body: mainBody,
        labels: ["News Report", "Diploman Times", "Governance Score", "Monthly Chart Toppers", weekend.monthKey, spotlightEntity],
        featured_image: featuredImage,
        social_excerpt: `${mainTitle}\n\n${mainSummary}\n\nRead the full 37-jurisdiction brief: ${MAIN_DOMAIN_URL}`
      },
      subdomainPost: {
        title: subTitle,
        summary: subSummary,
        lead_narrative: subLead,
        story_body: subBody,
        table_html: buildGovernanceWeekendTableHtml(weekend),
        labels: ["Governance Score", "Diploman Governance Score", "Monthly Chart Toppers", weekend.monthKey, spotlightEntity],
        featured_image: { ...featuredImage, target_url: `${GOV_SUBDOMAIN_URL}/` },
        social_excerpt: `${subTitle}\n\n${subSummary}\n\nRead the full 37-jurisdiction brief: ${GOV_SUBDOMAIN_URL}`
      }
    };
  }

  // Weekday Editorial & Subdomain Generation (Main = Collective Zonal / Subdomain = Individual States)
  const jurisdictions = Array.isArray(metrics?.jurisdictions) ? metrics.jurisdictions : [];
  const sortedPsi = [...jurisdictions].sort(
    (a, b) => Number(b.PSI || 0) - Number(a.PSI || 0) || Number(b.PSI_delta || 0) - Number(a.PSI_delta || 0)
  );
  const sortedDelta = [...jurisdictions].sort(
    (a, b) => Number(b.PSI_delta || 0) - Number(a.PSI_delta || 0) || Number(b.PSI || 0) - Number(a.PSI || 0)
  );
  const sortedSis = [...jurisdictions].sort((a, b) => Number(b.SIS || 0) - Number(a.SIS || 0));

  const zoneTelemetry = computeZoneTelemetry(sortedPsi);
  const topZone = zoneTelemetry[0] || { zone: "SW", primaryMean: 0, secondaryMean: 2.2, deltaMean: 0, entityCount: 0 };
  const lowZone = zoneTelemetry[zoneTelemetry.length - 1] || topZone;
  const zonesByDelta = [...zoneTelemetry].sort((a, b) => b.deltaMean - a.deltaMean);
  const moverZone = zonesByDelta[0] || topZone;
  const zonesBySis = [...zoneTelemetry].sort((a, b) => b.secondaryMean - a.secondaryMean);
  const sisTopZone = zonesBySis[0] || topZone;
  const sisLowZone = zonesBySis[zonesBySis.length - 1] || topZone;

  const zSummary = zoneTelemetry
    .map((z) => `${z.zone} (${formatNum(z.primaryMean, 2)} avg PSI, ${formatDelta(z.deltaMean, 2)} Δ)`)
    .join(", ");

  const top1 = sortedPsi[0] || {
    entity: metrics?.top_primary_entity || "Lagos",
    zone: "SW",
    PSI: metrics?.top_primary_score ?? 3.0,
    PSI_delta: 0,
    SIS: 2.2,
    headline: ""
  };
  const top2 = sortedPsi[1] || top1;
  const top3 = sortedPsi[2] || top1;
  const low1 = sortedPsi[sortedPsi.length - 1] || top1;
  const low2 = sortedPsi[sortedPsi.length - 2] || low1;
  const mover = sortedDelta[0] || top1;
  const sisTop = sortedSis[0] || top1;
  const sisLow = sortedSis[sortedSis.length - 1] || top1;

  const angleCopy = buildWeekdayEditorialAngle({
    angleId,
    selection,
    effectiveDataDate,
    top1,
    top2,
    top3,
    mover,
    low1,
    low2,
    sisTop,
    sisLow,
    zoneTelemetry,
    govImagesMap
  });

  const mainSpotlight = angleCopy.mainSpotlight;
  const subSpotlight = angleCopy.subSpotlight;
  const mainFeaturedImage = buildFeaturedImage(mainSpotlight.entity, govImagesMap, MAIN_DOMAIN_URL);
  const subFeaturedImage = buildFeaturedImage(subSpotlight.entity, govImagesMap, `${GOV_SUBDOMAIN_URL}/`);
  const moverIsTop1 = sameEntity(mover.entity, top1.entity);

  // Main Domain body: Collective zonal synthesis FIRST, states strictly as supporting anchors
  const mainBody = [
    `Across Nigeria's six geopolitical zones on ${effectiveDataDate}, mean Policy Strength Index standings ranked ${zSummary}, creating a ${formatNum(topZone.primaryMean - lowZone.primaryMean, 2)}-point spread between ${topZone.zone} and ${lowZone.zone}.`,
    `In collective daily momentum, ${moverZone.zone} recorded the widest average regional shift at ${formatDelta(moverZone.deltaMean, 2)} PSI across its ${moverZone.entityCount} jurisdictions, while zonal State Instability Score averages held between ${formatNum(sisLowZone.secondaryMean, 2)} SIS (${sisLowZone.zone}) and ${formatNum(sisTopZone.secondaryMean, 2)} SIS (${sisTopZone.zone}).`,
    `Individual state leaders anchoring the top of the table include ${top1.entity} (${formatNum(top1.PSI, 1)} PSI) and ${mover.entity} (${formatDelta(mover.PSI_delta)} daily shift). Inspect the full 37-jurisdiction individual ledger on <a href="${GOV_SUBDOMAIN_URL}/">Diploman Governance Score</a>.`
  ];

  // Subdomain body: Individual state & executive ledger
  const subBody = [
    moverIsTop1
      ? `Session delta tracking in the <a href="${TERMINAL_URL}">Daily Macro Intelligence Terminal</a> flags ${top1.entity} (${getExecutiveTitle(top1.entity, govImagesMap)}) with the largest daily net shift at ${formatDelta(top1.PSI_delta)} PSI as ${top1.headline || "sustained policy delivery"} propelled the state to first place ahead of ${top2.entity} (${formatNum(top2.PSI, 1)} PSI).`
      : `Session delta tracking in the <a href="${TERMINAL_URL}">Daily Macro Intelligence Terminal</a> flags ${mover.entity} (${getExecutiveTitle(mover.entity, govImagesMap)}) with the largest daily net shift at ${formatDelta(mover.PSI_delta)} PSI, while ${top1.entity} recorded ${top1.headline || "sustained policy delivery"}.`,
    `Review the complete 37-jurisdiction PSI, daily delta, and State Instability Score (SIS) ledger for ${effectiveDataDate} below.`
  ];

  return {
    cadenceMode: selection?.cadence_mode || metrics?.cadence_mode || "daily_weekday",
    isoWeek: metrics?.iso_week || getIsoWeekInfo(effectiveDataDate).isoWeekStr,
    monthKey: metrics?.month_key || String(effectiveDataDate).slice(0, 7),
    spotlightEntity: mainSpotlight.entity,
    subSpotlightEntity: subSpotlight.entity,
    isWeekend: false,
    mainPost: {
      title: angleCopy.mainTitle,
      summary: angleCopy.mainSummary,
      lead_narrative: angleCopy.mainLead,
      story_body: mainBody,
      labels: ["News Report", "Diploman Times", "Governance Score", "Zonal Assessment", effectiveDataDate, mainSpotlight.entity],
      featured_image: mainFeaturedImage,
      social_excerpt: `${angleCopy.mainTitle}\n\n${angleCopy.mainSummary}\n\nRead the full brief: ${MAIN_DOMAIN_URL}`
    },
    subdomainPost: {
      title: angleCopy.subTitle,
      summary: angleCopy.subSummary,
      lead_narrative: angleCopy.subLead,
      story_body: subBody,
      table_html: buildGovernanceWeekdayTableHtml(sortedPsi, effectiveDataDate),
      labels: ["Governance Score", "Diploman Governance Score", effectiveDataDate, subSpotlight.entity],
      featured_image: subFeaturedImage,
      social_excerpt: `${angleCopy.subTitle}\n\n${angleCopy.subSummary}\n\nRead the full ledger: ${GOV_SUBDOMAIN_URL}`
    }
  };
}

function isSameVerticalAndDate(item, slotId, runDate, vertical) {
  if (!item) return false;
  const sameVertical = String(item.vertical || "").toLowerCase() === vertical;
  const sameDate =
    item.id === slotId ||
    String(item.id || "").startsWith(`${slotId}-`) ||
    item.run_date_utc === runDate;
  return sameVertical && sameDate;
}

function sortAndDedupeQueueChronologically(items) {
  const list = Array.isArray(items) ? items : [];
  const deduped = new Map();

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const v = String(item.vertical || "unknown").toLowerCase();
    const d = normalizeUtcDate(item.run_date_utc, "");
    const key = d ? `${v}|${d}` : String(item.id || Math.random());

    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, item);
      continue;
    }

    if (item.published === true && existing.published !== true) {
      deduped.set(key, item);
    } else if (existing.published === true && item.published !== true) {
      // keep existing
    } else {
      const itemTs = String(item.prepared_at_utc || item.queued_at_utc || "");
      const existTs = String(existing.prepared_at_utc || existing.queued_at_utc || "");
      if (itemTs >= existTs) {
        deduped.set(key, item);
      }
    }
  }

  return Array.from(deduped.values()).sort((a, b) => {
    const da = normalizeUtcDate(a.run_date_utc, "9999-12-31");
    const db = normalizeUtcDate(b.run_date_utc, "9999-12-31");
    if (da !== db) return da.localeCompare(db);

    const va = String(a.vertical || "");
    const vb = String(b.vertical || "");
    if (va !== vb) return va.localeCompare(vb);

    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

function upsertQueueItemSafe(queuePath, newItem, { slotId, runDate, vertical, nowIso, isSubdomain }) {
  const existing = readJson(queuePath, {
    schema_version: "1.0.0",
    updated_at_utc: nowIso,
    newsReports: []
  });

  const rawList = Array.isArray(existing)
    ? existing
    : Array.isArray(existing.newsReports)
    ? existing.newsReports
    : Array.isArray(existing.items)
    ? existing.items
    : [];

  const promotedList = promoteDueScheduledItems(rawList, nowIso, isSubdomain);
  const alreadyPublished = promotedList.find(
    (item) => isSameVerticalAndDate(item, slotId, runDate, vertical) && item.published === true
  );

  const writeContainer = (reports) => {
    const sortedReports = sortAndDedupeQueueChronologically(reports);
    if (existing && typeof existing === "object" && !Array.isArray(existing)) {
      writeJson(queuePath, {
        ...existing,
        updated_at_utc: nowIso,
        newsReports: sortedReports
      });
    } else {
      writeJson(queuePath, {
        schema_version: "1.0.0",
        updated_at_utc: nowIso,
        newsReports: sortedReports
      });
    }
    return sortedReports;
  };

  if (alreadyPublished) {
    writeContainer(promotedList);
    return {
      skippedPublished: true,
      existingId: alreadyPublished.id
    };
  }

  const remaining = promotedList.filter(
    (item) => !(isSameVerticalAndDate(item, slotId, runDate, vertical) && !item.published)
  );
  const updatedReports = writeContainer([newItem, ...remaining]);

  return {
    skippedPublished: false,
    totalItems: updatedReports.length
  };
}

function queueScoredBrief({
  vertical = "governancescore",
  selectionPath,
  metricsPath,
  queuePath,
  subdomainQueuePath,
  runDateOverride = "",
  rootDir = process.cwd()
}) {
  const activeVertical = String(vertical || "governancescore").toLowerCase();
  if (activeVertical !== "governancescore") {
    throw new Error(`Unsupported vertical for governance queue builder: ${activeVertical}`);
  }

  const metrics = readJson(metricsPath, null);
  if (!metrics) {
    throw new Error(`Metrics file not found at: ${metricsPath}`);
  }
  const selection = readJson(selectionPath, {});
  const nowIso = new Date().toISOString();
  const todayUtc = nowIso.slice(0, 10);

  const runDateStr = normalizeUtcDate(
    runDateOverride || selection.run_date_utc || metrics.run_date_utc,
    todayUtc
  );
  const effectiveDataDate = normalizeUtcDate(
    selection.effective_data_date || metrics.effective_data_date,
    runDateStr
  );

  const govImagesMap = getGovernorsImageMap(rootDir);
  const draft = buildGovernanceDraft({
    metrics,
    selection,
    runDateStr,
    effectiveDataDate,
    govImagesMap
  });

  const mainSlotId = `${GOV_SCHEDULE.prefix}-${runDateStr}`;
  const subSlotId = `${GOV_SCHEDULE.subdomainPrefix}-${runDateStr}`;
  const resolvedQueueDir = path.dirname(path.resolve(queuePath));
  const resolvedSubQueuePath =
    subdomainQueuePath || path.join(resolvedQueueDir, "subdomain-queue.json");

  const selectedAngleId = String(selection.selected_angle_id || "");
  const selectedAngleName = selection.angle_name || selection.selected_angle_name || "";
  const angleFamily = selection.family || selection.angle_family || "";
  const openingClass = selection.opening_class || "";
  const headlineSkeleton = selection.headline_skeleton || "";
  const ledeRule = selection.lede_rule || "";

  const isWeekendCadence =
    draft.cadenceMode === "weekend_weekly_summary" ||
    draft.cadenceMode === "weekend_monthly_average";

  const weekendContext = isWeekendCadence
    ? {
        summary_type:
          draft.cadenceMode === "weekend_weekly_summary"
            ? "weekly_ending_friday"
            : "monthly_average_shift_mtd",
        iso_week: draft.isoWeek,
        week_start_date:
          selection?.weekend_summary_context?.week_start_date ||
          metrics?.weekend_rollups?.week_start_date ||
          deriveMondayOfWeek(effectiveDataDate),
        week_ending_friday:
          selection?.weekend_summary_context?.week_ending_friday ||
          metrics?.weekend_rollups?.week_end_date ||
          effectiveDataDate,
        days_tracked_in_week:
          selection?.weekend_summary_context?.days_tracked_in_week ||
          metrics?.weekend_rollups?.days_tracked_in_week ||
          5,
        month_key: draft.monthKey,
        days_tracked_in_month:
          selection?.weekend_summary_context?.days_tracked_in_month ||
          metrics?.weekend_rollups?.days_tracked_in_month ||
          9
      }
    : null;

  const subSpotlightEntity = draft.subSpotlightEntity || draft.spotlightEntity;
  const subSchedule = resolveScheduleFields(runDateStr, nowIso, true);
  const subItem = {
    type: "subdomain_dispatch",
    id: subSlotId,
    run_date_utc: subSchedule.run_date_utc,
    effective_data_date: effectiveDataDate,
    cadence_mode: draft.cadenceMode,
    iso_week: draft.isoWeek,
    month_key: draft.monthKey,
    status: subSchedule.status,
    published: false,
    published_at_utc: null,
    published_url: null,
    publish_after_utc: subSchedule.publish_after_utc,
    publish_window_utc: subSchedule.publish_window_utc,
    publish_window_wat: subSchedule.publish_window_wat,
    prepared_at_utc: subSchedule.prepared_at_utc,
    queued_at_utc: subSchedule.queued_at_utc,
    target_url: GOV_SUBDOMAIN_URL,
    target_portal: "subdomain",
    subdomain_domain: GOV_SUBDOMAIN_URL,
    vertical: activeVertical,
    source_domain: `${GOV_SUBDOMAIN_URL}/`,
    weekend_summary_context: weekendContext,
    selected_angle_id: selectedAngleId,
    selected_angle_name: selectedAngleName,
    family: angleFamily,
    opening_class: openingClass,
    headline_skeleton: headlineSkeleton,
    lede_rule: ledeRule,
    state: subSpotlightEntity,
    executive: getExecutiveTitle(subSpotlightEntity, govImagesMap),
    title: draft.subdomainPost.title,
    summary: draft.subdomainPost.summary,
    lead_narrative: draft.subdomainPost.lead_narrative,
    story_body: draft.subdomainPost.story_body,
    table_html: draft.subdomainPost.table_html,
    labels: draft.subdomainPost.labels,
    featured_image: draft.subdomainPost.featured_image,
    social_excerpt: draft.subdomainPost.social_excerpt
  };

  const subResult = upsertQueueItemSafe(resolvedSubQueuePath, subItem, {
    slotId: subSlotId,
    runDate: runDateStr,
    vertical: activeVertical,
    nowIso,
    isSubdomain: true
  });

  const mainSchedule = resolveScheduleFields(runDateStr, nowIso, false);
  const mainItem = {
    type: "scored_brief",
    id: mainSlotId,
    run_date_utc: mainSchedule.run_date_utc,
    effective_data_date: effectiveDataDate,
    cadence_mode: draft.cadenceMode,
    iso_week: draft.isoWeek,
    month_key: draft.monthKey,
    status: mainSchedule.status,
    published: false,
    published_at_utc: null,
    published_url: null,
    publish_after_utc: mainSchedule.publish_after_utc,
    publish_window_utc: mainSchedule.publish_window_utc,
    publish_window_wat: mainSchedule.publish_window_wat,
    prepared_at_utc: mainSchedule.prepared_at_utc,
    queued_at_utc: mainSchedule.queued_at_utc,
    target_url: MAIN_DOMAIN_URL,
    vertical: activeVertical,
    source_domain: selection.domain || `${GOV_SUBDOMAIN_URL}/`,
    weekend_summary_context: weekendContext,
    selected_angle_id: selectedAngleId,
    selected_angle_name: selectedAngleName,
    family: angleFamily,
    opening_class: openingClass,
    headline_skeleton: headlineSkeleton,
    lede_rule: ledeRule,
    state: draft.spotlightEntity,
    executive: getExecutiveTitle(draft.spotlightEntity, govImagesMap),
    title: draft.mainPost.title,
    summary: draft.mainPost.summary,
    lead_narrative: draft.mainPost.lead_narrative,
    story_body: draft.mainPost.story_body,
    labels: draft.mainPost.labels,
    featured_image: draft.mainPost.featured_image,
    social_excerpt: draft.mainPost.social_excerpt
  };

  const mainResult = upsertQueueItemSafe(queuePath, mainItem, {
    slotId: mainSlotId,
    runDate: runDateStr,
    vertical: activeVertical,
    nowIso,
    isSubdomain: false
  });

  if (mainResult.skippedPublished) {
    return {
      status: "SKIPPED_ALREADY_PUBLISHED_FOR_DATE",
      run_date_utc: runDateStr,
      vertical: activeVertical,
      existing_id: mainResult.existingId,
      subdomain_status: subResult.skippedPublished ? "SKIPPED_ALREADY_PUBLISHED" : subSchedule.status.toUpperCase()
    };
  }

  return {
    status: mainSchedule.status === "queued" ? "QUEUED" : "SCHEDULED_FOR_RUN_DATE",
    target_url: MAIN_DOMAIN_URL,
    entry: mainItem,
    subdomain_entry: subResult.skippedPublished ? null : subItem
  };
}

if (require.main === module) {
  const args = parseArgs(process.argv);
  const rootDir = process.cwd();
  const vertical = String(args.vertical || "governancescore").toLowerCase();
  const metricsPath = path.resolve(rootDir, args.metrics || `state/${vertical}/daily_metrics_summary.json`);
  const selectionPath = path.resolve(rootDir, args.selection || `state/${vertical}/latest_selection.json`);
  const queuePath = path.resolve(rootDir, args["main-queue"] || args.queue || "news-queue.json");
  const subQueuePath = args["subdomain-queue"] ? path.resolve(rootDir, args["subdomain-queue"]) : "";
  const runDateOverride = args["run-date"] || "";

  try {
    const result = queueScoredBrief({
      vertical,
      selectionPath,
      metricsPath,
      queuePath,
      subdomainQueuePath: subQueuePath,
      runDateOverride,
      rootDir
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error(JSON.stringify({ status: "ERROR", message: err.message }, null, 2));
    process.exit(1);
  }
}

module.exports = {
  queueScoredBrief,
  buildGovernanceDraft,
  buildWeekdayEditorialAngle,
  computeZoneTelemetry,
  getWeekendRollupBlock,
  resolveScheduleFields,
  promoteDueScheduledItems,
  sortAndDedupeQueueChronologically,
  getExecutiveTitle,
  buildFeaturedImage
};
