#!/usr/bin/env node
/**
 * Diploman Times - Scored Editorial & Subdomain Queue Builder
 * File: scripts/queue_scored_brief.js
 */

const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIndex = token.indexOf("=");
    if (eqIndex !== -1) {
      const key = token.slice(2, eqIndex);
      const val = token.slice(eqIndex + 1);
      args[key] = val;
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
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatNum(val, decimals = 2) {
  const n = Number(val);
  if (!Number.isFinite(n)) return "0.00";
  return n.toFixed(decimals);
}

function formatDelta(val, decimals = 1) {
  const n = Number(val);
  if (!Number.isFinite(n)) return "0.0";
  return n >= 0 ? `+${n.toFixed(decimals)}` : n.toFixed(decimals);
}

function getExecutiveTitle(entity) {
  const map = {
    Abia: "Governor Alex Otti",
    Adamawa: "Governor Ahmadu Fintiri",
    "Akwa Ibom": "Governor Umo Eno",
    Anambra: "Governor Chukwuma Soludo",
    Bauchi: "Governor Bala Mohammed",
    Bayelsa: "Governor Douye Diri",
    Benue: "Governor Hyacinth Alia",
    Borno: "Governor Babagana Zulum",
    "Cross River": "Governor Bassey Otu",
    Delta: "Governor Sheriff Oborevwori",
    Ebonyi: "Governor Francis Nwifuru",
    Edo: "Governor Monday Okpebholo",
    Ekiti: "Governor Biodun Oyebanji",
    Enugu: "Governor Peter Mbah",
    FCT: "Minister Nyesom Wike",
    Gombe: "Governor Inuwa Yahaya",
    Imo: "Governor Hope Uzodimma",
    Jigawa: "Governor Umar Namadi",
    Kaduna: "Governor Uba Sani",
    Kano: "Governor Abba Kabir Yusuf",
    Katsina: "Governor Dikko Radda",
    Kebbi: "Governor Nasir Idris",
    Kogi: "Governor Usman Ododo",
    Kwara: "Governor AbdulRahman AbdulRazaq",
    Lagos: "Governor Babajide Sanwo-Olu",
    Nasarawa: "Governor Abdullahi Sule",
    Niger: "Governor Umar Bago",
    Ogun: "Governor Dapo Abiodun",
    Ondo: "Governor Lucky Aiyedatiwa",
    Osun: "Governor Ademola Adeleke",
    Oyo: "Governor Seyi Makinde",
    Plateau: "Governor Caleb Mutfwang",
    Rivers: "Governor Siminalayi Fubara",
    Sokoto: "Governor Ahmad Aliyu",
    Taraba: "Governor Agbu Kefas",
    Yobe: "Governor Mai Mala Buni",
    Zamfara: "Governor Dauda Lawal"
  };
  return map[entity] || `${entity} Executive`;
}

function getGovernorsImageMap(rootDir) {
  const candidates = [
    path.join(rootDir, "governors-registry.json"),
    path.join(rootDir, "config/governors-registry.json"),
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
        if (key) normalized[key] = item;
      }
      return normalized;
    }

    if (typeof raw === "object") {
      if (raw.governors && typeof raw.governors === "object" && !Array.isArray(raw.governors)) {
        return raw.governors;
      }
      if (raw.jurisdictions && typeof raw.jurisdictions === "object" && !Array.isArray(raw.jurisdictions)) {
        return raw.jurisdictions;
      }
      return raw;
    }
  }
  return {};
}

function buildFeaturedImage(entity, govImagesMap, targetUrl) {
  const exec = getExecutiveTitle(entity);
  const entry =
    govImagesMap[entity] ||
    govImagesMap[entity.toLowerCase()] ||
    govImagesMap[slugify(entity)] ||
    null;

  if (entry && typeof entry === "string") {
    return {
      src: entry,
      alt: `${entity} State ${exec}`,
      aria_label: `${entity} State ${exec} Governance Policy Intelligence`,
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
      alt: entry.alt || `${entity} State ${exec}`,
      aria_label: entry.aria_label || `${entity} State ${exec} Governance Policy Intelligence`,
      target_url: entry.target_url || targetUrl
    };
  }
  return {
    src: "",
    alt: `${entity} State ${exec}`,
    aria_label: `${entity} State ${exec} Governance Policy Intelligence`,
    target_url: targetUrl
  };
}

function getIsoWeekInfo(dateStr) {
  const date = new Date(`${dateStr}T00:00:00Z`);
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
      primaryMean: Number((g.pSum / Math.max(1, g.count)).toFixed(2)),
      secondaryMean: Number((g.sSum / Math.max(1, g.count)).toFixed(2)),
      entityCount: g.count
    }))
    .sort((a, b) => b.primaryMean - a.primaryMean);
}

function getWeekendRollupBlock(metrics, selection, runDateStr) {
  const dt = new Date(`${runDateStr}T00:00:00Z`);
  const dow = dt.getUTCDay(); // 6 = Saturday, 0 = Sunday
  const role = String(selection?.role || "").toLowerCase();
  const cadenceMode = String(selection?.cadence_mode || metrics?.cadence_mode || "").toLowerCase();
  const summaryType = String(selection?.weekend_summary_context?.summary_type || "").toLowerCase();
  const angleId = Number(selection?.selected_angle_id || 0);

  const isSaturday =
    role === "saturday_weekly_summary" ||
    cadenceMode === "weekend_weekly_summary" ||
    summaryType === "weekly_ending_friday" ||
    (angleId >= 26 && angleId <= 28) ||
    dow === 6;

  const isSunday =
    !isSaturday &&
    (role === "sunday_monthly_cumulative" ||
      cadenceMode === "weekend_monthly_cumulative" ||
      summaryType === "monthly_cumulative_mtd" ||
      (angleId >= 29 && angleId <= 31) ||
      dow === 0);

  if (!isSaturday && !isSunday) return null;

  const rollups = metrics?.weekend_rollups || {};
  const ctx = selection?.weekend_summary_context || {};

  // =========================================================================
  // SATURDAY: MONDAY-FRIDAY WEEKLY SUMMARY (metrics.weekend_rollups.weekly_*)
  // =========================================================================
  if (isSaturday) {
    const rawWeekly = Array.isArray(rollups.weekly_rankings) ? rollups.weekly_rankings : [];
    const fallbackJurisdictions = Array.isArray(metrics?.jurisdictions) ? metrics.jurisdictions : [];

    const rows = (rawWeekly.length > 0 ? rawWeekly : fallbackJurisdictions)
      .map((r) => ({
        entity: r.entity,
        zone: r.zone || "N/A",
        daysTracked: Number(r.days_tracked ?? rollups.days_tracked_in_week ?? ctx.days_tracked_in_week ?? 5),
        weeklyMean: Number(r.weekly_mean ?? r.PSI ?? 0),
        weeklyCumulative: Number(r.weekly_cumulative ?? r.PSI ?? 0),
        weeklyNetDelta: Number(r.weekly_net_delta ?? r.PSI_delta ?? 0),
        fridayScore: Number(r.friday_score ?? r.PSI ?? 0),
        secondaryMean: Number(r.secondary_mean ?? r.SIS ?? 2.2),
        headline: String(r.headline || "").trim()
      }))
      .sort((a, b) => b.weeklyMean - a.weeklyMean || b.weeklyCumulative - a.weeklyCumulative || b.weeklyNetDelta - a.weeklyNetDelta);

    const rawZones = Array.isArray(rollups.weekly_zone_rankings) ? rollups.weekly_zone_rankings : [];
    const computedZones = computeZoneAveragesFromRows(rows, "weeklyMean", "secondaryMean");
    const sisByZone = Object.fromEntries(computedZones.map((z) => [z.zone, z.secondaryMean]));

    const zoneRows = rawZones.length > 0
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
    const topClimber = topMoverObj && topMoverObj.entity
      ? {
          entity: topMoverObj.entity,
          zone: topMoverObj.zone || "N/A",
          weeklyMean: Number(topMoverObj.weekly_mean ?? 0),
          weeklyCumulative: Number(topMoverObj.weekly_cumulative ?? 0),
          weeklyNetDelta: Number(topMoverObj.weekly_net_delta ?? 0),
          fridayScore: Number(topMoverObj.friday_score ?? 0),
          headline: String(topMoverObj.headline || "").trim()
        }
      : [...rows].sort((a, b) => b.weeklyNetDelta - a.weeklyNetDelta)[0] || rows[0];

    const startDate = rollups.week_start_date || ctx.week_start_date || rollups.week_ending_friday || ctx.week_ending_friday;
    const endDate = rollups.week_end_date || rollups.week_ending_friday || ctx.week_ending_friday || metrics.effective_data_date;
    const daysTracked = Number(rollups.days_tracked_in_week ?? ctx.days_tracked_in_week ?? 5);
    const isoWeek = rollups.iso_week || ctx.iso_week || metrics.iso_week || getIsoWeekInfo(endDate).isoWeekStr;

    return {
      mode: "saturday_weekly",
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
      topZone: zoneRows[0],
      bottomZone: zoneRows[zoneRows.length - 1]
    };
  }

  // =========================================================================
  // SUNDAY: MONTH-TO-DATE CUMULATIVE SUMMARY (metrics.weekend_rollups.monthly_*)
  // =========================================================================
  const rawMonthly = Array.isArray(rollups.monthly_rankings) ? rollups.monthly_rankings : [];
  const fallbackJurisdictions = Array.isArray(metrics?.jurisdictions) ? metrics.jurisdictions : [];

  const rows = (rawMonthly.length > 0 ? rawMonthly : fallbackJurisdictions)
    .map((r) => ({
      entity: r.entity,
      zone: r.zone || "N/A",
      daysTracked: Number(r.days_tracked ?? rollups.days_tracked_in_month ?? ctx.days_tracked_in_month ?? 9),
      mtdCumulative: Number(r.mtd_cumulative ?? r.PSI ?? 0),
      mtdMean: Number(r.mtd_mean ?? r.PSI ?? 0),
      mtdNetDelta: Number(r.mtd_net_delta ?? r.PSI_delta ?? 0),
      fridayScore: Number(r.friday_score ?? r.PSI ?? 0),
      mtdSecondaryCumulative: Number(r.mtd_secondary_cumulative ?? r.SIS ?? 0),
      mtdSecondaryMean: Number(r.mtd_secondary_mean ?? r.SIS ?? 2.2),
      headline: String(r.headline || "").trim()
    }))
    .sort((a, b) => b.mtdCumulative - a.mtdCumulative || b.mtdMean - a.mtdMean || b.mtdNetDelta - a.mtdNetDelta);

  const rawMonthlyZones = Array.isArray(rollups.monthly_zone_rankings) ? rollups.monthly_zone_rankings : [];
  const computedMonthlyZones = computeZoneAveragesFromRows(rows, "mtdMean", "mtdSecondaryMean");
  const mtdSisByZone = Object.fromEntries(computedMonthlyZones.map((z) => [z.zone, z.secondaryMean]));

  const zoneRows = rawMonthlyZones.length > 0
    ? rawMonthlyZones
        .map((z) => ({
          zone: z.zone,
          meanCumulative: Number(z.mean_cumulative ?? 0),
          primaryMean: Number(z.mean_score ?? 0),
          secondaryMean: mtdSisByZone[z.zone] ?? 2.2,
          entityCount: Number(z.entity_count ?? 0)
        }))
        .sort((a, b) => b.meanCumulative - a.meanCumulative || b.primaryMean - a.primaryMean)
    : computedMonthlyZones;

  const topMonthlyMoverObj = rollups.monthly_top_mover;
  const topClimber = topMonthlyMoverObj && topMonthlyMoverObj.entity
    ? {
        entity: topMonthlyMoverObj.entity,
        zone: topMonthlyMoverObj.zone || "N/A",
        mtdCumulative: Number(topMonthlyMoverObj.mtd_cumulative ?? 0),
        mtdMean: Number(topMonthlyMoverObj.mtd_mean ?? 0),
        mtdNetDelta: Number(topMonthlyMoverObj.mtd_net_delta ?? 0),
        fridayScore: Number(topMonthlyMoverObj.friday_score ?? 0),
        headline: String(topMonthlyMoverObj.headline || "").trim()
      }
    : [...rows].sort((a, b) => b.mtdNetDelta - a.mtdNetDelta)[0] || rows[0];

  const monthKey = rollups.month_key || ctx.month_key || metrics.month_key || String(runDateStr).slice(0, 7);
  const daysTracked = Number(rollups.days_tracked_in_month ?? ctx.days_tracked_in_month ?? 9);
  const endDate = rollups.week_end_date || rollups.week_ending_friday || ctx.week_ending_friday || metrics.effective_data_date;

  return {
    mode: "sunday_monthly",
    monthKey,
    endDate,
    daysTracked,
    rows,
    top3: rows.slice(0, 3),
    bottom3: [...rows].sort((a, b) => a.mtdCumulative - b.mtdCumulative || a.mtdMean - b.mtdMean).slice(0, 3),
    topClimber,
    sisSorted: [...rows].sort((a, b) => b.mtdSecondaryCumulative - a.mtdSecondaryCumulative),
    zoneRows,
    topZone: zoneRows[0],
    bottomZone: zoneRows[zoneRows.length - 1]
  };
}

function buildGovernanceWeekendTableHtml(rollup) {
  const isWeekly = rollup.mode === "saturday_weekly";
  const headerTitle = isWeekly
    ? `WEEKLY GOVERNANCE CHART-TOPPERS LEDGER (${rollup.isoWeek} | ${rollup.startDate} to ${rollup.endDate} | ${rollup.daysTracked} Sessions)`
    : `MONTH-TO-DATE CUMULATIVE GOVERNANCE LEDGER (${rollup.monthKey} | Through ${rollup.endDate} | ${rollup.daysTracked} Sessions)`;

  const headers = isWeekly
    ? ["Rank", "Jurisdiction", "Zone", "Weekly Avg PSI", "Weekly Cum. PSI", "Weekly Net Δ", "Fri Close", "Avg SIS", "Key Weekly Policy Action"]
    : ["Rank", "Jurisdiction", "Zone", "MTD Cum. PSI", "MTD Avg PSI", "MTD Net Δ", "Fri Close", "MTD Cum. SIS", "Key MTD Policy Action"];

  const rowsHtml = rollup.rows
    .map((r, idx) => {
      const rank = idx + 1;
      const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
      const netVal = isWeekly ? r.weeklyNetDelta : r.mtdNetDelta;
      const deltaColor = netVal > 0 ? "#15803d" : netVal < 0 ? "#b91c1c" : "#475569";
      const headlineText = r.headline || "Baseline institutional continuity maintained";

      if (isWeekly) {
        return `<tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
  <td style="padding:8px 10px;font-weight:700;color:#0f172a;">#${rank}</td>
  <td style="padding:8px 10px;font-weight:600;color:#0f172a;">${r.entity}</td>
  <td style="padding:8px 10px;color:#475569;">${r.zone}</td>
  <td style="padding:8px 10px;font-weight:700;color:#0f172a;">${formatNum(r.weeklyMean)}</td>
  <td style="padding:8px 10px;color:#334155;">${formatNum(r.weeklyCumulative, 1)}</td>
  <td style="padding:8px 10px;font-weight:600;color:${deltaColor};">${formatDelta(r.weeklyNetDelta)}</td>
  <td style="padding:8px 10px;color:#334155;">${formatNum(r.fridayScore, 1)}</td>
  <td style="padding:8px 10px;color:#334155;">${formatNum(r.secondaryMean)}</td>
  <td style="padding:8px 10px;color:#334155;font-size:12px;">${headlineText}</td>
</tr>`;
      }

      return `<tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
  <td style="padding:8px 10px;font-weight:700;color:#0f172a;">#${rank}</td>
  <td style="padding:8px 10px;font-weight:600;color:#0f172a;">${r.entity}</td>
  <td style="padding:8px 10px;color:#475569;">${r.zone}</td>
  <td style="padding:8px 10px;font-weight:700;color:#0f172a;">${formatNum(r.mtdCumulative, 1)}</td>
  <td style="padding:8px 10px;color:#334155;">${formatNum(r.mtdMean)}</td>
  <td style="padding:8px 10px;font-weight:600;color:${deltaColor};">${formatDelta(r.mtdNetDelta)}</td>
  <td style="padding:8px 10px;color:#334155;">${formatNum(r.fridayScore, 1)}</td>
  <td style="padding:8px 10px;color:#334155;">${formatNum(r.mtdSecondaryCumulative, 1)}</td>
  <td style="padding:8px 10px;color:#334155;font-size:12px;">${headlineText}</td>
</tr>`;
    })
    .join("\n");

  return `<div style="margin: 20px 0 24px; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff;">
  <div style="padding: 12px 14px; background: #0f172a; color: #ffffff; font-size: 13px; font-weight: 700; letter-spacing: 0.4px;">
    ${headerTitle}
  </div>
  <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
    <thead>
      <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #0f172a;">
        ${headers.map((h) => `<th style="padding: 9px 10px; font-weight: 700;">${h}</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</div>`;
}

function buildGovernanceDraft({ metrics, selection, runDateStr, effectiveDataDate, govImagesMap }) {
  const mainDomain = "https://www.diplomantimes.com";
  const subDomain = "https://governancescore.diplomantimes.com";
  const terminalUrl = `${subDomain}/p/daily-macro-intelligence-terminal.html`;
  const trackerUrl = `${subDomain}/p/daily-policy-tracker.html`;

  const weekend = getWeekendRollupBlock(metrics, selection, runDateStr);

  // =========================================================================
  // WEEKEND DISPATCHES (SATURDAY WEEKLY SUMMARY / SUNDAY MONTHLY CUMULATIVE)
  // =========================================================================
  if (weekend) {
    const isWeekly = weekend.mode === "saturday_weekly";
    const [first, second, third] = weekend.top3;
    const [low1, low2, low3] = weekend.bottom3;
    const climber = weekend.topClimber;
    const sisTop = weekend.sisSorted[0];
    const sisLow = weekend.sisSorted[weekend.sisSorted.length - 1];
    const zSummary = weekend.zoneRows
      .map((z) =>
        isWeekly
          ? `${z.zone} (${formatNum(z.primaryMean)} avg PSI)`
          : `${z.zone} (${formatNum(z.meanCumulative, 1)} avg cum. / ${formatNum(z.primaryMean)} mean PSI)`
      )
      .join(", ");

    // Always feature the #1 chart-topper (e.g. Lagos) so the image matches the #1 ranked state
    const spotlightEntity = first && first.entity ? first.entity : climber.entity;
    const featuredImage = buildFeaturedImage(spotlightEntity, govImagesMap, mainDomain);

    if (isWeekly) {
      // MAIN DOMAIN: Executive / Winner Framing (slug starts with "lagos-clinches-...")
      const mainTitle = `${first.entity} Clinches ${weekend.isoWeek} Governance Crown (${formatNum(first.weeklyMean)} Avg PSI) on Weekly Chart-Toppers Table`;
      const mainSummary = `${getExecutiveTitle(first.entity)} anchors ${first.entity}'s five-session lead (${formatNum(first.weeklyCumulative, 1)} cumulative points) ahead of ${second.entity} and ${third.entity}, while ${climber.entity} posts the sharpest weekly surge (${formatDelta(climber.weeklyNetDelta)} PSI).`;

      const mainLead = `Across the five-session ${weekend.isoWeek} cycle (${weekend.startDate} to ${weekend.endDate}), ${first.entity} (${getExecutiveTitle(first.entity)}) finished at the top of the 37-jurisdiction Governance Score table with an ${formatNum(first.weeklyMean)} weekly PSI average (${formatNum(first.weeklyCumulative, 1)} cumulative points, ${formatDelta(first.weeklyNetDelta)} weekly net), edging ${second.entity} (${getExecutiveTitle(second.entity)}, ${formatNum(second.weeklyMean)} avg PSI) and ${third.entity} (${getExecutiveTitle(third.entity)}, ${formatNum(third.weeklyMean)} avg PSI).`;

      const mainBody = [
        `On the Monday-through-Friday chart-toppers leaderboard, ${first.entity} held first place on the back of ${first.headline || "sustained executive execution"}, while ${second.entity} (${formatNum(second.weeklyCumulative, 1)} weekly cumulative, ${formatDelta(second.weeklyNetDelta)} weekly net) and ${third.entity} (${formatNum(third.weeklyCumulative, 1)} weekly cumulative, ${formatDelta(third.weeklyNetDelta)} weekly net) completed the top three. ${climber.entity} (${getExecutiveTitle(climber.entity)}) posted the sharpest net weekly climb at ${formatDelta(climber.weeklyNetDelta)} PSI across the five sessions to close Friday at ${formatNum(climber.fridayScore, 1)} PSI (${formatNum(climber.weeklyMean)} weekly average).`,
        `Across the weekly State Instability Score watch, average instability readings stood at ${formatNum(sisTop.secondaryMean)} SIS in ${sisTop.entity} and ${formatNum(sisLow.secondaryMean)} SIS in ${sisLow.entity}, indicating contained security-and-disruption pressure across the federation during ${weekend.isoWeek}.`,
        `Lower-ranked administrations on the ${weekend.isoWeek} five-session average table include ${low1.entity} (${formatNum(low1.weeklyMean)} avg PSI, ${formatDelta(low1.weeklyNetDelta)} weekly net), ${low2.entity} (${formatNum(low2.weeklyMean)} avg PSI, ${formatDelta(low2.weeklyNetDelta)} weekly net), and ${low3.entity} (${formatNum(low3.weeklyMean)} avg PSI, ${formatDelta(low3.weeklyNetDelta)} weekly net), highlighting the weekly gap between active project delivery and baseline continuity.`,
        `Geopolitical zone weekly averages rank ${zSummary} across all 37 jurisdictions. Inspect the full Monday–Friday chart-toppers ledger on <a href="${subDomain}/">Diploman Governance Score</a>.`
      ];

      // SUBDOMAIN: Zonal & 37-State Data Ledger Framing (slug starts with "37-jurisdiction-mon-fri-...")
      const subTitle = `37-Jurisdiction Mon–Fri PSI Ledger (${weekend.isoWeek}, ${weekend.startDate}–${weekend.endDate}): ${weekend.topZone.zone} Leads Zonal Weekly Chart-Toppers`;
      const subSummary = `Complete ${weekend.daysTracked}-session dataset for ${weekend.isoWeek}: ${weekend.topZone.zone} leads geopolitical zones (${formatNum(weekend.topZone.primaryMean)} avg PSI) while ${first.entity} (${formatNum(first.weeklyMean)}) and ${second.entity} (${formatNum(second.weeklyMean)}) pace the 37-jurisdiction table.`;
      const subLead = `Compiled from ${weekend.daysTracked} consecutive tracking sessions (${weekend.startDate} through ${weekend.endDate}), the <a href="${subDomain}/">Diploman Governance Score</a> ${weekend.isoWeek} ledger records ${weekend.topZone.zone} as the highest-performing geopolitical zone at ${formatNum(weekend.topZone.primaryMean)} average PSI, with ${first.entity} (${formatNum(first.weeklyMean)} avg PSI / ${formatNum(first.weeklyCumulative, 1)} cumulative), ${second.entity} (${formatNum(second.weeklyMean)}), and ${third.entity} (${formatNum(third.weeklyMean)}) topping the national standings.`;
      const subBody = [
        `Telemetry logged in the <a href="${terminalUrl}">Daily Macro Intelligence Terminal</a> shows ${climber.entity} (${getExecutiveTitle(climber.entity)}) recording the cycle's widest positive swing at ${formatDelta(climber.weeklyNetDelta)} PSI to close Friday at ${formatNum(climber.fridayScore, 1)} PSI, contrasting with lower-tier readings in ${low1.entity} (${formatNum(low1.weeklyMean)}) and ${low2.entity} (${formatNum(low2.weeklyMean)}).`,
        `Cross-referenced against the <a href="${trackerUrl}">Daily Policy Tracker</a>, five-day State Instability Score averages ranged from ${formatNum(sisLow.secondaryMean)} SIS (${sisLow.entity}) to ${formatNum(sisTop.secondaryMean)} SIS (${sisTop.entity}). The complete 37-jurisdiction ${weekend.isoWeek} dataset is tabulated below.`
      ];

      return {
        cadenceMode: "weekend_weekly_summary",
        isoWeek: weekend.isoWeek,
        monthKey: metrics.month_key || String(runDateStr).slice(0, 7),
        spotlightEntity,
        mainPost: {
          title: mainTitle,
          summary: mainSummary,
          lead_narrative: mainLead,
          story_body: mainBody,
          labels: ["News Report", "Diploman Times", "Governance Score", "Weekly Chart Toppers", weekend.isoWeek, spotlightEntity],
          featured_image: featuredImage,
          social_excerpt: `${mainTitle}\n\n${mainSummary}\n\nRead the full 37-jurisdiction brief: ${mainDomain}`
        },
        subdomainPost: {
          title: subTitle,
          summary: subSummary,
          lead_narrative: subLead,
          story_body: subBody,
          table_html: buildGovernanceWeekendTableHtml(weekend),
          labels: ["Governance Score", "Diploman Governance Score", "Weekly Chart Toppers", weekend.isoWeek, spotlightEntity],
          featured_image: { ...featuredImage, target_url: `${subDomain}/` },
          social_excerpt: `${subTitle}\n\n${subSummary}\n\nRead the full 37-jurisdiction brief: ${subDomain}`
        }
      };
    }

    // Sunday Month-to-Date Cumulative Summary
    // MAIN DOMAIN: Winner & Margin Narrative Framing
    const mainTitle = `${first.entity} Opens ${formatNum(first.mtdCumulative - second.mtdCumulative, 1)}-Point Cushion in ${weekend.monthKey} Governance Chart-Toppers (${formatNum(first.mtdCumulative, 1)} Cum. PSI)`;
    const mainSummary = `${getExecutiveTitle(first.entity)} paces ${first.entity} through ${weekend.daysTracked} active ${weekend.monthKey} sessions ahead of ${second.entity} (${formatNum(second.mtdCumulative, 1)}) and ${third.entity} (${formatNum(third.mtdCumulative, 1)}), as ${climber.entity} climbs ${formatDelta(climber.mtdNetDelta)} PSI.`;

    const mainLead = `Across ${weekend.daysTracked} active governance sessions in ${weekend.monthKey} (through ${weekend.endDate}), ${first.entity} (${getExecutiveTitle(first.entity)}) leads the cumulative Governance Score table with ${formatNum(first.mtdCumulative, 1)} total PSI points (${formatNum(first.mtdMean)} daily mean, ${formatDelta(first.mtdNetDelta)} MTD net), ahead of ${second.entity} (${getExecutiveTitle(second.entity)}, ${formatNum(second.mtdCumulative, 1)} cumulative) and ${third.entity} (${getExecutiveTitle(third.entity)}, ${formatNum(third.mtdCumulative, 1)} cumulative).`;

    const mainBody = [
      `On the ${weekend.monthKey} cumulative leaderboard, ${first.entity} maintained a ${formatNum(first.mtdCumulative - second.mtdCumulative, 1)}-point cushion over second-place ${second.entity} (${formatNum(second.mtdMean)} mean PSI) and ${third.entity} (${formatNum(third.mtdMean)} mean PSI). ${climber.entity} (${getExecutiveTitle(climber.entity)}) registered the sharpest month-to-date net surge at ${formatDelta(climber.mtdNetDelta)} PSI across the ${weekend.daysTracked} sessions, climbing to ${formatNum(climber.mtdCumulative, 1)} cumulative points.`,
      `On the month-to-date State Instability Score watch, cumulative instability stood at ${formatNum(sisTop.mtdSecondaryCumulative, 1)} SIS (${formatNum(sisTop.mtdSecondaryMean)} daily mean) in ${sisTop.entity} versus ${formatNum(sisLow.mtdSecondaryCumulative, 1)} SIS in ${sisLow.entity}.`,
      `Trailing jurisdictions on the ${weekend.monthKey} cumulative table include ${low1.entity} (${formatNum(low1.mtdCumulative, 1)} cumulative PSI, ${formatNum(low1.mtdMean)} mean), ${low2.entity} (${formatNum(low2.mtdCumulative, 1)} cumulative PSI, ${formatNum(low2.mtdMean)} mean), and ${low3.entity} (${formatNum(low3.mtdCumulative, 1)} cumulative PSI, ${formatNum(low3.mtdMean)} mean).`,
      `Geopolitical zone month-to-date averages rank ${zSummary} across all 37 jurisdictions. Full cumulative ledgers are archived on <a href="${subDomain}/">Diploman Governance Score</a>.`
    ];

    // SUBDOMAIN: Cumulative Audit & Full Matrix Framing
    const subTitle = `37-State ${weekend.monthKey} Cumulative Matrix (${weekend.daysTracked} Sessions Through ${weekend.endDate}): Full MTD Governance Chart-Toppers`;
    const subSummary = `Month-to-date audit across ${weekend.daysTracked} sessions: ${weekend.topZone.zone} tops zonal averages (${formatNum(weekend.topZone.primaryMean)} mean PSI), while ${first.entity} (${formatNum(first.mtdCumulative, 1)} cum. PSI) leads the 37-state cumulative table.`;
    const subLead = `Aggregating ${weekend.daysTracked} tracked operational sessions in ${weekend.monthKey} through ${weekend.endDate}, the <a href="${subDomain}/">Diploman Governance Score</a> cumulative matrix places ${weekend.topZone.zone} first among geopolitical zones (${formatNum(weekend.topZone.meanCumulative, 1)} avg cumulative PSI) and ranks ${first.entity} (${formatNum(first.mtdCumulative, 1)} cum. PSI), ${second.entity} (${formatNum(second.mtdCumulative, 1)}), and ${third.entity} (${formatNum(third.mtdCumulative, 1)}) atop the national table.`;
    const subBody = [
      `Session-over-session telemetry in the <a href="${terminalUrl}">Daily Macro Intelligence Terminal</a> highlights ${climber.entity} (${getExecutiveTitle(climber.entity)}) with the largest cumulative net gain (${formatDelta(climber.mtdNetDelta)} PSI), whereas ${low1.entity} (${formatNum(low1.mtdCumulative, 1)} cum. PSI) and ${low2.entity} (${formatNum(low2.mtdCumulative, 1)} cum. PSI) anchor the lower bound.`,
      `On the <a href="${trackerUrl}">Daily Policy Tracker</a>, cumulative State Instability Score totals span from ${formatNum(sisLow.mtdSecondaryCumulative, 1)} SIS (${sisLow.entity}) to ${formatNum(sisTop.mtdSecondaryCumulative, 1)} SIS (${sisTop.entity}). Inspect the full 37-jurisdiction cumulative matrix below.`
    ];

    return {
      cadenceMode: "weekend_monthly_cumulative",
      isoWeek: metrics.iso_week || getIsoWeekInfo(effectiveDataDate).isoWeekStr,
      monthKey: weekend.monthKey,
      spotlightEntity,
      mainPost: {
        title: mainTitle,
        summary: mainSummary,
        lead_narrative: mainLead,
        story_body: mainBody,
        labels: ["News Report", "Diploman Times", "Governance Score", "Monthly Chart Toppers", weekend.monthKey, spotlightEntity],
        featured_image: featuredImage,
        social_excerpt: `${mainTitle}\n\n${mainSummary}\n\nRead the full 37-jurisdiction brief: ${mainDomain}`
      },
      subdomainPost: {
        title: subTitle,
        summary: subSummary,
        lead_narrative: subLead,
        story_body: subBody,
        table_html: buildGovernanceWeekendTableHtml(weekend),
        labels: ["Governance Score", "Diploman Governance Score", "Monthly Chart Toppers", weekend.monthKey, spotlightEntity],
        featured_image: { ...featuredImage, target_url: `${subDomain}/` },
        social_excerpt: `${subTitle}\n\n${subSummary}\n\nRead the full 37-jurisdiction brief: ${subDomain}`
      }
    };
  }

  // =========================================================================
  // WEEKDAY (MONDAY-FRIDAY) DAILY GOVERNANCE DISPATCH
  // =========================================================================
  const jurisdictions = Array.isArray(metrics?.jurisdictions) ? metrics.jurisdictions : [];
  const sortedPsi = [...jurisdictions].sort((a, b) => Number(b.PSI || 0) - Number(a.PSI || 0));
  const sortedDelta = [...jurisdictions].sort((a, b) => Number(b.PSI_delta || 0) - Number(a.PSI_delta || 0));
  const top1 = sortedPsi[0] || { entity: "Lagos", zone: "SW", PSI: 6.0, PSI_delta: 0, SIS: 2.2, headline: "" };
  const top2 = sortedPsi[1] || top1;
  const top3 = sortedPsi[2] || top1;
  const mover = sortedDelta[0] || top1;
  const spotlight = top1;
  const featuredImage = buildFeaturedImage(spotlight.entity, govImagesMap, mainDomain);

  // MAIN DOMAIN: Executive Action & Leader Framing
  const mainTitle = `${top1.entity} Leads ${effectiveDataDate} Executive Standings (${formatNum(top1.PSI, 1)} PSI) as ${mover.entity} Moves ${formatDelta(mover.PSI_delta)}`;
  const mainSummary = `${getExecutiveTitle(top1.entity)} paces ${top1.entity} to first place on ${effectiveDataDate} ahead of ${top2.entity} (${formatNum(top2.PSI, 1)} PSI) and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI).`;
  const mainLead = `In the ${effectiveDataDate} <a href="${subDomain}/">Diploman Governance Score</a> index, ${top1.entity} (${getExecutiveTitle(top1.entity)}) leads the 37-jurisdiction table at ${formatNum(top1.PSI, 1)} PSI (${formatDelta(top1.PSI_delta)}), ahead of ${top2.entity} (${formatNum(top2.PSI, 1)} PSI) and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI).`;
  const mainBody = [
    `${top1.entity} anchored the session as ${top1.headline || "policy implementation sustained top-tier momentum"}, while ${mover.entity} (${getExecutiveTitle(mover.entity)}) recorded the day's sharpest net movement at ${formatDelta(mover.PSI_delta)} PSI.`,
    `Full 37-jurisdiction daily metrics and institutional trackers are archived on <a href="${subDomain}/">Diploman Governance Score</a>.`
  ];

  // SUBDOMAIN: Daily 37-Jurisdiction Telemetry Ledger Framing
  const subTitle = `37-Jurisdiction Daily PSI & SIS Telemetry (${effectiveDataDate}): ${top1.entity} (${formatNum(top1.PSI, 1)}) Tops Governance Ledger`;
  const subSummary = `Daily 37-state index readout for ${effectiveDataDate}: ${top1.entity} (${formatNum(top1.PSI, 1)} PSI), ${top2.entity} (${formatNum(top2.PSI, 1)} PSI), and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI) lead session standings.`;
  const subLead = `Daily session telemetry on <a href="${subDomain}/">Diploman Governance Score</a> for ${effectiveDataDate} logs ${top1.entity} (${formatNum(top1.PSI, 1)} PSI, ${formatDelta(top1.PSI_delta)}) at rank #1 across 37 tracked jurisdictions, followed by ${top2.entity} (${formatNum(top2.PSI, 1)} PSI) and ${top3.entity} (${formatNum(top3.PSI, 1)} PSI).`;
  const subBody = [
    `Session delta tracking in the <a href="${terminalUrl}">Daily Macro Intelligence Terminal</a> flags ${mover.entity} (${getExecutiveTitle(mover.entity)}) with the largest daily net shift at ${formatDelta(mover.PSI_delta)} PSI, while ${top1.entity} recorded ${top1.headline || "sustained policy delivery"}.`,
    `Review the complete 37-jurisdiction PSI, daily delta, and State Instability Score (SIS) ledger for ${effectiveDataDate} below.`
  ];

  const tableRows = sortedPsi
    .map(
      (r, idx) => `<tr style="background:${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};border-bottom:1px solid #e2e8f0;">
  <td style="padding:8px 10px;font-weight:700;">#${idx + 1}</td>
  <td style="padding:8px 10px;font-weight:600;">${r.entity}</td>
  <td style="padding:8px 10px;">${r.zone || "N/A"}</td>
  <td style="padding:8px 10px;font-weight:700;">${formatNum(r.PSI, 1)}</td>
  <td style="padding:8px 10px;">${formatDelta(r.PSI_delta)}</td>
  <td style="padding:8px 10px;">${formatNum(r.SIS, 1)}</td>
  <td style="padding:8px 10px;font-size:12px;">${r.headline || "Baseline continuity"}</td>
</tr>`
    )
    .join("\n");

  const tableHtml = `<div style="margin:20px 0 24px;overflow-x:auto;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;">
  <div style="padding:12px 14px;background:#0f172a;color:#ffffff;font-size:13px;font-weight:700;">DAILY GOVERNANCE SCORE LEDGER (${effectiveDataDate})</div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;text-align:left;">
    <thead><tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;">
      <th style="padding:9px 10px;">Rank</th><th style="padding:9px 10px;">Jurisdiction</th><th style="padding:9px 10px;">Zone</th><th style="padding:9px 10px;">PSI</th><th style="padding:9px 10px;">Δ</th><th style="padding:9px 10px;">SIS</th><th style="padding:9px 10px;">Key Action</th>
    </tr></thead>
    <tbody>${tableRows}</tbody>
  </table>
</div>`;

  return {
    cadenceMode: "daily_weekday",
    isoWeek: metrics.iso_week || getIsoWeekInfo(effectiveDataDate).isoWeekStr,
    monthKey: metrics.month_key || String(effectiveDataDate).slice(0, 7),
    spotlightEntity: spotlight.entity,
    mainPost: {
      title: mainTitle,
      summary: mainSummary,
      lead_narrative: mainLead,
      story_body: mainBody,
      labels: ["News Report", "Diploman Times", "Governance Score", effectiveDataDate, spotlight.entity],
      featured_image: featuredImage,
      social_excerpt: `${mainTitle}\n\n${mainSummary}\n\nRead the full brief: ${mainDomain}`
    },
    subdomainPost: {
      title: subTitle,
      summary: subSummary,
      lead_narrative: subLead,
      story_body: subBody,
      table_html: tableHtml,
      labels: ["Governance Score", "Diploman Governance Score", effectiveDataDate, spotlight.entity],
      featured_image: { ...featuredImage, target_url: `${subDomain}/` },
      social_excerpt: `${subTitle}\n\n${subSummary}\n\nRead the full ledger: ${subDomain}`
    }
  };
}

function upsertQueueItem(queuePath, newItem, vertical) {
  const existing = readJson(queuePath, {
    schema_version: "1.0.0",
    updated_at_utc: new Date().toISOString(),
    newsReports: []
  });

  const existingItems = Array.isArray(existing.newsReports)
    ? existing.newsReports
    : Array.isArray(existing.items)
      ? existing.items
      : [];

  const filtered = existingItems.filter((item) => item.id !== newItem.id);
  filtered.push(newItem);

  const updated = {
    schema_version: existing.schema_version || "1.0.0",
    updated_at_utc: new Date().toISOString(),
    newsReports: filtered
  };
  writeJson(queuePath, updated);
  console.log(`[queue_scored_brief] Upserted ${newItem.id} into ${queuePath} (total items: ${filtered.length}, vertical: ${vertical})`);
}

function main() {
  const args = parseArgs(process.argv);
  const rootDir = process.cwd();
  const vertical = String(args.vertical || "governancescore").toLowerCase();
  const metricsPath = path.resolve(rootDir, args.metrics || `state/${vertical}/daily_metrics_summary.json`);
  const selectionPath = path.resolve(rootDir, args.selection || `state/${vertical}/latest_selection.json`);
  const mainQueuePath = path.resolve(rootDir, args["main-queue"] || args.queue || "news-queue.json");
  const subQueuePath = path.resolve(rootDir, args["subdomain-queue"] || "subdomain-queue.json");

  const metrics = readJson(metricsPath);
  if (!metrics) {
    throw new Error(`Metrics file not found at ${metricsPath}`);
  }
  const selection = readJson(selectionPath, {});
  const nowIso = new Date().toISOString();

  const runDateStr = args["run-date"] || selection.run_date_utc || metrics.run_date_utc || nowIso.slice(0, 10);
  const effectiveDataDate = selection.effective_data_date || metrics.effective_data_date || runDateStr;

  if (vertical === "governancescore") {
    const govImagesMap = getGovernorsImageMap(rootDir);
    const draft = buildGovernanceDraft({
      metrics,
      selection,
      runDateStr,
      effectiveDataDate,
      govImagesMap
    });

    const selectedAngleId = String(selection.selected_angle_id || "");
    const selectedAngleName = selection.angle_name || selection.selected_angle_name || "";
    const angleFamily = selection.family || selection.angle_family || "";
    const openingClass = selection.opening_class || "";
    const weekendContext = selection.weekend_summary_context || {
      summary_type: draft.cadenceMode === "weekend_weekly_summary" ? "weekly_ending_friday" : "monthly_cumulative_mtd",
      iso_week: draft.isoWeek,
      week_start_date: metrics?.weekend_rollups?.week_start_date || effectiveDataDate,
      week_ending_friday: metrics?.weekend_rollups?.week_end_date || effectiveDataDate,
      days_tracked_in_week: metrics?.weekend_rollups?.days_tracked_in_week || 5,
      month_key: draft.monthKey,
      days_tracked_in_month: metrics?.weekend_rollups?.days_tracked_in_month || 9
    };

    const mainItem = {
      type: "scored_brief",
      id: `scored-gov-${runDateStr}`,
      run_date_utc: runDateStr,
      effective_data_date: effectiveDataDate,
      cadence_mode: draft.cadenceMode,
      iso_week: draft.isoWeek,
      month_key: draft.monthKey,
      status: "queued",
      published: false,
      published_at_utc: null,
      published_url: null,
      publish_after_utc: `${runDateStr}T10:00:00.000Z`,
      publish_window_utc: "10:00-10:59 UTC",
      publish_window_wat: "11:00-11:59 WAT",
      prepared_at_utc: nowIso,
      queued_at_utc: nowIso,
      target_url: "https://www.diplomantimes.com",
      vertical: "governancescore",
      source_domain: "https://governancescore.diplomantimes.com/",
      weekend_summary_context: weekendContext,
      selected_angle_id: selectedAngleId,
      selected_angle_name: selectedAngleName,
      family: angleFamily,
      opening_class: openingClass,
      state: draft.spotlightEntity,
      executive: getExecutiveTitle(draft.spotlightEntity),
      title: draft.mainPost.title,
      summary: draft.mainPost.summary,
      lead_narrative: draft.mainPost.lead_narrative,
      story_body: draft.mainPost.story_body,
      labels: draft.mainPost.labels,
      featured_image: draft.mainPost.featured_image,
      social_excerpt: draft.mainPost.social_excerpt
    };

    const subItem = {
      type: "subdomain_dispatch",
      id: `sub-gov-${runDateStr}`,
      run_date_utc: runDateStr,
      effective_data_date: effectiveDataDate,
      cadence_mode: draft.cadenceMode,
      iso_week: draft.isoWeek,
      month_key: draft.monthKey,
      status: "queued",
      published: false,
      published_at_utc: null,
      published_url: null,
      publish_after_utc: `${runDateStr}T07:00:00.000Z`,
      publish_window_utc: "07:00-07:59 UTC",
      publish_window_wat: "08:00-08:59 WAT",
      prepared_at_utc: nowIso,
      queued_at_utc: nowIso,
      target_url: "https://governancescore.diplomantimes.com",
      target_portal: "subdomain",
      subdomain_domain: "https://governancescore.diplomantimes.com",
      vertical: "governancescore",
      source_domain: "https://governancescore.diplomantimes.com/",
      weekend_summary_context: weekendContext,
      selected_angle_id: selectedAngleId,
      selected_angle_name: selectedAngleName,
      family: angleFamily,
      opening_class: openingClass,
      state: draft.spotlightEntity,
      executive: getExecutiveTitle(draft.spotlightEntity),
      title: draft.subdomainPost.title,
      summary: draft.subdomainPost.summary,
      lead_narrative: draft.subdomainPost.lead_narrative,
      story_body: draft.subdomainPost.story_body,
      table_html: draft.subdomainPost.table_html,
      labels: draft.subdomainPost.labels,
      featured_image: draft.subdomainPost.featured_image,
      social_excerpt: draft.subdomainPost.social_excerpt
    };

    upsertQueueItem(mainQueuePath, mainItem, vertical);
    upsertQueueItem(subQueuePath, subItem, vertical);
  }
}

main();
