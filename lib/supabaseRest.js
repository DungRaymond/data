const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
const REQUEST_TIMEOUT_MS = 15000;
const GET_RETRIES = 1;
const DEFAULT_SELECT =
  'game_code,term,draw_date,main_numbers,extra_number';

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
  const {
    timeoutMs = REQUEST_TIMEOUT_MS,
    retries = GET_RETRIES,
    ...fetchOptions
  } = options;
  const method = String(fetchOptions.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? retries + 1 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${url}/rest/v1/${path}`, {
        ...fetchOptions,
        headers: makeHeaders(key, {
          Accept: 'application/json',
          ...fetchOptions.headers,
        }),
        signal: controller.signal,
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
        const error = new Error(
          `Supabase request failed (${response.status}): ${message}`,
        );
        error.statusCode = response.status;
        throw error;
      }

      return { data, headers: response.headers, status: response.status };
    } catch (error) {
      const retryable =
        error.name === 'AbortError' ||
        !error.statusCode ||
        error.statusCode === 429 ||
        error.statusCode >= 500;

      if (!retryable || attempt === maxAttempts - 1) {
        if (error.name === 'AbortError') {
          const timeoutError = new Error(
            `Supabase request timed out after ${timeoutMs}ms`,
          );
          timeoutError.statusCode = 504;
          throw timeoutError;
        }
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error('Supabase request failed');
}

export async function fetchLotteryRows(gameCode, options = {}) {
  const rows = [];
  let offset = 0;
  const select = options.select || DEFAULT_SELECT;

  for (let pageNumber = 0; pageNumber < MAX_PAGES; pageNumber += 1) {
    const end = offset + PAGE_SIZE - 1;
    const query = new URLSearchParams({
      select,
      game_code: `eq.${gameCode}`,
      order: 'term.asc',
    });
    const result = await supabaseRest(`lottery_draws?${query}`, {
      headers: {
        Range: `${offset}-${end}`,
        'Range-Unit': 'items',
      },
    });
    const page = Array.isArray(result.data) ? result.data : [];

    rows.push(...page);
    offset += page.length;

    if (page.length < PAGE_SIZE) return rows;
  }

  const error = new Error(`Supabase pagination exceeded ${MAX_PAGES} pages`);
  error.statusCode = 503;
  throw error;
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
