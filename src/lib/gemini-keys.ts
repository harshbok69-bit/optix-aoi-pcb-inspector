const KEY_COOLDOWN_MS = 65_000;

interface KeyPoolState {
  activeIndex: number;
  cooldownUntil: Record<number, number>;
}

const globalForKeyPool = globalThis as unknown as {
  __optixGeminiKeyPool?: KeyPoolState;
};

function getPoolState(): KeyPoolState {
  if (!globalForKeyPool.__optixGeminiKeyPool) {
    globalForKeyPool.__optixGeminiKeyPool = {
      activeIndex: 0,
      cooldownUntil: {},
    };
  }
  return globalForKeyPool.__optixGeminiKeyPool;
}

/**
 * Collects all configured Gemini API keys from:
 * - GEMINI_API_KEYS (comma/newline/semicolon separated)
 * - GEMINI_API_KEY_1 .. GEMINI_API_KEY_10
 * - GEMINI_API_KEY
 */
export function getConfiguredGeminiKeys(): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const addKey = (raw: string | undefined) => {
    const trimmed = raw?.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      ordered.push(trimmed);
    }
  };

  for (let i = 1; i <= 10; i++) {
    addKey(process.env[`GEMINI_API_KEY_${i}`]);
  }

  const listRaw = process.env.GEMINI_API_KEYS;
  if (listRaw) {
    for (const part of listRaw.split(/[\s,;]+/)) {
      addKey(part);
    }
  }

  addKey(process.env.GEMINI_API_KEY);
  return ordered;
}

export function getGeminiKeyPoolStatus(): {
  configured: boolean;
  keyCount: number;
  activeKeySlot: number;
} {
  const keys = getConfiguredGeminiKeys();
  if (keys.length === 0) {
    return { configured: false, keyCount: 0, activeKeySlot: 0 };
  }
  const state = getPoolState();
  const activeIdx = state.activeIndex % keys.length;
  return {
    configured: true,
    keyCount: keys.length,
    activeKeySlot: activeIdx + 1,
  };
}

export function isKeyLimitOrAuthError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { status?: unknown; code?: unknown; message?: unknown };
  const status = Number(record.status ?? record.code ?? 0);
  if (status === 429 || status === 403 || status === 401) {
    return true;
  }
  const msg = String(record.message ?? err).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("limit") ||
    msg.includes("api_key_invalid") ||
    msg.includes("api key not valid") ||
    msg.includes("permission_denied")
  );
}

/**
 * Executes a Gemini SDK operation using the active key and automatically
 * rotates to subsequent keys if a key hits its rate/quota limit or fails auth.
 */
export async function executeWithGeminiKeyRotation<T>(
  runner: (apiKey: string, keySlot: number, totalKeys: number) => Promise<T>,
): Promise<{ value: T; keySlot: number; totalKeys: number }> {
  const keys = getConfiguredGeminiKeys();
  if (keys.length === 0) {
    throw new Error(
      "Vision AI engine credentials are not configured in the server environment.",
    );
  }

  const state = getPoolState();
  const now = Date.now();
  const startIdx = state.activeIndex % keys.length;

  // Build attempt order starting at activeIndex: healthy keys first, cooled-down keys last
  const healthyOrder: number[] = [];
  const cooledOrder: number[] = [];
  for (let offset = 0; offset < keys.length; offset++) {
    const idx = (startIdx + offset) % keys.length;
    const until = state.cooldownUntil[idx] ?? 0;
    if (until <= now) {
      healthyOrder.push(idx);
    } else {
      cooledOrder.push(idx);
    }
  }

  const attemptOrder = [...healthyOrder, ...cooledOrder];
  let lastError: unknown;

  for (let attempt = 0; attempt < attemptOrder.length; attempt++) {
    const idx = attemptOrder[attempt];
    const key = keys[idx];

    try {
      const value = await runner(key, idx + 1, keys.length);
      state.activeIndex = idx;
      delete state.cooldownUntil[idx];
      return { value, keySlot: idx + 1, totalKeys: keys.length };
    } catch (err) {
      lastError = err;
      const shouldRotate = isKeyLimitOrAuthError(err);

      if (!shouldRotate) {
        throw err;
      }

      // Mark exhausted/limited key in cooldown and switch activeIndex to the next key
      state.cooldownUntil[idx] = Date.now() + KEY_COOLDOWN_MS;
      const nextIdx = (idx + 1) % keys.length;
      state.activeIndex = nextIdx;

      console.warn(
        `[AOI] Gemini key #${idx + 1}/${keys.length} hit limit or auth error; rotating to key #${nextIdx + 1}.`,
      );
    }
  }

  throw new Error(
    `All ${keys.length} configured Vision AI compute nodes reached rate limits or failed.`,
  );
}
