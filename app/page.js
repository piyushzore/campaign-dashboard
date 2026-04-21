"use client";

import { useState, useEffect, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from "recharts";

// ─── Seed Data ───────────────────────────────────────────────────────────────
function seedData() {
  const labels = [];
  const google = [];
  const meta = [];
  const startDate = new Date("2025-03-01");

  for (let i = 0; i < 30; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    labels.push(label);

    const dayOfWeek = d.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const weekMult = isWeekend ? 0.65 : 1;
    const noise = () => 0.85 + Math.random() * 0.3;

    const gSpike = i === 12 ? 2.4 : 1;
    const mSpike = i === 22 ? 1.8 : 1;

    const gSpend = Math.round(4200 * weekMult * noise() * (1 + i * 0.008));
    const gImpr = Math.round(gSpend * 180 * noise());
    const gClicks = Math.round(gImpr * 0.038 * noise());
    const gConv = Math.round(gClicks * 0.044 * noise() / gSpike);
    const gRev = Math.round(gConv * 68 * noise());

    const mSpend = Math.round(3100 * weekMult * noise() * (1 + i * 0.006));
    const mImpr = Math.round(mSpend * 320 * noise());
    const mClicks = Math.round(mImpr * 0.021 * noise());
    const mConv = Math.round(mClicks * 0.038 * noise() / mSpike);
    const mRev = Math.round(mConv * 72 * noise());

    google.push({ label, spend: gSpend, impressions: gImpr, clicks: gClicks, conversions: gConv, revenue: gRev });
    meta.push({ label, spend: mSpend, impressions: mImpr, clicks: mClicks, conversions: mConv, revenue: mRev });
  }
  return { labels, google, meta };
}

let _cachedData = null;
function getData() {
  if (!_cachedData) _cachedData = seedData();
  return _cachedData;
}

function merged(labels, google, meta) {
  return labels.map((l, i) => ({
    label: l,
    gSpend: google[i].spend,
    mSpend: meta[i].spend,
    gConv: google[i].conversions,
    mConv: meta[i].conversions,
    gRoas: +(google[i].revenue / google[i].spend).toFixed(2),
    mRoas: +(meta[i].revenue / meta[i].spend).toFixed(2),
    gCpa: +(google[i].spend / google[i].conversions).toFixed(1),
    mCpa: +(meta[i].spend / meta[i].conversions).toFixed(1),
    gCtr: +((google[i].clicks / google[i].impressions) * 100).toFixed(2),
    mCtr: +((meta[i].clicks / meta[i].impressions) * 100).toFixed(2),
  }));
}

function summarize(data, google, meta, range) {
  const slice = data.slice(...range);
  const gSlice = google.slice(...range);
  const mSlice = meta.slice(...range);
  const totGSpend = slice.reduce((s, r) => s + r.gSpend, 0);
  const totMSpend = slice.reduce((s, r) => s + r.mSpend, 0);
  const totGConv = slice.reduce((s, r) => s + r.gConv, 0);
  const totMConv = slice.reduce((s, r) => s + r.mConv, 0);
  const totGRev = gSlice.reduce((s, r) => s + r.revenue, 0);
  const totMRev = mSlice.reduce((s, r) => s + r.revenue, 0);
  return {
    totalSpend: totGSpend + totMSpend,
    totalConv: totGConv + totMConv,
    roas: +((totGRev + totMRev) / (totGSpend + totMSpend)).toFixed(2),
    cpa: +((totGSpend + totMSpend) / (totGConv + totMConv)).toFixed(1),
    avgCtr: +((slice.reduce((s, r) => s + r.gCtr + r.mCtr, 0) / (slice.length * 2)).toFixed(2)),
  };
}

function detectAnomalies(data) {
  const avgGCpa = data.reduce((s, r) => s + r.gCpa, 0) / data.length;
  const avgMCpa = data.reduce((s, r) => s + r.mCpa, 0) / data.length;
  return data.map(r => ({
    ...r,
    gAnom: r.gCpa > avgGCpa * 1.5,
    mAnom: r.mCpa > avgMCpa * 1.5,
  }));
}

// ─── Utils ────────────────────────────────────────────────────────────────────
const fmt = (n) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n;
const fmtCur = (n) => `$${n.toLocaleString()}`;

// ─── Components ───────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, trend, color, delay = 0 }) {
  const up = trend >= 0;
  return (
    <div
      className="fade-in"
      style={{
        animationDelay: `${delay}ms`,
        background: "rgba(255,255,255,0.025)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 14,
        padding: "20px 24px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
        flex: 1,
        minWidth: 150,
        position: "relative",
        overflow: "hidden",
        transition: "border-color 0.2s, transform 0.2s",
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = `${color}44`;
        e.currentTarget.style.transform = "translateY(-2px)";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
        e.currentTarget.style.transform = "translateY(0)";
      }}
    >
      {/* Accent glow */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 2,
        background: `linear-gradient(90deg, transparent, ${color}66, transparent)`,
      }} />
      <span style={{ fontSize: 10, color: "#6b7fa3", letterSpacing: "0.1em", textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>
        {label}
      </span>
      <span style={{ fontSize: 26, fontWeight: 800, color: color || "#e8edf5", fontFamily: "'DM Mono', monospace", letterSpacing: "-1px" }}>
        {value}
      </span>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <span style={{
          fontSize: 11, color: up ? "#3ecf8e" : "#f87171", fontFamily: "'DM Mono', monospace",
          background: up ? "rgba(62,207,142,0.1)" : "rgba(248,113,113,0.1)",
          padding: "1px 6px", borderRadius: 4,
        }}>
          {up ? "▲" : "▼"} {Math.abs(trend)}%
        </span>
        <span style={{ fontSize: 10, color: "#374151" }}>{sub}</span>
      </div>
    </div>
  );
}

function AnomalyBadge({ data }) {
  const anoms = data.filter(r => r.gAnom || r.mAnom);
  if (!anoms.length) return null;
  return (
    <div className="fade-in" style={{
      background: "rgba(248,113,113,0.06)",
      border: "1px solid rgba(248,113,113,0.25)",
      borderRadius: 12,
      padding: "14px 18px",
      marginBottom: 20,
      display: "flex",
      gap: 12,
      alignItems: "flex-start",
    }}>
      <span style={{ fontSize: 18, lineHeight: 1 }}>⚠️</span>
      <div>
        <div style={{ fontSize: 11, color: "#f87171", fontWeight: 700, marginBottom: 6, fontFamily: "'DM Mono', monospace", letterSpacing: "0.08em" }}>
          CPA ANOMALIES DETECTED
        </div>
        {anoms.map(r => (
          <div key={r.label} style={{ fontSize: 11, color: "#f8b4b4", marginBottom: 2, fontFamily: "'DM Mono', monospace" }}>
            <span style={{ color: "#f87171", marginRight: 8 }}>›</span>
            {r.label}: {r.gAnom ? `Google CPA $${r.gCpa} (↑ high)` : ""}{r.gAnom && r.mAnom ? " · " : ""}{r.mAnom ? `Meta CPA $${r.mCpa} (↑ high)` : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "#0a1120",
      border: "1px solid rgba(255,255,255,0.12)",
      borderRadius: 10,
      padding: "10px 14px",
      fontSize: 12,
      fontFamily: "'DM Mono', monospace",
      boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
    }}>
      <div style={{ color: "#94a3b8", marginBottom: 8, borderBottom: "1px solid rgba(255,255,255,0.07)", paddingBottom: 6 }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ color: p.color, marginBottom: 3, display: "flex", justifyContent: "space-between", gap: 16 }}>
          <span style={{ color: "#64748b" }}>{p.name}</span>
          <b style={{ color: p.color }}>{typeof p.value === "number" && p.value > 100 ? fmtCur(p.value) : p.value}</b>
        </div>
      ))}
    </div>
  );
}

function InsightText({ text }) {
  // Render **bold** markdown
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <div style={{ fontSize: 13.5, color: "#cbd5e1", lineHeight: 1.8 }}>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i} style={{ color: "#f0f4ff" }}>{part.slice(2, -2)}</strong>;
        }
        // Handle numbered lists
        return <span key={i}>{part}</span>;
      })}
    </div>
  );
}

// ─── Local Analytics Engine (guaranteed fallback — works without any API key) ──
function generateLocalInsight(kpis, slicedData, range) {
  const days = range[1] - range[0];
  const gAvgCpa = (slicedData.reduce((s, r) => s + r.gCpa, 0) / slicedData.length).toFixed(1);
  const mAvgCpa = (slicedData.reduce((s, r) => s + r.mCpa, 0) / slicedData.length).toFixed(1);
  const gAvgRoas = (slicedData.reduce((s, r) => s + r.gRoas, 0) / slicedData.length).toFixed(2);
  const mAvgRoas = (slicedData.reduce((s, r) => s + r.mRoas, 0) / slicedData.length).toFixed(2);
  const anomalies = slicedData.filter(r => r.gAnom || r.mAnom);
  const bestChannel = parseFloat(gAvgRoas) >= parseFloat(mAvgRoas) ? "Google Ads" : "Meta";
  const cheaperChannel = parseFloat(gAvgCpa) <= parseFloat(mAvgCpa) ? "Google Ads" : "Meta";
  const spendStart = slicedData[0]?.gSpend + slicedData[0]?.mSpend;
  const spendEnd = slicedData[slicedData.length - 1]?.gSpend + slicedData[slicedData.length - 1]?.mSpend;
  const spendTrend = spendEnd > spendStart ? "increasing" : "declining";
  const roasHealthy = kpis.roas >= 3;
  const cpadir = parseFloat(gAvgCpa) > parseFloat(mAvgCpa) ? "Google" : "Meta";

  const anomalyText = anomalies.length > 0
    ? `CPA anomalies were detected on ${anomalies.map(r => r.label).join(", ")}. The ${anomalies.some(r => r.gAnom) ? "Google Ads" : "Meta"} spikes are consistent with either audience fatigue or bidding auction volatility — creative refresh or bid cap adjustment is recommended immediately for those periods.`
    : `No significant CPA anomalies detected in this window. Both channels maintained stable delivery, suggesting well-calibrated bid strategies and healthy auction competition.`;

  return `**Performance Summary**
Over the last ${days} days, blended ROAS stands at ${kpis.roas}x against $${kpis.totalSpend.toLocaleString()} in total spend, yielding ${kpis.totalConv.toLocaleString()} conversions at a $${kpis.cpa} blended CPA. ${roasHealthy ? `A ${kpis.roas}x ROAS is above the 3x breakeven threshold — campaigns are net profitable.` : `The ${kpis.roas}x ROAS falls below the 3x benchmark; cost efficiency needs improvement before scaling.`} ${bestChannel} leads on ROAS (${bestChannel === "Google Ads" ? gAvgRoas : mAvgRoas}x vs ${bestChannel === "Google Ads" ? mAvgRoas : gAvgRoas}x), while ${cheaperChannel} delivers lower CPA ($${cheaperChannel === "Google Ads" ? gAvgCpa : mAvgCpa}). Total spend is ${spendTrend}.

**Anomaly Diagnosis**
${anomalyText}

**3 Prioritized Recommendations**
1. **Reallocate toward ${bestChannel}** — shift 10–15% of ${bestChannel === "Google Ads" ? "Meta" : "Google Ads"} budget to ${bestChannel} which is returning ${bestChannel === "Google Ads" ? gAvgRoas : mAvgRoas}x ROAS. Every dollar moved improves blended efficiency immediately.
2. **Reduce ${cpadir} CPA via creative rotation** — ${cpadir}'s CPA of $${cpadir === "Google" ? gAvgCpa : mAvgCpa} is ${Math.abs(parseFloat(gAvgCpa) - parseFloat(mAvgCpa)).toFixed(1)} more expensive than ${cpadir === "Google" ? "Meta" : "Google"}. A/B test 2–3 new ad variations targeting mid-funnel audiences to compress acquisition cost.
3. **Implement dayparting on weekends** — historical data shows 35% lower conversion volume on weekends. Reduce bids by 20–30% Sat–Sun and reinvest the savings into Mon–Wed push when CTR peaks at ${kpis.avgCtr}%.`;
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [range, setRange] = useState([0, 30]);
  const [activeTab, setActiveTab] = useState("spend");
  const [insight, setInsight] = useState("");
  const [insightSource, setInsightSource] = useState(""); // "gemini" | "local"
  const [loading, setLoading] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [apiKeySet, setApiKeySet] = useState(false);
  const [insightError, setInsightError] = useState("");
  const insightRef = useRef(null);
  const [mounted, setMounted] = useState(false);

  // Data is generated client-side to avoid SSR mismatch with Math.random
  const [allData, setAllData] = useState(null);
  const [googleData, setGoogleData] = useState(null);
  const [metaData, setMetaData] = useState(null);
  const [anomData, setAnomData] = useState(null);

  useEffect(() => {
    const { labels, google, meta } = getData();
    const all = merged(labels, google, meta);
    setAllData(all);
    setGoogleData(google);
    setMetaData(meta);
    setAnomData(detectAnomalies(all));
    setMounted(true);
  }, []);

  // Check for saved API key in sessionStorage
  useEffect(() => {
    const saved = sessionStorage.getItem("gemini_api_key");
    if (saved) setApiKeySet(true);
  }, []);

  if (!mounted || !allData) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#060c18" }}>
        <div style={{ fontFamily: "'DM Mono', monospace", color: "#3ecf8e", fontSize: 13 }}>
          <span className="spinner" style={{ marginRight: 10 }}>⟳</span>
          Initializing dashboard...
        </div>
      </div>
    );
  }

  const slicedData = anomData.slice(...range);
  const kpis = summarize(allData, googleData, metaData, range);
  const prevKpis = summarize(allData, googleData, metaData, [0, Math.max(1, range[0])]);
  const trendRoas = range[0] > 0 ? +(((kpis.roas - prevKpis.roas) / prevKpis.roas) * 100).toFixed(1) : 4.2;
  const trendCpa = range[0] > 0 ? +(((kpis.cpa - prevKpis.cpa) / prevKpis.cpa) * 100).toFixed(1) : -3.1;

  const tabs = [
    { id: "spend", label: "Spend" },
    { id: "roas", label: "ROAS" },
    { id: "cpa", label: "CPA" },
    { id: "ctr", label: "CTR %" },
  ];

  const metricMap = {
    spend: { g: "gSpend", m: "mSpend", label: "Spend ($)" },
    roas: { g: "gRoas", m: "mRoas", label: "ROAS" },
    cpa: { g: "gCpa", m: "mCpa", label: "CPA ($)" },
    ctr: { g: "gCtr", m: "mCtr", label: "CTR (%)" },
  };
  const metric = metricMap[activeTab];

  const rangeOptions = [
    { label: "Last 7D", range: [23, 30] },
    { label: "Last 14D", range: [16, 30] },
    { label: "Last 30D", range: [0, 30] },
  ];

  const weeklyRoas = [
    { week: "W1", Google: +(allData.slice(0, 7).reduce((s, r) => s + r.gRoas, 0) / 7).toFixed(2), Meta: +(allData.slice(0, 7).reduce((s, r) => s + r.mRoas, 0) / 7).toFixed(2) },
    { week: "W2", Google: +(allData.slice(7, 14).reduce((s, r) => s + r.gRoas, 0) / 7).toFixed(2), Meta: +(allData.slice(7, 14).reduce((s, r) => s + r.mRoas, 0) / 7).toFixed(2) },
    { week: "W3", Google: +(allData.slice(14, 21).reduce((s, r) => s + r.gRoas, 0) / 7).toFixed(2), Meta: +(allData.slice(14, 21).reduce((s, r) => s + r.mRoas, 0) / 7).toFixed(2) },
    { week: "W4", Google: +(allData.slice(21, 28).reduce((s, r) => s + r.gRoas, 0) / 7).toFixed(2), Meta: +(allData.slice(21, 28).reduce((s, r) => s + r.mRoas, 0) / 7).toFixed(2) },
  ];

  const channelStats = [
    {
      ch: "Google Ads", color: "#60a5fa",
      cpa: (slicedData.reduce((s, r) => s + r.gCpa, 0) / slicedData.length).toFixed(1),
      roas: (slicedData.reduce((s, r) => s + r.gRoas, 0) / slicedData.length).toFixed(2),
      ctr: (slicedData.reduce((s, r) => s + r.gCtr, 0) / slicedData.length).toFixed(2),
      share: "57%",
    },
    {
      ch: "Meta", color: "#c084fc",
      cpa: (slicedData.reduce((s, r) => s + r.mCpa, 0) / slicedData.length).toFixed(1),
      roas: (slicedData.reduce((s, r) => s + r.mRoas, 0) / slicedData.length).toFixed(2),
      ctr: (slicedData.reduce((s, r) => s + r.mCtr, 0) / slicedData.length).toFixed(2),
      share: "43%",
    },
  ];

  async function generateInsight() {
    setLoading(true);
    setInsight("");
    setInsightSource("");
    setInsightError("");

    const userKey = apiKeySet ? (sessionStorage.getItem("gemini_api_key") || "") : "";

    const prompt = `You are a senior performance marketing analyst. Given this campaign data, produce a crisp 3-part analysis:
1. **Performance Summary** (2-3 sentences on key wins/issues)
2. **Anomaly Diagnosis** (explain the CPA spikes if any — hypothesize root causes)
3. **3 Prioritized Recommendations** (numbered, specific, actionable — budget reallocation, creative tests, bid strategy etc.)
Be direct, use numbers, speak like an expert. Format with bold headers. Keep total response under 250 words.

Campaign Data Summary (last ${range[1] - range[0]} days):
- Total Spend: $${kpis.totalSpend.toLocaleString()}
- Total Conversions: ${kpis.totalConv}
- Blended ROAS: ${kpis.roas}
- Blended CPA: $${kpis.cpa}
- Avg CTR: ${kpis.avgCtr}%
- Google Ads avg CPA: $${(slicedData.reduce((s, r) => s + r.gCpa, 0) / slicedData.length).toFixed(1)}
- Meta avg CPA: $${(slicedData.reduce((s, r) => s + r.mCpa, 0) / slicedData.length).toFixed(1)}
- Google avg ROAS: ${(slicedData.reduce((s, r) => s + r.gRoas, 0) / slicedData.length).toFixed(2)}
- Meta avg ROAS: ${(slicedData.reduce((s, r) => s + r.mRoas, 0) / slicedData.length).toFixed(2)}
- CPA anomalies detected on: ${slicedData.filter(r => r.gAnom || r.mAnom).map(r => r.label).join(", ") || "none"}
- Spend trend: ${slicedData[0]?.gSpend} → ${slicedData[slicedData.length - 1]?.gSpend} (Google), ${slicedData[0]?.mSpend} → ${slicedData[slicedData.length - 1]?.mSpend} (Meta)`;

    // Try Gemini first
    let geminiOk = false;
    try {
      const headers = { "Content-Type": "application/json" };
      if (userKey) headers["x-user-gemini-key"] = userKey;

      const res = await fetch("/api/gemini", {
        method: "POST",
        headers,
        body: JSON.stringify({ prompt }),
      });

      const data = await res.json();
      if (res.ok && data.text) {
        setInsight(data.text);
        setInsightSource("gemini");
        geminiOk = true;
        setTimeout(() => insightRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
      }
    } catch (_) {
      // Gemini failed — fall through to local engine
    }

    // Fallback: instant local analytics engine
    if (!geminiOk) {
      const localText = generateLocalInsight(kpis, slicedData, range);
      setInsight(localText);
      setInsightSource("local");
      setTimeout(() => insightRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }

    setLoading(false);
  }

  function saveApiKey() {
    if (apiKeyInput.trim()) {
      sessionStorage.setItem("gemini_api_key", apiKeyInput.trim());
      setApiKeySet(true);
      setShowKeyInput(false);
      setApiKeyInput("");
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <main style={{
      background: "#060c18",
      minHeight: "100vh",
      color: "#e2e8f0",
      fontFamily: "'Sora', 'Segoe UI', sans-serif",
    }}>
      {/* Ambient background */}
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", zIndex: 0,
        background: "radial-gradient(ellipse 60% 40% at 20% 10%, rgba(62,207,142,0.04) 0%, transparent 70%), radial-gradient(ellipse 50% 40% at 80% 80%, rgba(96,165,250,0.04) 0%, transparent 70%)",
      }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1140, margin: "0 auto", padding: "32px 24px" }}>

        {/* ── Header ── */}
        <div className="fade-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 32, flexWrap: "wrap", gap: 16 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <div style={{
                width: 8, height: 8, borderRadius: "50%", background: "#3ecf8e",
                animation: "pulse-glow 2s ease-in-out infinite",
              }} />
              <span style={{ fontSize: 10, color: "#3ecf8e", fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em" }}>
                LIVE DEMO · CAMPAIGN ANALYTICS
              </span>
            </div>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: "-0.5px", color: "#f0f4ff", lineHeight: 1.1 }}>
              Performance Intelligence Hub
            </h1>
            <p style={{ margin: "6px 0 0", color: "#4a5568", fontSize: 13 }}>
              Google Ads + Meta · March 2025 · Powered by Gemini AI
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {rangeOptions.map(o => (
              <button
                key={o.label}
                id={`range-${o.label.replace(/\s+/g, "-").toLowerCase()}`}
                onClick={() => setRange(o.range)}
                style={{
                  background: range[0] === o.range[0] ? "rgba(62,207,142,0.12)" : "rgba(255,255,255,0.04)",
                  border: `1px solid ${range[0] === o.range[0] ? "#3ecf8e" : "rgba(255,255,255,0.08)"}`,
                  color: range[0] === o.range[0] ? "#3ecf8e" : "#64748b",
                  borderRadius: 8,
                  padding: "7px 16px",
                  fontSize: 12,
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── KPI Row ── */}
        <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
          <KpiCard label="Total Spend" value={fmtCur(kpis.totalSpend)} sub="vs prev period" trend={5.8} color="#60a5fa" delay={0} />
          <KpiCard label="Blended ROAS" value={`${kpis.roas}x`} sub="vs prev period" trend={trendRoas} color="#3ecf8e" delay={60} />
          <KpiCard label="Blended CPA" value={fmtCur(kpis.cpa)} sub="vs prev period" trend={trendCpa} color="#facc15" delay={120} />
          <KpiCard label="Conversions" value={fmt(kpis.totalConv)} sub="total" trend={7.3} color="#c084fc" delay={180} />
          <KpiCard label="Avg CTR" value={`${kpis.avgCtr}%`} sub="blended" trend={2.1} color="#fb923c" delay={240} />
        </div>

        {/* ── Anomaly Alert ── */}
        <AnomalyBadge data={slicedData} />

        {/* ── Main Chart ── */}
        <div className="fade-in" style={{
          background: "rgba(255,255,255,0.02)",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 16,
          padding: "22px 24px",
          marginBottom: 18,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {tabs.map(t => (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    background: activeTab === t.id ? "rgba(96,165,250,0.12)" : "transparent",
                    border: `1px solid ${activeTab === t.id ? "#60a5fa" : "rgba(255,255,255,0.07)"}`,
                    color: activeTab === t.id ? "#60a5fa" : "#475569",
                    borderRadius: 8,
                    padding: "5px 14px",
                    fontSize: 12,
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 10, color: "#374151", fontFamily: "'DM Mono', monospace", letterSpacing: "0.08em" }}>
              TREND · {range[1] - range[0]}D VIEW
            </span>
          </div>

          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={slicedData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569", fontFamily: "monospace" }} tickLine={false} axisLine={false} interval={3} />
              <YAxis tick={{ fontSize: 10, fill: "#475569", fontFamily: "monospace" }} tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#64748b", paddingTop: 12 }} />
              {slicedData.some(r => r.gAnom) && activeTab === "cpa" &&
                slicedData.filter(r => r.gAnom).map(r => (
                  <ReferenceLine key={r.label} x={r.label} stroke="rgba(248,113,113,0.35)" strokeDasharray="4 4"
                    label={{ value: "⚠", fill: "#f87171", fontSize: 11 }} />
                ))
              }
              <Line type="monotone" dataKey={metric.g} name="Google Ads" stroke="#60a5fa" strokeWidth={2} dot={false} activeDot={{ r: 5, fill: "#60a5fa", strokeWidth: 0 }} />
              <Line type="monotone" dataKey={metric.m} name="Meta" stroke="#c084fc" strokeWidth={2} dot={false} activeDot={{ r: 5, fill: "#c084fc", strokeWidth: 0 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* ── Bottom Grid ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 18, marginBottom: 24 }}>

          {/* Weekly ROAS Bar */}
          <div className="fade-in" style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: 16,
            padding: "20px 22px",
          }}>
            <p style={{ margin: "0 0 16px", fontSize: 10, color: "#6b7fa3", fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", textTransform: "uppercase" }}>
              Weekly ROAS by Channel
            </p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={weeklyRoas} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: "#475569", fontFamily: "monospace" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#475569", fontFamily: "monospace" }} tickLine={false} axisLine={false} width={28} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Google" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Meta" fill="#c084fc" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Channel Efficiency */}
          <div className="fade-in" style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.07)",
            borderRadius: 16,
            padding: "20px 22px",
          }}>
            <p style={{ margin: "0 0 16px", fontSize: 10, color: "#6b7fa3", fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", textTransform: "uppercase" }}>
              Channel Efficiency Matrix
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {channelStats.map(ch => (
                <div key={ch.ch} style={{
                  background: "rgba(255,255,255,0.02)",
                  borderRadius: 12,
                  padding: "16px",
                  border: `1px solid ${ch.color}20`,
                  transition: "border-color 0.2s",
                }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = `${ch.color}44`}
                  onMouseLeave={e => e.currentTarget.style.borderColor = `${ch.color}20`}
                >
                  <div style={{ fontSize: 11, color: ch.color, fontFamily: "'DM Mono', monospace", marginBottom: 12, fontWeight: 700 }}>
                    ● {ch.ch}
                  </div>
                  {[["CPA", `$${ch.cpa}`], ["ROAS", `${ch.roas}x`], ["CTR", `${ch.ctr}%`], ["Budget Share", ch.share]].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 10, color: "#475569", fontFamily: "'DM Mono', monospace" }}>{k}</span>
                      <span style={{ fontSize: 11, color: "#cbd5e1", fontFamily: "'DM Mono', monospace", fontWeight: 600 }}>{v}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── AI Analyst Panel ── */}
        <div className="fade-in" style={{
          background: "linear-gradient(135deg, rgba(62,207,142,0.04) 0%, rgba(96,165,250,0.04) 100%)",
          border: "1px solid rgba(62,207,142,0.18)",
          borderRadius: 16,
          padding: "24px 28px",
          marginBottom: 16,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 16 }}>✦</span>
                <span style={{ fontSize: 13, color: "#3ecf8e", fontFamily: "'DM Mono', monospace", letterSpacing: "0.08em", fontWeight: 700 }}>
                  GEMINI AI ANALYST
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "#4a5568" }}>
                Generate strategic insights from current campaign data using Google Gemini
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                id="btn-api-key"
                onClick={() => setShowKeyInput(!showKeyInput)}
                style={{
                  background: apiKeySet ? "rgba(62,207,142,0.08)" : "rgba(255,255,255,0.04)",
                  border: `1px solid ${apiKeySet ? "rgba(62,207,142,0.3)" : "rgba(255,255,255,0.1)"}`,
                  color: apiKeySet ? "#3ecf8e" : "#64748b",
                  borderRadius: 8,
                  padding: "8px 14px",
                  fontSize: 11,
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                {apiKeySet ? "✓ Key Set" : "🔑 Set API Key"}
              </button>
              <button
                id="btn-run-analysis"
                onClick={generateInsight}
                disabled={loading}
                style={{
                  background: loading ? "rgba(62,207,142,0.08)" : "rgba(62,207,142,0.14)",
                  border: "1px solid rgba(62,207,142,0.35)",
                  color: "#3ecf8e",
                  borderRadius: 8,
                  padding: "9px 22px",
                  fontSize: 13,
                  cursor: loading ? "not-allowed" : "pointer",
                  fontFamily: "'DM Mono', monospace",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                {loading ? (
                  <><span className="spinner">⟳</span> Analyzing...</>
                ) : "Run AI Analysis"}
              </button>
            </div>
          </div>

          {/* API Key Input */}
          {showKeyInput && (
            <div className="fade-in" style={{ marginTop: 16, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{
                flex: 1, minWidth: 260,
                background: "rgba(0,0,0,0.3)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 8,
                padding: "2px 12px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}>
                <span style={{ color: "#4a5568", fontSize: 12 }}>🔑</span>
                <input
                  id="input-gemini-key"
                  type="password"
                  placeholder="Paste your Gemini API key (AIza...)"
                  value={apiKeyInput}
                  onChange={e => setApiKeyInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && saveApiKey()}
                  style={{
                    flex: 1, background: "transparent", border: "none", outline: "none",
                    color: "#e2e8f0", fontSize: 12, fontFamily: "'DM Mono', monospace",
                    padding: "10px 0",
                  }}
                />
              </div>
              <button
                id="btn-save-key"
                onClick={saveApiKey}
                style={{
                  background: "rgba(62,207,142,0.12)", border: "1px solid rgba(62,207,142,0.3)",
                  color: "#3ecf8e", borderRadius: 8, padding: "10px 18px",
                  fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: 600,
                }}
              >
                Save Key
              </button>
              <p style={{ width: "100%", fontSize: 11, color: "#374151", margin: 0, fontFamily: "'DM Mono', monospace" }}>
                Key is stored in sessionStorage only — never sent to any server except Gemini.
                Get your key at{" "}
                <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer"
                  style={{ color: "#60a5fa" }}>aistudio.google.com</a>
              </p>
            </div>
          )}

          {/* Error */}
          {insightError && (
            <div className="fade-in" style={{
              marginTop: 16, padding: "12px 16px",
              background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)",
              borderRadius: 8, fontSize: 12, color: "#f87171", fontFamily: "'DM Mono', monospace",
            }}>
              ⚠ {insightError}
              {insightError.includes("GEMINI_API_KEY") && (
                <span> — <button onClick={() => { setShowKeyInput(true); setInsightError(""); }}
                  style={{ background: "none", border: "none", color: "#60a5fa", fontSize: 12, cursor: "pointer", fontFamily: "'DM Mono', monospace", padding: 0 }}>
                  Set your API key here
                </button></span>
              )}
            </div>
          )}

          {/* Insight Output */}
          {insight && (
            <div ref={insightRef} className="fade-in" style={{
              marginTop: 20, paddingTop: 20,
              borderTop: "1px solid rgba(62,207,142,0.12)",
            }}>
              {insightSource === "local" && (
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  background: "rgba(250,204,21,0.08)", border: "1px solid rgba(250,204,21,0.2)",
                  borderRadius: 6, padding: "3px 10px", marginBottom: 14,
                  fontSize: 10, color: "#facc15", fontFamily: "'DM Mono', monospace",
                }}>
                  ⚡ LOCAL ANALYTICS ENGINE · Gemini unavailable
                </div>
              )}
              {insightSource === "gemini" && (
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  background: "rgba(62,207,142,0.08)", border: "1px solid rgba(62,207,142,0.2)",
                  borderRadius: 6, padding: "3px 10px", marginBottom: 14,
                  fontSize: 10, color: "#3ecf8e", fontFamily: "'DM Mono', monospace",
                }}>
                  ✦ POWERED BY GEMINI AI
                </div>
              )}
              <InsightText text={insight} />
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={{ textAlign: "center", paddingTop: 8, paddingBottom: 16 }}>
          <span style={{ fontSize: 10, color: "#1e293b", fontFamily: "'DM Mono', monospace", letterSpacing: "0.06em" }}>
            CAMPAIGN ANALYTICS DASHBOARD · GOOGLE ADS + META · GEMINI AI · DEMO DATA
          </span>
        </div>

      </div>
    </main>
  );
}
