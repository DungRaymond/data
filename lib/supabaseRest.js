const PAGE_SIZE = 1000;

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    const error = new Error(
      'Missing SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)',
    );
    error.statusCode = 503;
    throw error;
  }

  return { url, key };
}

function makeHeaders(key, headers = {}) {
  const result = {
    apikey: key,
    ...headers,
  };

  if (key.startsWith('eyJ')) {
    result.Authorization = `Bearer ${key}`;
  }

  return result;
}

export async function supabaseRest(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: makeHeaders(key, options.headers),
  });

  const text = await response.text();
  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const message = data?.message || data?.hint || data || response.statusText;
    throw new Error(`Supabase request failed (${response.status}): ${message}`);
  }

  return { data, headers: response.headers, status: response.status };
}

export async function fetchLotteryRows(gameCode) {
  const rows = [];
  let total = Number.POSITIVE_INFINITY;
  let offset = 0;

  while (offset < total) {
    const end = offset + PAGE_SIZE - 1;
    const query = new URLSearchParams({
      select: 'game_code,term,draw_date,main_numbers,extra_number,main_sum',
      game_code: `eq.${gameCode}`,
      order: 'term.asc',
    });
    const result = await supabaseRest(`lottery_draws?${query}`, {
      headers: {
        Prefer: 'count=exact',
        Range: `${offset}-${end}`,
        'Range-Unit': 'items',
      },
    });
    const page = Array.isArray(result.data) ? result.data : [];
    const contentRange = result.headers.get('content-range');
    const totalPart = contentRange?.split('/')[1];

    if (totalPart && totalPart !== '*') {
      total = Number(totalPart);
    }

    rows.push(...page);
    offset += page.length;

    if (!page.length || (!Number.isFinite(total) && page.length < PAGE_SIZE)) {
      break;
    }
  }

  return rows;
}

export async function fetchLotteryCount(gameCode) {
  const query = new URLSearchParams({
    select: 'term',
    game_code: `eq.${gameCode}`,
    limit: '1',
  });
  const result = await supabaseRest(`lottery_draws?${query}`, {
    headers: {
      Prefer: 'count=exact',
      Range: '0-0',
      'Range-Unit': 'items',
    },
  });
  const total = result.headers.get('content-range')?.split('/')[1];

  if (total && total !== '*') return Number(total);
  return Array.isArray(result.data) ? result.data.length : 0;
}

export async function upsertLotteryRows(rows) {
  if (!rows.length) return;

  const query = new URLSearchParams({ on_conflict: 'game_code,term' });
  await supabaseRest(`lottery_draws?${query}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
}
