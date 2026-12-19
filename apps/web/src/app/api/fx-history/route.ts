import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type FxRange = "5D" | "1M" | "3M" | "1Y" | "5Y";

const RANGE_DAYS: Record<FxRange, number> = {
  "5D": 7,
  "1M": 30,
  "3M": 90,
  "1Y": 365,
  "5Y": 1825,
};

function formatIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mode = (searchParams.get("mode") ?? "").toLowerCase().trim();

  // Fast live USD rate table (merges ECB/Frankfurter + open.er-api so 160+ world currencies stay fresh)
  if (mode === "latest") {
    const merged: Record<string, number> = { USD: 1 };
    const [erResult, frankResult] = await Promise.allSettled([
      fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store" }),
      fetch("https://api.frankfurter.dev/v1/latest?base=USD", { cache: "no-store" }),
    ]);

    if (erResult.status === "fulfilled" && erResult.value.ok) {
      try {
        const json = (await erResult.value.json()) as {
          result?: string;
          rates?: Record<string, number>;
        };
        if (json.result === "success" && json.rates) {
          for (const [code, val] of Object.entries(json.rates)) {
            if (/^[A-Z]{3}$/.test(code) && typeof val === "number" && val > 0) {
              merged[code] = val;
            }
          }
        }
      } catch {
        /* ignore */
      }
    }

    if (frankResult.status === "fulfilled" && frankResult.value.ok) {
      try {
        const json = (await frankResult.value.json()) as {
          rates?: Record<string, number>;
        };
        if (json.rates) {
          for (const [code, val] of Object.entries(json.rates)) {
            if (/^[A-Z]{3}$/.test(code) && typeof val === "number" && val > 0) {
              merged[code] = val;
            }
          }
        }
      } catch {
        /* ignore */
      }
    }

    return NextResponse.json(
      {
        base: "USD",
        updatedAt: new Date().toISOString(),
        source: Object.keys(merged).length > 1 ? "live" : "offline",
        rates: merged,
      },
      { status: 200 },
    );
  }

  const from = (searchParams.get("from") ?? "USD").toUpperCase().trim();
  const to = (searchParams.get("to") ?? "IDR").toUpperCase().trim();
  const rawRange = (searchParams.get("range") ?? "1M").toUpperCase().trim();
  const range: FxRange = (rawRange in RANGE_DAYS ? rawRange : "1M") as FxRange;

  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
    return NextResponse.json({ error: "Kode mata uang tidak valid." }, { status: 400 });
  }

  if (from === to) {
    const today = formatIsoDate(new Date());
    return NextResponse.json({
      from,
      to,
      range,
      updatedAt: new Date().toISOString(),
      spotRate: 1,
      points: [
        { date: today, rate: 1 },
        { date: today, rate: 1 },
      ],
      change: 0,
      changePercent: 0,
      high: 1,
      low: 1,
      average: 1,
      historySupported: true,
      source: "live",
    });
  }

  const end = new Date();
  const start = new Date(end.getTime() - RANGE_DAYS[range] * 24 * 60 * 60 * 1000);
  const startStr = formatIsoDate(start);
  const endStr = formatIsoDate(end);

  try {
    // Primary: Frankfurter (official ECB daily reference rates — covers USD, IDR, EUR, GBP, SGD, MYR, JPY, AUD, CNY, KRW, etc.)
    const histRes = await fetch(
      `https://api.frankfurter.dev/v1/${startStr}..${endStr}?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`,
      { cache: "no-store" },
    );

    if (histRes.ok) {
      const json = (await histRes.json()) as {
        rates?: Record<string, Record<string, number>>;
      };
      const entries = Object.entries(json.rates ?? {})
        .map(([date, map]) => ({ date, rate: map[to] }))
        .filter((p) => typeof p.rate === "number" && Number.isFinite(p.rate) && p.rate > 0)
        .sort((a, b) => a.date.localeCompare(b.date));

      if (entries.length >= 2) {
        // Downsample long 5Y series cleanly to ~100 points for crisp SVG rendering
        const maxPoints = 96;
        const sampled =
          entries.length > maxPoints
            ? entries.filter(
                (_, idx) =>
                  idx === 0 ||
                  idx === entries.length - 1 ||
                  idx % Math.ceil(entries.length / maxPoints) === 0,
              )
            : entries;

        const first = sampled[0].rate;
        const last = sampled[sampled.length - 1].rate;
        const rates = sampled.map((p) => p.rate);
        const high = Math.max(...rates);
        const low = Math.min(...rates);
        const average = rates.reduce((s, r) => s + r, 0) / rates.length;
        const change = last - first;
        const changePercent = first > 0 ? (change / first) * 100 : 0;

        return NextResponse.json(
          {
            from,
            to,
            range,
            updatedAt: new Date().toISOString(),
            spotRate: last,
            points: sampled,
            change,
            changePercent,
            high,
            low,
            average,
            historySupported: true,
            source: "live",
          },
          { status: 200 },
        );
      }
    }
  } catch {
    // Fall through to spot-rate fallback
  }

  // Fallback for 160+ world currencies not in ECB (e.g., SAR, AED, VND, KWD, QAR, etc.)
  try {
    const spotRes = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`, {
      cache: "no-store",
    });
    if (spotRes.ok) {
      const json = (await spotRes.json()) as {
        result?: string;
        rates?: Record<string, number>;
        time_last_update_utc?: string;
      };
      const rate = json.rates?.[to];
      if (json.result === "success" && typeof rate === "number" && rate > 0) {
        return NextResponse.json(
          {
            from,
            to,
            range,
            updatedAt: new Date().toISOString(),
            spotRate: rate,
            points: [{ date: endStr, rate }],
            change: 0,
            changePercent: 0,
            high: rate,
            low: rate,
            average: rate,
            historySupported: false,
            source: "live",
          },
          { status: 200 },
        );
      }
    }
  } catch {
    // Handled below
  }

  return NextResponse.json(
    {
      from,
      to,
      range,
      updatedAt: new Date().toISOString(),
      spotRate: null,
      points: [],
      change: 0,
      changePercent: 0,
      high: 0,
      low: 0,
      average: 0,
      historySupported: false,
      source: "offline",
    },
    { status: 200 },
  );
}
