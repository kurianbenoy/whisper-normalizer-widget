const PKG = "whisper-normalizer", PAGE = "https://clickpy.clickhouse.com/dashboard/whisper-normalizer";
// PyPI Stats: each of the last 181 days, mirrors included, as ClickPy counts. ClickHouse's public copy of ClickPy's table: the sum of all days, as "date<tab>sum"
const DAILY = "https://pypistats.org/api/packages/whisper-normalizer/overall?mirrors=true";
const TOTAL = "https://sql-clickhouse.clickhouse.com/?user=demo&query=SELECT%20max(date),sum(count)FROM%20pypi.pypi_downloads_per_day%20WHERE%20project=%27whisper-normalizer%27";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const GROUND = "#0E1016", KEY = "#191D27", WELL = "#2A3040", INK = "#FFF6EC", GRAY = "#FFF6ECB8", GRID = "#FFF6EC2E", ORANGE = "#FF8026", BLUE = "#3D6EFF";
// Numbers are ink. Only the charts take the spectrum: blue is quiet, orange is the peak. The opacity rises too, so a tinted Home Screen keeps the order
const LEVELS = [["#3D6EFF", 0.75], ["#8396EE", 0.8], ["#C8BEDE", 0.85], ["#E49F82", 0.92], ["#FF8026", 1]].map(([color, opacity]) => ({ color, opacity }));
const levelOf = (x, list) => { const lo = Math.min(...list), hi = Math.max(...list); return hi > lo ? Math.min(4, Math.floor((x - lo) / (hi - lo) * 5)) : 4; };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const code = (s, font, o = {}) => t(s, font, "semibold", { design: "monospaced", ...o });

// Dates, from start.js
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

// Indian numbers, whatever the phone's region: K, then L (lakh, 1,00,000), then Cr (crore, 1,00,00,000), and 12,34,567 in full
const short = n => (n >= 9995000 ? (n / 1e7).toFixed(n < 9.995e7 ? 2 : 1) + "Cr" : n >= 99950 ? (n / 1e5).toFixed(n < 999500 ? 2 : 1) + "L" : n >= 1000 ? (n / 1000).toFixed(1) + "K" : String(n));
const INDIAN = new Intl.NumberFormat("en-IN");
const sum = a => a.reduce((x, y) => x + y, 0);
const exact = n => INDIAN.format(n);
const date = (day, ctx) => sayDay(day, ctx.locale, { month: "short", day: "numeric" });
const nameOf = (day, ctx) => (!ctx.state.old ? sayDay(day, ctx.locale, { weekday: "short" }) : date(day, ctx));   // the date when the source is a week behind
const sign =g => (g > 0 ? "+" : g < 0 ? "−" : "");
const signed = p => sign(p) + (Math.abs(p) >= 99.95 ? Math.round(Math.abs(p)) : Math.abs(p).toFixed(1)) + "%", delta = g => sign(g) + short(Math.abs(g));

// The 4 ranges: value, and its change against the same stretch before, in downloads and %
const ranges = ctx => {
  const { v, last, total } = ctx.state, n = v.length;
  if (n < 8) return null;
  const of = (key, name, label, vs, value, was) => ({ key, name, label, vs, value, gain: was ? value - was : 0, pct: was ? (value / was - 1) * 100 : 0 });
  const w = sum(v.slice(-7)), m = sum(v.slice(-30));
  return { day: of("day", "Day", "Downloads on " + sayDay(last, ctx.locale), "vs week before", v[n - 1], v[n - 8]), week: of("week", "Week", "Downloads in the last 7 days", "vs week before", w, sum(v.slice(-14, -7))),
    month: of("month", "Month", "Downloads in the last 30 days", "vs month before", m, n >= 60 ? sum(v.slice(-60, -30)) : 0), total: of("total", "Total", "Downloads of all time", "this week", total, total ? total - w : 0) };
};
// The sums of whole stretches of `len` days, oldest first
const stretches = (v, len) => { const k = Math.floor(v.length / len); return Array.from({ length: k }, (_, i) => sum(v.slice(v.length - (k - i) * len, v.length - (k - i - 1) * len))); };

// Bars from 0, each in the color of its level between the lowest and the highest shown
const box = (x0, x1, y0, y1) => [["M", x0, y0], ["L", x1, y0], ["L", x1, y1], ["L", x0, y1], ["Z"]];
const barsOf = (list, hi, w, h, gap = 0.25) => { const n = list.length, d = list.map((x, i) => box((i + gap / 2) / n, (i + 1 - gap / 2) / n, 1 - x / hi, 1)), at = list.map(x => levelOf(x, list));
  return LEVELS.flatMap((fill, k) => { const own = d.filter((_, i) => at[i] === k); return Array.from({ length: Math.ceil(own.length / 30) }, (_, j) => Path({ d: own.slice(j * 30, j * 30 + 30).flat(), fill, width: w, height: h, accentable: true })); }); };
const spark = (ctx, w, h) => { const list = ctx.state.v.slice(-28); return ZStack({ width: w, height: h, label: "Downloads of each of the last 28 days" }, barsOf(list, Math.max(...list, 1), w, h)); };
// An axis with round steps, n at most
const scale = (lo, hi, n) => { for (let k = 1; ; k *= 10) for (const m of [1, 2, 2.5, 5]) { const s = m * k, a = Math.floor(lo / s), b = Math.max(a + 1, Math.ceil(hi / s)); if (b - a <= n) return Array.from({ length: b - a + 1 }, (_, i) => (a + i) * s); } };
const tick = n => (n >= 1e7 ? +(n / 1e7).toFixed(3) + "Cr" : n >= 1e5 ? +(n / 1e5).toFixed(2) + "L" : n >= 1000 ? +(n / 1000).toFixed(2) + "K" : String(n));
// The mean of each value and the k - 1 before it
const mean = (all, n, k) => Array.from({ length: n }, (_, i) => { const e = all.length - n + i + 1, p = all.slice(Math.max(0, e - k), e); return sum(p) / p.length; });
// A plot with a y axis at the right and dates below. `line` gets a point in the middle of each bar's place
const plot = (o, w, h) => { const pw = w - 44, ph = h - 28, vals = [...(o.bars || []), ...o.line], ax = scale(o.bars ? 0 : Math.min(...vals), Math.max(...vals, 1), ph > 90 ? 4 : 3), lo = ax[0], hi = ax[ax.length - 1], n = o.line.length;
  const grid = ax.flatMap((_, i) => [["M", 0, i / (ax.length - 1)], ["L", 1, i / (ax.length - 1)]]), path = o.line.map((x, i) => [i ? "L" : "M", (i + 0.5) / n, 1 - (x - lo) / (hi - lo)]);
  return HStack({ spacing: 4, align: "top", width: w, height: h },
    VStack({ spacing: 0, width: pw, height: h }, Spacer({ height: 8 }),
      ZStack({ width: pw, height: ph, label: o.label }, Path({ d: grid, stroke: GRID, lineWidth: 1, width: pw, height: ph }), o.bars ? barsOf(o.bars, hi, pw, ph) : null, Path({ d: path, stroke: o.bars ? INK : { linear: [BLUE, "#C8BEDE", ORANGE], from: "leading", to: "trailing" }, lineWidth: o.bars ? 1.5 : 2.5, width: pw, height: ph, accentable: !o.bars })),
      Spacer({ height: 4 }), HStack({ spacing: 0, width: pw, height: 16 }, second(o.dates[0], 13, LEFT), second(o.dates[1], 13, { maxWidth: "infinity" }), second(o.dates[2], 13, { maxWidth: "infinity", frameAlign: "trailing" }))),
    VStack({ spacing: 0, width: 40, height: ph + 16 }, ax.slice().reverse().flatMap((x, i) => [i ? Spacer({ minLength: 0 }) : null, second(tick(x), 13, { width: 40, height: 16, frameAlign: "trailing" })]))); };
// Month: few bars, so each one has its value over it and its first day below
const months = (ctx, w, h) => { const list = stretches(ctx.state.v, 30).slice(-6), hi = Math.max(...list, 1), n = list.length, bh = h - 36;
  return HStack({ spacing: 0, width: w, height: h }, list.map((x, i) => VStack({ spacing: 0, width: w / n, height: h }, Spacer({ minLength: 0 }), code(short(x), 13, { height: 18 }), Rectangle({ fill: LEVELS[levelOf(x, list)], width: w / n - 10, height: Math.max(1, x / hi * bh), accentable: true }), second(date(ctx.state.last - (n - i) * 30 + 1, ctx), 13, { height: 18 })))); };
const chart = (ctx, key, w, h) => { const { v, last, total } = ctx.state, ch = h - 22, span = (n, len) => [n * len - 1, Math.floor(n / 2) * len, 0].map(x => date(last - x, ctx)); let pic, words;
  if (key === "week") { const all = stretches(v, 7), n = all.length; pic = plot({ bars: all, line: mean(all, n, 4), dates: span(n, 7), label: "Downloads of each week" }, w, ch); words = "Bar: 7 days. Line: 4-week average"; }
  else if (key === "month" && v.length >= 60) { pic = months(ctx, w, ch); words = "Bar: 30 days from the date shown"; }
  else if (key === "total" && total) { let left = total; const run = v.slice().reverse().map(x => { const y = left; left -= x; return y; }).reverse(); pic = plot({ line: run, dates: span(v.length, 1), label: "Running total of downloads" }, w, ch); words = "Running total, last " + v.length + " days"; }
  else { const n = Math.min(60, v.length); pic = plot({ bars: v.slice(-n), line: mean(v, n, 7), dates: span(n, 1), label: "Downloads of each day" }, w, ch); words = "Bar: 1 day. Line: 7-day average"; }
  return VStack({ align: "leading", spacing: 4, width: w, height: h }, pic, second(words, 13, { height: 18 })); };

const again = (side = "topTrailing") => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: GRAY, width: 32, height: 32, frameAlign: side }));
const name = font => Link(PAGE, { ...LEFT, height: 32, frameAlign: "topLeading" }, code(PKG, font));
const head = font => HStack({ spacing: 8, height: 32, align: "top", maxWidth: "infinity" }, name(font), again());
const price = (s, font) => t(s, font, "bold", { design: "monospaced", contentTransition: "numericText", accentable: true, minScale: 0.7 });
// 88 high
const lead = (ctx, p) => VStack({ align: "leading", spacing: 2, height: 88, maxWidth: "infinity", frameAlign: "topLeading" }, second(p.label), price(p.value ? exact(p.value, ctx) : "–", 34),
  HStack({ spacing: 8 }, code(p.gain ? delta(p.gain) + " " + signed(p.pct) : "±0", 15, { fixedSize: true }), second(p.vs, 15)));
// The 4 ranges as keys: a tap puts one on the chart. 64 high
const keys = (all, on, w) => HStack({ spacing: 8 }, Object.values(all).map(p => Button({ action: "show", args: { range: p.key }, label: p.name + ", " + (p.value ? short(p.value) : "no count") + ", " + signed(p.pct) + (p.key === on ? ", shown" : ", not shown") },
  VStack({ align: "leading", spacing: 3, width: (w - 24) / 4, height: 64, padding: { horizontal: 8 }, frameAlign: "leading", background: p.key === on ? WELL : KEY, border: { color: p.key === on ? ORANGE : KEY, width: 1.5 }, cornerRadius: 12 },
    second(p.name, 13), code(p.value ? short(p.value) : "–", 13), code(signed(p.pct), 13, { color: GRAY })))));
// Weekly diff: each week against the one before, as a bar to the right (more) or left (fewer) of a 0 line, the newest first
const marks = (x, hi, w, h) => { const e = 0.5 + x / hi / 2;
  return ZStack({ width: w, height: h, label: x > 0 ? "More" : "Fewer" }, Path({ d: box(Math.min(0.5, e), Math.max(0.5, e), 0.2, 0.8), fill: x > 0 ? ORANGE : BLUE, width: w, height: h }), Rectangle({ fill: GRAY, width: 1, height: h })); };
const diff = (ctx, w, h) => { const all = stretches(ctx.state.v, 7), n = Math.min(all.length - 1, Math.floor((h - 28) / 21)), rows = Array.from({ length: n }, (_, i) => ({ day: ctx.state.last - i * 7 - 6, x: all[all.length - 1 - i] - all[all.length - 2 - i] })), hi = Math.max(...rows.map(r => Math.abs(r.x)), 1), net = sum(rows.map(r => r.x));
  return VStack({ align: "leading", spacing: 0, width: w, height: h, frameAlign: "topLeading" },
    HStack({ height: 20, margin: { bottom: 8 }, maxWidth: "infinity" }, t("Weekly diff", 15, "semibold", LEFT), code(net ? delta(net) : "±0", 15, { fixedSize: true })),
    rows.map(r => HStack({ spacing: 10, width: w, height: (h - 28) / n }, second(date(r.day, ctx), 13, { width: 48, frameAlign: "leading" }), code(r.x ? delta(r.x) : "±0", 13, { width: 58, frameAlign: "trailing" }), marks(r.x, hi, w - 126, (h - 28) / n)))); };

widget = {
  layout: 2,
  initialState: { last: 0, v: [], old: false, total: null, range: "week" },
  refreshMinutes: 360,
  async load(ctx) {
    const [r, q] = await Promise.all([fetch(DAILY), fetch(TOTAL).catch(() => null)]);   // the total is a side part: without it the last one stays
    if (!r.ok) throw new Error("HTTP " + r.status + " for downloads: " + (await r.text()).slice(0, 200));
    const j = await r.json(), all = q && q.ok ? Number((await q.text()).trim().split("\t")[1]) : 0, by = new Map();
    for (const { category, date: d, downloads: c } of j.data || []) { if (category !== "with_mirrors") continue; const x = String(d).slice(0, 10), n = Number(c);
      if (/^\d{4}-\d{2}-\d{2}$/.test(x) && n >= 0) by.set(dayAt(+x.slice(0, 4), +x.slice(5, 7), +x.slice(8)), n); }
    if (by.size < 8) throw new Error("too few days of downloads");
    const last = Math.max(...by.keys()), first = Math.max(Math.min(...by.keys()), last - 180), v = Array.from({ length: last - first + 1 }, (_, i) => by.get(first + i) || 0), total = all || ctx.state.total || 0;
    Object.assign(ctx.state, { last, v, old: ctx.now / DAY - last >= 6, total: total >= sum(v) ? total : null });
  },
  leftOut: { small: ["refresh", "show"], medium: ["show"] },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    show(ctx, args) { ctx.state.range = args.range; },
  },
  render(ctx) {
    const f = ctx.family, cw = ctx.width - 40, ch = ctx.height - 40, a = ranges(ctx), on = ctx.state.range;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: ORANGE, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    if (!a) return VStack({ ...root, align: "center", spacing: 12 }, t(">_", 48, "bold", { design: "monospaced", color: ORANGE }), t(ctx.loadError ? "Offline" : "Fetching", 15, "semibold"), second("PyPI downloads", 13));
    const day = a.day;
    if (f === "small") return VStack(root, t("PyPI downloads", 13, "semibold"), price(exact(day.value, ctx), 28), HStack({ spacing: 6 }, second(nameOf(ctx.state.last, ctx), 13, { fixedSize: true }), code(signed(day.pct), 13)), Spacer({ minLength: 4 }), spark(ctx, cw, 28), second("Last 28 days", 13, { height: 16 }));
    if (f === "medium") return VStack(root, head(15),
      HStack({ spacing: 12, align: "top", height: ch - 32, maxWidth: "infinity" },
        VStack({ align: "leading", spacing: 0, width: 124, height: ch - 32 }, price(exact(day.value, ctx), 28), second("downloads " + nameOf(ctx.state.last, ctx)), Spacer({ minLength: 2 }), spark(ctx, 124, 18), second("Last 28 days", 13, { height: 16 })),
        VStack({ spacing: 0, maxWidth: "infinity" }, [day, a.week, a.month, a.total].map(p => HStack({ spacing: 4, height: (ch - 32) / 4, maxWidth: "infinity" }, second(p.name, 13, LEFT), code(p.value ? short(p.value) : "–", 13, { width: 48, frameAlign: "trailing" }), code(signed(p.pct), 13, { color: GRAY, width: 56,frameAlign: "trailing" }))))));
    const p = a[on] || a.week;
    if (f === "extraWide") { const w = (cw - 32) / 2;
      return HStack({ ...root, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 0, width: w, height: ch }, name(17), lead(ctx, p), Spacer({ height: 8 }), chart(ctx, p.key, w, ch - 128)),
        VStack({ align: "leading", spacing: 0, width: w, height: ch }, HStack({ height: 32, align: "top", maxWidth: "infinity" }, t("All ranges", 17, "semibold", LEFT), again()), keys(a, p.key, w), Spacer({ height: 20 }), diff(ctx, w, ch - 116))); }
    const xl = f === "extraLarge", g = xl ? 160 : ch - 32 - 88 - 8 - 12 - 64;
    return VStack(root, head(17), lead(ctx, p), Spacer({ height: 8 }), chart(ctx, p.key, cw, g), Spacer({ height: 12 }), keys(a, p.key, cw), xl ? Spacer({ height: 16 }) : null, xl ? diff(ctx, cw, ch - 32 - 88 - 8 - 160 - 12 - 64 - 16) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const a = ranges(ctx); return VStack({ spacing: 0 }, Icon("download-simple", { font: 15, style: "bold", label: "Downloads" }), Text(a ? short(a.day.value) : "–", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const a = ranges(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(PKG, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.8 }), Text(a ? nameOf(ctx.state.last, ctx) + " " + short(a.day.value) + " " + signed(a.day.pct) : "Downloads", { font: 15, lineLimit: 1, minScale: 0.8 }), Text(a ? "Week " + short(a.week.value) + " " + signed(a.week.pct) : "Fetching", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.8 })); },
    inline: ctx => { const a = ranges(ctx); return Text(a ? short(a.day.value) + " downloads " + nameOf(ctx.state.last, ctx) : "Downloads"); },
  },
};
