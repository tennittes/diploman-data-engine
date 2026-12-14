/**
 * Diploman Times Capital & Expenditure Engine V2.0 (COFOG Standardized)
 * Automated Budget Analysis Publisher for Blogger REST API v3
 * Pulls Governor featured portrait dynamically from governors-registry.json
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const BUDGET_FILE = path.join(ROOT_DIR, 'budget-analysis.json');
const GOVERNORS_FILE = path.join(ROOT_DIR, 'governors-registry.json');
const QUEUE_FILE = path.join(ROOT_DIR, 'budget-news-queue.json');
const TERMINAL_BASE_URL = 'https://governancescore.diplomantimes.com/p/periodic-budget-analysis.html';

const ALL_COFOG_SECTORS = [
  'General Public Services',
  'Defense',
  'Public Order & Safety',
  'Economic Affairs',
  'Environmental Protection',
  'Housing & Community Amenities',
  'Health',
  'Recreation, Culture & Religion',
  'Education',
  'Social Protection'
];

const VALID_RELEASE_TYPES = ['Annual Budget', 'Supplementary Budget'];

const SECTOR_COLORS = {
  'General Public Services': '#193731',
  'Defense': '#475569',
  'Public Order & Safety': '#b91c1c',
  'Economic Affairs': '#0284c7',
  'Environmental Protection': '#059669',
  'Housing & Community Amenities': '#7c3aed',
  'Health': '#db2777',
  'Recreation, Culture & Religion': '#d97706',
  'Education': '#16a34a',
  'Social Protection': '#ea580c'
};

function normalizeSlug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+state$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildCompositeKey(entry) {
  const jur = normalizeSlug(entry.jurisdiction);
  const type = normalizeSlug(entry.releaseType);
  const date = String(entry.releaseDate).trim();
  return `${jur}_${type}_${date}`;
}

function resolveGovernorRecord(jurisdiction, governorsRegistry) {
  if (!governorsRegistry || typeof governorsRegistry !== 'object') return null;

  const cleanTarget = String(jurisdiction || '')
    .replace(/\s+state$/i, '')
    .trim()
    .toLowerCase();

  const matchedKey = Object.keys(governorsRegistry).find(
    (key) => key.trim().toLowerCase() === cleanTarget
  );

  return matchedKey ? governorsRegistry[matchedKey] : null;
}

function validateV2Schema(entry, index) {
  const label = entry && entry.jurisdiction ? entry.jurisdiction : `Entry #${index}`;

  if (!entry || typeof entry !== 'object') {
    throw new Error(`${label}: Invalid object.`);
  }
  if (!entry.jurisdiction || typeof entry.jurisdiction !== 'string') {
    throw new Error(`${label}: Missing required "jurisdiction" string.`);
  }
  if (!VALID_RELEASE_TYPES.includes(entry.releaseType)) {
    throw new Error(`${label}: "releaseType" must strictly be "Annual Budget" or "Supplementary Budget".`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entry.releaseDate || ''))) {
    throw new Error(`${label}: "releaseDate" must follow ISO format "YYYY-MM-DD".`);
  }
  if (typeof entry.totalCapitalPool !== 'number' || entry.totalCapitalPool <= 0) {
    throw new Error(`${label}: "totalCapitalPool" must be a positive raw Naira number.`);
  }
  if (!entry.macroSectorBreakdown || typeof entry.macroSectorBreakdown !== 'object') {
    throw new Error(`${label}: Missing "macroSectorBreakdown" object.`);
  }

  const sectorSum = ALL_COFOG_SECTORS.reduce((acc, sector) => {
    const val = Number(entry.macroSectorBreakdown[sector]);
    if (Number.isNaN(val) || val < 0) {
      throw new Error(`${label}: Invalid percentage for COFOG sector "${sector}".`);
    }
    return acc + val;
  }, 0);

  if (Math.round(sectorSum) !== 100) {
    throw new Error(`${label}: "macroSectorBreakdown" must total exactly 100% (currently ${sectorSum}%).`);
  }

  if (!Array.isArray(entry.lineItems) || entry.lineItems.length === 0) {
    throw new Error(`${label}: "lineItems" must contain at least 1 initiative.`);
  }
}

function formatNairaShort(amount) {
  const num = Number(amount) || 0;
  if (num >= 1e12) return `₦${(num / 1e12).toFixed(2)} Trillion`;
  if (num >= 1e9) return `₦${(num / 1e9).toFixed(2)} Billion`;
  if (num >= 1e6) return `₦${(num / 1e6).toFixed(2)} Million`;
  return `₦${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatNairaFull(amount) {
  const num = Number(amount) || 0;
  return `₦${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"');
}

async function getBloggerAccessToken() {
  const { BLOGGER_CLIENT_ID, BLOGGER_CLIENT_SECRET, BLOGGER_REFRESH_TOKEN } = process.env;
  if (!BLOGGER_CLIENT_ID || !BLOGGER_CLIENT_SECRET || !BLOGGER_REFRESH_TOKEN) {
    throw new Error('Missing Blogger OAuth credentials in environment variables.');
  }

  const params = new URLSearchParams({
    client_id: BLOGGER_CLIENT_ID,
    client_secret: BLOGGER_CLIENT_SECRET,
    refresh_token: BLOGGER_REFRESH_TOKEN,
    grant_type: 'refresh_token'
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OAuth token refresh failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return data.access_token;
}

function generateEditorialPayload(entry, governorRecord) {
  const jurisdiction = entry.jurisdiction;
  const stateShortName = jurisdiction.replace(/\s+State$/i, '').trim();
  const stateSlug = normalizeSlug(jurisdiction);
  const releaseType = entry.releaseType;
  const badge = entry.badge || 'Statutory Fiscal Release';
  const financialType = entry.financialType || 'Statutory Annual Budget';
  const releaseDate = entry.releaseDate;
  const totalPool = Number(entry.totalCapitalPool);
  const sourceDoc = entry.dataSourceUrl || 'Official State Legislative & Executive Release';
  const breakdown = entry.macroSectorBreakdown;
  const lineItems = entry.lineItems;

  // Featured image block (First <img> in post becomes Blogger's featured thumbnail)
  let featuredHeroHtml = '';
  if (governorRecord && governorRecord.src) {
    const execName = governorRecord.executive || '';
    const execTitle = governorRecord.title || 'Governor';
    const imgAlt = governorRecord.alt || `${jurisdiction} ${execTitle} ${execName}`;
    const imgAria = governorRecord.aria_label || `${jurisdiction} ${execTitle} ${execName} Governance Policy Intelligence`;

    featuredHeroHtml = `
  <div style="display: flex; align-items: center; gap: 14px; background-color: #ffffff; border: 1px solid #cbd5e1; border-left: 4px solid #193731; border-radius: 4px; padding: 12px 16px; margin-bottom: 16px;">
    <img src="${escapeHtml(governorRecord.src)}" alt="${escapeHtml(imgAlt)}" aria-label="${escapeHtml(imgAria)}" style="width: 72px; height: 72px; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1; flex-shrink: 0;" />
    <div>
      <div style="font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b;">
        ${escapeHtml(jurisdiction)} • Executive Fiscal Authority
      </div>
      <div style="font-size: 16px; font-weight: 900; color: #193731; margin: 2px 0;">
        ${escapeHtml(execTitle)} ${escapeHtml(execName)}
      </div>
      <div style="font-size: 11.5px; font-weight: 600; color: #475569;">
        ${escapeHtml(badge)} • Standardized UN COFOG Expenditure Audit
      </div>
    </div>
  </div>`;
  }

  // Sort active COFOG sectors descending by share
  const activeSectors = ALL_COFOG_SECTORS
    .map((sector) => {
      const pct = Number(breakdown[sector]) || 0;
      const amount = totalPool * (pct / 100);
      return { sector, pct, amount, color: SECTOR_COLORS[sector] || '#193731' };
    })
    .filter((s) => s.pct > 0)
    .sort((a, b) => b.pct - a.pct);

  const topSector = activeSectors[0];
  const secondSector = activeSectors[1] || null;
  const thirdSector = activeSectors[2] || null;

  let prioritySummary = `<strong>${escapeHtml(topSector.sector)}</strong> anchors the expenditure framework at <strong>${topSector.pct}% (${formatNairaShort(topSector.amount)})</strong>`;
  if (secondSector && thirdSector) {
    prioritySummary += `, followed by <strong>${escapeHtml(secondSector.sector)}</strong> at <strong>${secondSector.pct}% (${formatNairaShort(secondSector.amount)})</strong> and <strong>${escapeHtml(thirdSector.sector)}</strong> at <strong>${thirdSector.pct}% (${formatNairaShort(thirdSector.amount)})</strong>.`;
  } else if (secondSector) {
    prioritySummary += `, followed by <strong>${escapeHtml(secondSector.sector)}</strong> at <strong>${secondSector.pct}% (${formatNairaShort(secondSector.amount)})</strong>.`;
  } else {
    prioritySummary += `.`;
  }

  const itemizedTotal = lineItems.reduce((sum, item) => sum + (Number(item.budget) || 0), 0);
  const itemizedSharePct = totalPool > 0 ? ((itemizedTotal / totalPool) * 100).toFixed(1) : '0.0';

  const sectorRowsHtml = activeSectors
    .map(
      (s) => `
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #1e293b;">
          <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: ${s.color}; margin-right: 8px;"></span>
          ${escapeHtml(s.sector)}
        </td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 800; color: #193731;">${s.pct}%</td>
        <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #334155;">${formatNairaFull(s.amount)}</td>
      </tr>`
    )
    .join('');

  const lineItemsHtml = lineItems
    .map((item) => {
      const itemBudget = Number(item.budget) || 0;
      const itemBillions = itemBudget / 1e9;
      let projectedMetricHtml = '';

      if (item.metricMultiplier && itemBudget > 0) {
        const mult = item.metricMultiplier;
        const ratio = Number(mult.ratioPerBillion) || 0;
        const outputVal = Math.round(itemBillions * ratio);
        if (outputVal > 0) {
          projectedMetricHtml = `
            <div style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #193731; font-weight: 700;">
              Modeled Execution Capacity: <span style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 2px 8px; border-radius: 3px;">${outputVal.toLocaleString('en-US')} ${escapeHtml(mult.unit || '')} (${escapeHtml(mult.label || '')})</span>
            </div>`;
        }
      }

      return `
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid ${SECTOR_COLORS[item.sector] || '#193731'}; border-radius: 4px; padding: 14px 16px; margin-bottom: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px; margin-bottom: 6px;">
          <div>
            <span style="font-size: 10.5px; font-weight: 800; text-transform: uppercase; color: ${SECTOR_COLORS[item.sector] || '#193731'}; letter-spacing: 0.04em;">${escapeHtml(item.sector)} • ${escapeHtml(item.area || 'Statewide')}</span>
            <h4 style="margin: 2px 0 0 0; font-size: 15px; font-weight: 800; color: #193731;">${escapeHtml(item.title)}</h4>
          </div>
          <span style="background-color: #ffffff; border: 1px solid #cbd5e1; padding: 4px 10px; border-radius: 4px; font-size: 13px; font-weight: 900; color: #193731;">${formatNairaShort(itemBudget)}</span>
        </div>
        <p style="margin: 0; font-size: 13.5px; color: #475569; line-height: 1.55;">${escapeHtml(item.details || '')}</p>
        ${projectedMetricHtml}
      </div>`;
    })
    .join('');

  const terminalDeepLink = `${TERMINAL_BASE_URL}?state=${encodeURIComponent(stateSlug)}`;
  const title = `COFOG Fiscal Audit: ${jurisdiction} ${releaseType} (${formatNairaShort(totalPool)} Allocation Breakdown)`;

  const content = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; line-height: 1.65;">
  ${featuredHeroHtml}

  <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-top: 4px solid #193731; border-radius: 4px; padding: 16px 20px; margin-bottom: 20px;">
    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
      <span style="background-color: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase;">${escapeHtml(badge)}</span>
      <span style="font-size: 11.5px; font-weight: 700; color: #64748b; text-transform: uppercase;">Release Date: ${escapeHtml(releaseDate)} UTC</span>
    </div>
    <p style="margin: 0; font-size: 14.5px; color: #1e293b;">
      <strong>${escapeHtml(jurisdiction)}</strong> has approved a <strong>${formatNairaShort(totalPool)}</strong> (${formatNairaFull(totalPool)}) ${escapeHtml(financialType.toLowerCase())}. Under Diploman Times' Capital and Expenditure Engine V2.0 (UN COFOG Standardized), ${prioritySummary}
    </p>
  </div>

  <p style="margin: 0 0 16px 0; font-size: 14px; color: #334155;">
    Across ${activeSectors.length} active UN COFOG Level-1 functional divisions, the ${lineItems.length} flagship capital line items audited below account for <strong>${formatNairaShort(itemizedTotal)}</strong> (${itemizedSharePct}% of the total capital pool), establishing measurable execution benchmarks across ${escapeHtml(stateShortName)}.
  </p>

  <h3 style="color: #193731; font-size: 16px; font-weight: 900; text-transform: uppercase; border-bottom: 2px solid #193731; padding-bottom: 6px; margin: 24px 0 12px 0;">
    1. Standardized UN COFOG Functional Distribution
  </h3>
  <p style="margin: 0 0 12px 0; font-size: 13.5px; color: #475569;">
    Normalized 100% sectoral allocation across standardized United Nations COFOG classifications:
  </p>
  <div style="overflow-x: auto; margin-bottom: 22px;">
    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; border: 1px solid #e2e8f0;">
      <thead>
        <tr style="background-color: #193731; color: #ffffff; text-transform: uppercase; font-size: 11px;">
          <th style="padding: 10px 12px;">COFOG Functional Division</th>
          <th style="padding: 10px 12px;">Budget Share</th>
          <th style="padding: 10px 12px;">Statutory Allocation (NGN)</th>
        </tr>
      </thead>
      <tbody>
        ${sectorRowsHtml}
      </tbody>
    </table>
  </div>

  <h3 style="color: #193731; font-size: 16px; font-weight: 900; text-transform: uppercase; border-bottom: 2px solid #193731; padding-bottom: 6px; margin: 24px 0 12px 0;">
    2. Executive Bill of Approved Financial Approvals & Multipliers
  </h3>
  <p style="margin: 0 0 14px 0; font-size: 13.5px; color: #475569;">
    Itemized breakdown of approved statutory allocations and projected physical delivery outputs per billion Naira allocated:
  </p>
  ${lineItemsHtml}

  <div style="background-color: #193731; color: #ffffff; border-radius: 4px; padding: 18px 20px; margin: 26px 0;">
    <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #bbf7d0; margin-bottom: 4px;">
      INTERACTIVE POLICY SIMULATOR
    </div>
    <h4 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 900; color: #ffffff;">
      Model ${escapeHtml(stateShortName)} COFOG Reallocations Live
    </h4>
    <p style="margin: 0 0 14px 0; font-size: 13px; color: #e2e8f0; line-height: 1.5;">
      Adjust functional COFOG sliders to simulate how shifting capital between sectors alters physical infrastructure delivery in ${escapeHtml(jurisdiction)}.
    </p>
    <a href="${terminalDeepLink}" style="display: inline-block; background-color: #ffffff; color: #193731; font-weight: 900; font-size: 12px; text-transform: uppercase; text-decoration: none; padding: 10px 16px; border-radius: 4px;">
      Launch ${escapeHtml(stateShortName)} Fiscal Terminal →
    </a>
  </div>

  <p style="font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 20px;">
    <strong>Primary Source Documentation:</strong> ${escapeHtml(sourceDoc)}. Standardized and audited under Diploman Times Capital & Expenditure Engine V2.0.
  </p>
</div>`;

  const labels = [
    'Budget Analysis',
    'COFOG Audit',
    'Fiscal Intelligence',
    jurisdiction,
    releaseType
  ];

  return { title, content, labels };
}

async function publishToBlogger(blogId, accessToken, postPayload) {
  const endpoint = `https://www.googleapis.com/blogger/v3/blogs/${blogId}/posts/`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      kind: 'blogger#post',
      blog: { id: blogId },
      title: postPayload.title,
      content: postPayload.content,
      labels: postPayload.labels
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Blogger API publish error (${res.status}): ${errText}`);
  }

  return await res.json();
}

async function run() {
  if (!fs.existsSync(BUDGET_FILE)) {
    throw new Error(`Cannot find ${BUDGET_FILE}`);
  }

  const rawBudgetText = fs.readFileSync(BUDGET_FILE, 'utf8').replace(/,\s*([\]}])/g, '$1');
  const budgetEntries = JSON.parse(rawBudgetText);

  if (!Array.isArray(budgetEntries)) {
    throw new Error('budget-analysis.json must contain a top-level JSON array.');
  }

  budgetEntries.forEach((entry, idx) => validateV2Schema(entry, idx));

  let governorsRegistry = {};
  if (fs.existsSync(GOVERNORS_FILE)) {
    try {
      const rawGovText = fs.readFileSync(GOVERNORS_FILE, 'utf8').replace(/,\s*([\]}])/g, '$1');
      governorsRegistry = JSON.parse(rawGovText);
    } catch (err) {
      console.warn('Warning: Could not parse governors-registry.json:', err.message);
    }
  }

  let queue = [];
  if (fs.existsSync(QUEUE_FILE)) {
    try {
      queue = JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8'));
      if (!Array.isArray(queue)) queue = [];
    } catch {
      queue = [];
    }
  }

  const publishedKeys = new Set(
    queue.filter((q) => q.status === 'PUBLISHED').map((q) => q.compositeKey)
  );

  const pendingEntries = budgetEntries.filter(
    (entry) => !publishedKeys.has(buildCompositeKey(entry))
  );

  if (pendingEntries.length === 0) {
    console.log('No new budget releases to publish. Queue is up to date.');
    return;
  }

  const blogId = process.env.BLOGGER_BLOG_ID;
  if (!blogId) {
    throw new Error('BLOGGER_BLOG_ID secret is not set.');
  }

  const accessToken = await getBloggerAccessToken();

  for (const entry of pendingEntries) {
    const compositeKey = buildCompositeKey(entry);
    const governorRecord = resolveGovernorRecord(entry.jurisdiction, governorsRegistry);

    console.log(
      `Generating V2.0 COFOG editorial report for: ${compositeKey}` +
      (governorRecord ? ` (Governor: ${governorRecord.executive})` : ' (No governor image matched)')
    );

    const postPayload = generateEditorialPayload(entry, governorRecord);
    const publishedPost = await publishToBlogger(blogId, accessToken, postPayload);

    const queueRecord = {
      compositeKey,
      jurisdiction: entry.jurisdiction,
      releaseType: entry.releaseType,
      releaseDate: entry.releaseDate,
      totalCapitalPool: entry.totalCapitalPool,
      governor: governorRecord ? governorRecord.executive : null,
      status: 'PUBLISHED',
      bloggerPostId: publishedPost.id,
      publishedUrl: publishedPost.url,
      publishedAtUtc: new Date().toISOString()
    };

    const existingIndex = queue.findIndex((q) => q.compositeKey === compositeKey);
    if (existingIndex >= 0) {
      queue[existingIndex] = queueRecord;
    } else {
      queue.push(queueRecord);
    }

    console.log(`Published successfully: ${publishedPost.url}`);
  }

  fs.writeFileSync(QUEUE_FILE, JSON.stringify(queue, null, 2) + '\n', 'utf8');
}

run().catch((err) => {
  console.error('Budget publisher failed:', err);
  process.exit(1);
});
