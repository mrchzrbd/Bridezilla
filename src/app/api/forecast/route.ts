import { cached, fail, getJson, num } from "@/lib/server";

interface F {
  timezone: string;
  current?: { temperature_2m: number; weather_code: number; time: string };
  daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; weather_code: number[] };
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const lat = num(sp.get("lat"), -90, 90);
  const lon = num(sp.get("lon"), -180, 180);
  if (lat == null || lon == null) return fail("lat and lon are required", 400);
  try {
    const f = await getJson<F>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=7`,
      1800,
    );
    return cached(f, 1800);
  } catch (e) {
    return fail(String(e));
  }
}
