type DayEarnings = { day: string; amount: number };

type TokenCache = { accessToken: string; expiresAt: number };

let tokenCache: TokenCache | null = null;
let reportCache: { at: number; value: AdmobRevenue } | null = null;

export type AdmobRevenue = {
  currency: string;
  total: number;
  days: DayEarnings[];
};

function env(name: string) {
  return String(process.env[name] || "").trim();
}

function configured() {
  return Boolean(env("ADMOB_CLIENT_ID") && env("ADMOB_CLIENT_SECRET") && env("ADMOB_REFRESH_TOKEN"));
}

function ymdInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function addDays(ymd: string, delta: number) {
  const [year, month, day] = ymd.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + delta));
  return next.toISOString().slice(0, 10);
}

function splitYmd(ymd: string) {
  const [year, month, day] = ymd.split("-").map(Number);
  return { year, month, day };
}

async function accessToken() {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.accessToken;
  const body = new URLSearchParams({
    client_id: env("ADMOB_CLIENT_ID"),
    client_secret: env("ADMOB_CLIENT_SECRET"),
    refresh_token: env("ADMOB_REFRESH_TOKEN"),
    grant_type: "refresh_token",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error || "AdMob token refresh failed");
  }
  tokenCache = {
    accessToken: json.access_token,
    expiresAt: Date.now() + Math.max(60, Number(json.expires_in || 3600)) * 1000,
  };
  return tokenCache.accessToken;
}

async function publisherAccount(token: string) {
  const configuredName = env("ADMOB_PUBLISHER_ID");
  if (configuredName) return configuredName.startsWith("accounts/") ? configuredName : `accounts/${configuredName}`;
  const res = await fetch("https://admob.googleapis.com/v1/accounts", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = (await res.json()) as {
    account?: { name?: string; publisherId?: string }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message || "AdMob account lookup failed");
  const account = json.account?.[0];
  const name = account?.name || (account?.publisherId ? `accounts/${account.publisherId}` : "");
  if (!name) throw new Error("No AdMob account found");
  return name;
}

function microsToAmount(value: unknown) {
  const micros = Number(value || 0);
  if (!Number.isFinite(micros)) return 0;
  return Math.round(micros) / 1_000_000;
}

export async function fetchAdmobRevenueLast7Days(): Promise<AdmobRevenue | null> {
  if (!configured()) return null;
  if (reportCache && Date.now() - reportCache.at < 10 * 60 * 1000) return reportCache.value;

  const token = await accessToken();
  const parent = await publisherAccount(token);
  const timeZone = "America/Los_Angeles";
  const end = ymdInZone(new Date(), timeZone);
  const start = addDays(end, -6);
  const res = await fetch(`https://admob.googleapis.com/v1/${parent}/networkReport:generate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      reportSpec: {
        dateRange: { startDate: splitYmd(start), endDate: splitYmd(end) },
        dimensions: ["DATE"],
        metrics: ["ESTIMATED_EARNINGS"],
        localizationSettings: { currencyCode: "EUR", languageCode: "fr-FR" },
        timeZone,
      },
    }),
  });
  const json = (await res.json()) as
    | { error?: { message?: string } }
    | Array<{
        header?: { localizationSettings?: { currencyCode?: string } };
        row?: {
          dimensionValues?: { DATE?: { value?: string } };
          metricValues?: { ESTIMATED_EARNINGS?: { microsValue?: string | number } };
        };
      }>;
  if (!res.ok || !Array.isArray(json)) {
    const message = !Array.isArray(json) ? json.error?.message : "AdMob report failed";
    throw new Error(message || "AdMob report failed");
  }

  const byDay = new Map<string, number>();
  let currency = "EUR";
  for (const chunk of json) {
    if (chunk.header?.localizationSettings?.currencyCode) {
      currency = chunk.header.localizationSettings.currencyCode;
    }
    const raw = chunk.row?.dimensionValues?.DATE?.value;
    if (!raw || raw.length !== 8) continue;
    const day = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
    byDay.set(day, microsToAmount(chunk.row?.metricValues?.ESTIMATED_EARNINGS?.microsValue));
  }

  const days: DayEarnings[] = [];
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(start, i);
    days.push({ day, amount: byDay.get(day) || 0 });
  }
  const total = Math.round(days.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
  const value = { currency, total, days };
  reportCache = { at: Date.now(), value };
  return value;
}
