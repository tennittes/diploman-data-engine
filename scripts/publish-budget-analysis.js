/**
 * Diploman Governance Score — Automated COFOG Budget Analysis Publisher
 * Detects new releases in budget-analysis.json, builds an institutional-grade
 * COFOG editorial brief, publishes via Blogger REST API v3, and updates budget-news-queue.json.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const BUDGET_FILE = path.join(ROOT_DIR, 'budget-analysis.json');
const QUEUE_FILE = path.join(ROOT_DIR, 'budget-news-queue.json');
const TERMINAL_BASE_URL = 'https://governancescore.diplomantimes.com/p/periodic-budget-analysis.html';

const ALL_COFOG_SECTORS = [
  'Economic Affairs',
  'Housing & Community Amenities',
  'Education',
  'Health',
  'General Public Services',
  'Social Protection',
  'Environmental Protection',
  'Public Order & Safety',
  'Recreation, Culture & Religion',
  'Defense'
];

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
  const type = normalizeSlug(entry.releaseType || 'annual-budget');
  const date = String(entry.releaseDate || 'undated').trim();
  return `${jur}_${type}_${date}`;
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

function generateEditorialPayload(entry) {
  const jurisdiction = entry.jurisdiction || 'Tracked Jurisdiction';
  const stateShortName = jurisdiction.replace(/\s+State$/i, '').trim();
  const stateSlug = normalizeSlug(jurisdiction);
  const releaseType = entry.releaseType || 'Annual Budget';
  const badge = entry.badge || 'Statutory Fiscal Release';
  const financialType = entry.financialType || 'Statutory Annual Budget';
  const releaseDate = entry.releaseDate || new Date().toISOString().slice(0, 10);
  const totalPool = Number(entry.totalCapitalPool) || 0;
  const prevPool = Number(entry.previousYearBudget) || 0;
  const sourceDoc = entry.dataSourceUrl || 'Official State Legislative & Executive Release';
  const breakdown = entry.macroSectorBreakdown || {};
  const lineItems = Array.isArray(entry.lineItems) ? entry.lineItems : [];

  // Rank non-zero COFOG sectors
  const activeSectors = ALL_COFOG_SECTORS
    .map((sector) => {
      const pct = Number(breakdown[sector]) || 0;
      const amount = totalPool * (pct / 100);
      return { sector, pct, amount, color: SECTOR_COLORS[sector] || '#193731' };
    })
    .filter((s) => s.pct > 0)
    .sort((a, b) => b.pct - a.pct);

  const topSector = activeSectors[0] || { sector: 'General Public Services', pct: 0, amount: 0 };
  const secondSector = activeSectors[1] || null;

  // YoY comparison block if previousYearBudget is supplied
  let yoyNarrative = '';
  if (prevPool > 0 && totalPool > 0) {
    const diff = totalPool - prevPool;
    const pctChange = ((diff / prevPool) * 100).toFixed(1);
    const direction = diff >= 0 ? 'an expansion' : 'a contraction';
    yoyNarrative = ` Compared against the preceding fiscal baseline of <strong>${formatNairaShort(prevPool)}</strong>, the approved envelope represents <strong>${direction} of ${Math.abs(Number(pctChange))}%</strong> (${diff >= 0 ? '+' : ''}${formatNairaShort(diff)}).`;
  }

  const customBrief = entry.editorialBrief
    ? `<p style="margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.65;">${escapeHtml(entry.editorialBrief)}</p>`
    : '';

  const sectorConcentrationText = secondSector
    ? `<strong>${escapeHtml(topSector.sector)}</strong> commands the single largest functional share at <strong>${topSector.pct}% (${formatNairaShort(topSector.amount)})</strong>, followed by <strong>${escapeHtml(secondSector.sector)}</strong> at <strong>${secondSector.pct}% (${formatNairaShort(secondSector.amount)})</strong>.`
    : `<strong>${escapeHtml(topSector.sector)}</strong> commands the primary functional allocation at <strong>${topSector.pct}% (${formatNairaShort(topSector.amount)})</strong>.`;

  // Build COFOG Sector Table Rows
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

  // Build Line Items & Multiplier Cards
  const lineItemsHtml = lineItems
    .map((item) => {
      const itemBudget = Number(item.budget) || 0;
      const itemBillions = itemBudget / 1e9;
      let projectedMetricHtml = '';

      if (item.metricMultiplier && itemBudget > 0) {
        const mult = item.metricMultiplier;
        const ratio =
          mult.ratioPerBillion !== undefined
            ? Number(mult.ratioPerBillion)
            : mult.ratioPerMillion !== undefined
            ? Number(mult.ratioPerMillion) * 1000
            : 0;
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
  <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-top: 4px solid #193731; border-radius: 4px; padding: 16px 20px; margin-bottom: 20px;">
    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
      <span style="background-color: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; text-transform: uppercase;">${escapeHtml(badge)}</span>
      <span style="font-size: 11.5px; font-weight: 700; color: #64748b; text-transform: uppercase;">Release Date: ${escapeHtml(releaseDate)} UTC</span>
    </div>
    <p style="margin: 0; font-size: 14.5px; color: #1e293b;">
      <strong>${escapeHtml(jurisdiction)}</strong> has formalized a <strong>${formatNairaShort(totalPool)}</strong> (${formatNairaFull(totalPool)}) ${escapeHtml(financialType.toLowerCase())}. Under Diploman Governance Score's standardized United Nations Classification of the Functions of Government (COFOG) audit, ${sectorConcentrationText}${yoyNarrative}
    </p>
  </div>

  ${customBrief}

  <h3 style="color: #193731; font-size: 16px; font-weight: 900; text-transform: uppercase; border-bottom: 2px solid #193731; padding-bottom: 6px; margin: 24px 0 12px 0;">
    1. Standardized UN COFOG Functional Distribution
  </h3>
  <p style="margin: 0 0 12px 0; font-size: 13.5px; color: #475569;">
    Mapping statutory appropriations across standardized international COFOG divisions isolates core capital priorities from recurrent overhead:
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
    2. Key Approved Capital Line Items & Execution Multipliers
  </h3>
  <p style="margin: 0 0 14px 0; font-size: 13.5px; color: #475569;">
    Itemized review of priority ministerial allocations and physical delivery benchmarks extracted from the legislative passage records:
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
      Adjust functional COFOG sliders to simulate how shifting capital between Economic Affairs, Health, and Education alters physical infrastructure delivery in ${escapeHtml(jurisdiction)}.
    </p>
    <a href="${terminalDeepLink}" style="display: inline-block; background-color: #ffffff; color: #193731; font-weight: 900; font-size: 12px; text-transform: uppercase; text-decoration: none; padding: 10px 16px; border-radius: 4px;">
      Launch ${escapeHtml(stateShortName)} Fiscal Terminal →
    </a>
  </div>

  <p style="font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 20px;">
    <strong>Primary Source Documentation:</strong> ${escapeHtml(sourceDoc)}. Standardized and audited by Diploman Governance Score.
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
    (entry) => entry && entry.jurisdiction && !publishedKeys.has(buildCompositeKey(entry))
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
    console.log(`Generating COFOG editorial report for: ${compositeKey}`);

    const postPayload = generateEditorialPayload(entry);
    const publishedPost = await publishToBlogger(blogId, accessToken, postPayload);

    const queueRecord = {
      compositeKey,
      jurisdiction: entry.jurisdiction,
      releaseType: entry.releaseType || 'Annual Budget',
      releaseDate: entry.releaseDate || null,
      totalCapitalPool: entry.totalCapitalPool,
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
