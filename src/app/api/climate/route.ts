import { cached, fail, getJson, num } from "@/lib/server";

interface Archive {
  daily: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_sum: (number | null)[];
    sunshine_duration: (number | null)[];
  };
}
interface Marine {
  hourly: { time: string[]; sea_surface_temperature: (number | null)[] };
}

/** Monthly climate built from the last three full years of real observations (Open-Meteo). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const lat = num(sp.get("lat"), -90, 90);
  const lon = num(sp.get("lon"), -180, 180);
  if (lat == null || lon == null) return fail("lat and lon are required", 400);
  const sea = sp.get("sea") === "1";
  const endYear = new Date().getUTCFullYear() - 1;
  const start = `${endYear - 2}-01-01`;
  const end = `${endYear}-12-31`;
  const DAY = 86400 * 30;
  try {
    const a = await getJson<Archive>(
      `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${start}&end_date=${end}` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration&timezone=auto`,
      DAY,
    );
    const acc = Array.from({ length: 12 }, () => ({ hi: 0, lo: 0, rain: 0, rainDays: 0, sun: 0, n: 0 }));
    a.daily.time.forEach((t, i) => {
      const m = Number(t.slice(5, 7)) - 1;
      const hi = a.daily.temperature_2m_max[i], lo = a.daily.temperature_2m_min[i];
      if (hi == null || lo == null) return;
      const r = a.daily.precipitation_sum[i] ?? 0;
      const c = acc[m];
      c.hi += hi; c.lo += lo; c.rain += r; c.rainDays += r >= 1 ? 1 : 0;
      c.sun += (a.daily.sunshine_duration[i] ?? 0) / 3600; c.n++;
    });
    const years = 3;
    let seaByMonth: (number | null)[] = Array(12).fill(null);
    if (sea) {
      try {
        const m = await getJson<Marine>(
          `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}&hourly=sea_surface_temperature` +
            `&start_date=${endYear}-01-01&end_date=${endYear}-12-31&cell_selection=sea`,
          DAY,
        );
        const s = Array.from({ length: 12 }, () => ({ v: 0, n: 0 }));
        m.hourly.time.forEach((t, i) => {
          const v = m.hourly.sea_surface_temperature[i];
          if (v == null) return;
          const k = Number(t.slice(5, 7)) - 1;
          s[k].v += v; s[k].n++;
        });
        seaByMonth = s.map((x) => (x.n ? Math.round((x.v / x.n) * 10) / 10 : null));
      } catch {
        /* sea temperature is a bonus */
      }
    }
    const months = acc.map((c, i) => ({
      month: i + 1,
      high: c.n ? Math.round((c.hi / c.n) * 10) / 10 : null,
      low: c.n ? Math.round((c.lo / c.n) * 10) / 10 : null,
      rainMm: Math.round(c.rain / years),
      rainDays: Math.round(c.rainDays / years),
      sunHours: c.n ? Math.round((c.sun / c.n) * 10) / 10 : null,
      sea: seaByMonth[i],
    }));
    return cached({ source: "Open-Meteo historical weather", period: `${endYear - 2} to ${endYear}`, months }, DAY);
  } catch (e) {
    return fail(String(e));
  }
}
