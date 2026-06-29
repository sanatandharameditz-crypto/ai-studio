import { useState, useRef, useEffect } from "react";
import {
  Factory, Package, Users, Wallet, Megaphone, Radio, ScanLine,
  Lock, Sparkles, Send, AlertTriangle, CheckCircle2, Globe,
  ShieldCheck, X, ChevronRight, RotateCcw, PackagePlus, ShoppingCart,
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

/* ---------------------------------------------------------------------- */
/* Demo data — "Anand Namkeen Udyog", a small snacks-manufacturing unit   */
/* ---------------------------------------------------------------------- */

const TIER_ORDER = ["presence", "operate", "grow", "scale"];
const TIER_LABEL = { presence: "Presence", operate: "Operate", grow: "Grow", scale: "Scale" };
const TIER_BLURB = {
  presence: "Website-only — gyms, salons, freelancers",
  operate: "Single location — restaurants, shops",
  grow: "Multi-branch, scaling SMEs",
  scale: "Large factories",
};
const AI_CAP = { presence: 5, operate: 20, grow: 60, scale: Infinity };
const UNLOCK = {
  website: "presence", quicklog: "operate", inventory: "operate",
  workers: "operate", pnl: "operate", production: "grow",
  marketing: "grow", factory: "scale",
};

function tierIndex(t) { return TIER_ORDER.indexOf(t); }
function isUnlocked(moduleKey, tier) { return tierIndex(tier) >= tierIndex(UNLOCK[moduleKey]); }

const RECIPES = {
  fg1: [{ id: "rm1", per: 0.08 }, { id: "rm2", per: 0.05 }, { id: "rm3", per: 1 }],
  fg2: [{ id: "rm1", per: 0.07 }, { id: "rm2", per: 0.06 }, { id: "rm3", per: 1 }],
};

const INITIAL_INVENTORY = [
  { id: "rm1", sku: "RM-001", name: "Besan (Gram Flour)", category: "raw", qty: 120, unit: "kg", threshold: 30, cost: 60 },
  { id: "rm2", sku: "RM-002", name: "Refined Oil", category: "raw", qty: 80, unit: "L", threshold: 20, cost: 140 },
  { id: "rm3", sku: "RM-003", name: "Packaging Pouches", category: "raw", qty: 2000, unit: "pcs", threshold: 500, cost: 1.2 },
  { id: "fg1", sku: "FG-101", name: "Sev (200g pack)", category: "finished", qty: 340, unit: "pcs", threshold: 100, cost: 0, price: 35 },
  { id: "fg2", sku: "FG-102", name: "Bhujia (200g pack)", category: "finished", qty: 210, unit: "pcs", threshold: 100, cost: 0, price: 40 },
];

const INITIAL_WORKERS = [
  { id: "w1", name: "Ramesh Kumar", role: "Machine Operator", wage: 600, present: true },
  { id: "w2", name: "Sita Devi", role: "Packaging", wage: 550, present: true },
  { id: "w3", name: "Iqbal Khan", role: "Supervisor", wage: 750, present: false },
];

const INITIAL_LEADS = [
  { id: "l1", name: "Priya S.", message: "Do you have a monthly membership plan?", time: "10:12 AM" },
  { id: "l2", name: "Arjun M.", message: "Is parking available near the unit?", time: "9:40 AM" },
];

const WEEK_TREND = [
  { day: "Mon", profit: 4200 }, { day: "Tue", profit: 3800 }, { day: "Wed", profit: 5100 },
  { day: "Thu", profit: 4600 }, { day: "Fri", profit: 5300 }, { day: "Sat", profit: 6100 },
];

function fmtINR(n) {
  return "\u20B9" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

async function callClaude(system, user) {
  try {
    const res = await fetch("/api/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system, user }),
    });
    const data = await res.json();
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    return text || "";
  } catch (e) {
    return "";
  }
}

/* ---------------------------------------------------------------------- */

export default function AIStudioPrototype() {
  const [tier, setTier] = useState("grow");
  const [inventory, setInventory] = useState(INITIAL_INVENTORY);
  const [workers, setWorkers] = useState(INITIAL_WORKERS);
  const [leads] = useState(INITIAL_LEADS);
  const [productionLog, setProductionLog] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [activity, setActivity] = useState([
    { id: "a0", time: "9:02 AM", text: "Shift started \u2014 2 of 3 workers marked present", actor: "Owner" },
  ]);
  const [aiUsed, setAiUsed] = useState(0);

  const [quickLogText, setQuickLogText] = useState("");
  const [quickLogBusy, setQuickLogBusy] = useState(false);
  const [quickLogNote, setQuickLogNote] = useState(null);

  const [prodItem, setProdItem] = useState("fg1");
  const [prodUnits, setProdUnits] = useState(50);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: "assistant", text: "Ask me about today's stock, production, or money \u2014 I can see your live dashboard." },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, drawerOpen]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  function logActivity(text, actor = "AI") {
    setActivity((prev) => [
      { id: "a" + Date.now() + Math.random(), time: new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }), text, actor },
      ...prev,
    ].slice(0, 10));
  }
  function pushToast(text, kind = "ok") { setToast({ text, kind, id: Date.now() }); }

  const cap = AI_CAP[tier];
  const usagePct = cap === Infinity ? 0 : Math.min(1, aiUsed / cap);
  const showUpgradeNudge = cap !== Infinity && usagePct >= 0.8;
  const lowStock = inventory.filter((i) => i.qty <= i.threshold);

  const todayLabor = workers.filter((w) => w.present).reduce((s, w) => s + w.wage, 0);
  const todayMaterial = transactions.filter((t) => t.type === "material").reduce((s, t) => s + t.amount, 0);
  const todayRevenue = transactions.filter((t) => t.type === "sale").reduce((s, t) => s + t.amount, 0);
  const todayProfit = todayRevenue - todayMaterial - todayLabor;
  const chartData = [...WEEK_TREND, { day: "Today", profit: Math.round(todayProfit) }];

  function recordSale(id, qty, amountOverride) {
    const item = inventory.find((i) => i.id === id);
    if (!item) return { ok: false, reason: "Item not found" };
    if (item.category !== "finished") return { ok: false, reason: `${item.name} isn't a sellable item` };
    if (item.qty < qty) return { ok: false, reason: `Only ${item.qty} ${item.unit} of ${item.name} left` };
    const amount = amountOverride || qty * (item.price || 0);
    setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, qty: i.qty - qty } : i)));
    setTransactions((prev) => [...prev, { id: "t" + Date.now(), type: "sale", amount, note: `${qty} ${item.unit} ${item.name}` }]);
    logActivity(`Sold ${qty} ${item.unit} ${item.name} \u2014 ${fmtINR(amount)}`, "AI");
    return { ok: true, summary: `Logged sale: ${qty} ${item.unit} ${item.name} for ${fmtINR(amount)}.` };
  }
  function restock(id, qty) {
    const item = inventory.find((i) => i.id === id);
    if (!item) return { ok: false, reason: "Item not found" };
    setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, qty: i.qty + qty } : i)));
    logActivity(`Restocked ${qty} ${item.unit} ${item.name}`, "AI");
    return { ok: true, summary: `Logged restock: +${qty} ${item.unit} ${item.name}.` };
  }
  function runProduction(id, units) {
    const item = inventory.find((i) => i.id === id);
    if (!item || item.category !== "finished") return { ok: false, reason: "Pick a finished product to produce" };
    const recipe = RECIPES[id] || [];
    for (const r of recipe) {
      const rm = inventory.find((i) => i.id === r.id);
      const need = r.per * units;
      if (!rm || rm.qty < need) return { ok: false, reason: `Not enough ${rm ? rm.name : r.id} \u2014 need ${need.toFixed(1)}, have ${rm ? rm.qty.toFixed(1) : 0}` };
    }
    let materialCost = 0;
    setInventory((prev) => prev.map((i) => {
      const r = recipe.find((r) => r.id === i.id);
      if (r) { const used = r.per * units; materialCost += used * i.cost; return { ...i, qty: +(i.qty - used).toFixed(2) }; }
      if (i.id === id) return { ...i, qty: i.qty + units };
      return i;
    }));
    setTransactions((prev) => [...prev, { id: "t" + Date.now(), type: "material", amount: materialCost, note: `Production: ${units} ${item.name}` }]);
    setProductionLog((prev) => [...prev, { id: "p" + Date.now(), item: item.name, units, time: new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) }]);
    logActivity(`Produced ${units} ${item.unit} ${item.name} \u2014 raw materials auto-deducted (${fmtINR(materialCost)})`, "Automation");
    return { ok: true, summary: `Logged production: +${units} ${item.unit} ${item.name}, raw materials deducted automatically.` };
  }
  function toggleWorker(id) {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, present: !w.present } : w)));
  }
  function resetDemo() {
    setInventory(INITIAL_INVENTORY); setWorkers(INITIAL_WORKERS); setProductionLog([]);
    setTransactions([]); setAiUsed(0);
    setActivity([{ id: "a0", time: "9:02 AM", text: "Shift started \u2014 2 of 3 workers marked present", actor: "Owner" }]);
    setChatMessages([{ role: "assistant", text: "Ask me about today's stock, production, or money \u2014 I can see your live dashboard." }]);
    pushToast("Demo data reset.", "ok");
  }

  async function handleQuickLog() {
    if (!quickLogText.trim() || quickLogBusy) return;
    if (aiUsed >= cap) { pushToast("AI query limit reached for today on this plan.", "warn"); return; }
    setQuickLogBusy(true); setQuickLogNote(null);
    const itemList = inventory.map((i) => `${i.id}: ${i.name} (${i.category}, ${i.qty} ${i.unit} in stock${i.price ? `, sells for \u20B9${i.price}` : ""})`).join("\n");
    const system = `You are a parser for a small factory's logging tool. Current inventory:\n${itemList}\n\nRead the owner's message and reply with ONLY a JSON object, no markdown fences, no explanation, in this exact shape:\n{"action":"sale"|"restock"|"production"|"unclear","itemId":"<id from the list above or null>","quantity":<number or null>,"amount":<number or null>,"summary":"<one short plain-English sentence describing what you understood>"}\nUse "sale" for something sold to a customer, "restock" for raw material that arrived, "production" for finished goods made on the floor. Use "unclear" if you can't confidently match an item.`;
    const raw = await callClaude(system, quickLogText);
    setAiUsed((n) => n + 1);
    let parsed = null;
    try { const m = raw.match(/\{[\s\S]*\}/); parsed = JSON.parse(m ? m[0] : raw); } catch (e) { parsed = null; }
    if (!parsed || parsed.action === "unclear" || !parsed.itemId) {
      setQuickLogNote({ kind: "warn", text: "Couldn't quite place that \u2014 try naming the item directly, like \u201Csold 5 Sev packets for 175\u201D." });
      setQuickLogBusy(false); return;
    }
    if (parsed.action === "production" && !isUnlocked("production", tier)) {
      setQuickLogNote({ kind: "lock", text: "That reads like a production log \u2014 Production tracking unlocks on the Grow plan.", tierNeeded: "grow" });
      setQuickLogBusy(false); return;
    }
    let result;
    if (parsed.action === "sale") result = recordSale(parsed.itemId, parsed.quantity || 1, parsed.amount);
    else if (parsed.action === "restock") result = restock(parsed.itemId, parsed.quantity || 1);
    else if (parsed.action === "production") result = runProduction(parsed.itemId, parsed.quantity || 1);
    if (result && result.ok) {
      setQuickLogNote({ kind: "ok", text: parsed.summary || result.summary });
      setQuickLogText(""); pushToast(result.summary, "ok");
    } else {
      setQuickLogNote({ kind: "warn", text: (result && result.reason) || "Couldn't apply that action." });
    }
    setQuickLogBusy(false);
  }

  async function handleChatSend() {
    const q = chatInput.trim();
    if (!q || chatBusy) return;
    if (aiUsed >= cap) { pushToast("AI query limit reached for today on this plan.", "warn"); return; }
    setChatMessages((prev) => [...prev, { role: "user", text: q }]);
    setChatInput(""); setChatBusy(true);
    const snapshot = {
      tier,
      inventory: isUnlocked("inventory", tier) ? inventory.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, lowStock: i.qty <= i.threshold })) : "locked on this plan",
      workersPresentToday: isUnlocked("workers", tier) ? workers.filter((w) => w.present).map((w) => w.name) : "locked on this plan",
      todayRevenue: isUnlocked("pnl", tier) ? todayRevenue : "locked on this plan",
      todayProfit: isUnlocked("pnl", tier) ? todayProfit : "locked on this plan",
      productionToday: isUnlocked("production", tier) ? productionLog : "locked on this plan",
      websiteLeads: leads,
    };
    const system = `You are the AI assistant inside "Karkhana", an AI Studio dashboard for a small Indian snacks-manufacturing business called Anand Namkeen Udyog. You can see this live data snapshot:\n${JSON.stringify(snapshot)}\nAnswer the owner's question in 2-4 short, plain sentences, using real numbers from the snapshot where relevant. If something is locked on their current plan, say so briefly and name which plan unlocks it, without being pushy.`;
    const reply = await callClaude(system, q);
    setAiUsed((n) => n + 1);
    setChatMessages((prev) => [...prev, { role: "assistant", text: reply || "Couldn't reach the AI assistant just now \u2014 try again in a moment." }]);
    setChatBusy(false);
  }

  const recipePreview = (RECIPES[prodItem] || []).map((r) => {
    const rm = inventory.find((i) => i.id === r.id);
    const need = +(r.per * prodUnits).toFixed(2);
    return { name: rm ? rm.name : r.id, need, unit: rm ? rm.unit : "", short: rm ? rm.qty < need : false };
  });

  return (
    <div className="ks-app" style={{ minHeight: "100%" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;600;700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        .ks-app {
          --bg:#1E1B16; --panel:#272219; --panel2:#2F291E; --line:rgba(241,234,217,0.13);
          --ink:#F1EAD9; --ink-dim:#B8AE9C; --brass:#D2A35C; --brass-soft:rgba(210,163,92,0.16);
          --teal:#6FB39B; --teal-soft:rgba(111,179,155,0.16); --red:#D17872; --red-soft:rgba(209,120,114,0.16);
          background: var(--bg); color: var(--ink); font-family:'Inter',sans-serif;
        }
        .ks-disp { font-family:'Rajdhani',sans-serif; letter-spacing:0.02em; }
        .ks-mono { font-family:'IBM Plex Mono',monospace; }
        .ks-card { position:relative; background:var(--panel); border:1px solid var(--line); border-radius:14px; padding-top:26px; overflow:hidden; }
        .ks-card::before { content:""; position:absolute; top:12px; left:18px; right:18px; height:1px;
          background-image: radial-gradient(circle, var(--bg) 1.4px, transparent 1.6px); background-size:9px 1px; opacity:0.95; }
        .ks-stamp { position:absolute; top:-12px; left:18px; width:42px; height:42px; border-radius:50%;
          border:2px dashed var(--brass); display:flex; align-items:center; justify-content:center;
          background:var(--panel); transform:rotate(-7deg); }
        .ks-tierbtn { font-family:'Rajdhani',sans-serif; font-weight:600; letter-spacing:0.03em; border:1px solid var(--line);
          background:transparent; color:var(--ink-dim); padding:6px 12px; border-radius:8px; cursor:pointer; transition:all .15s ease; }
        .ks-tierbtn:hover { color:var(--ink); border-color:var(--brass); }
        .ks-tierbtn.active { background:var(--brass); color:#211C14; border-color:var(--brass); }
        .ks-btn { font-weight:600; border-radius:9px; padding:8px 14px; cursor:pointer; border:1px solid transparent;
          background:var(--brass); color:#211C14; transition:transform .12s ease, opacity .12s ease; }
        .ks-btn:hover { opacity:0.92; }
        .ks-btn:disabled { opacity:0.45; cursor:not-allowed; }
        .ks-btn-ghost { font-size:12px; border:1px solid var(--brass); color:var(--brass); background:transparent;
          padding:5px 10px; border-radius:7px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; }
        .ks-btn-ghost:hover { background:var(--brass-soft); }
        .ks-input { background:var(--panel2); border:1px solid var(--line); color:var(--ink); border-radius:8px;
          padding:8px 10px; font-family:'Inter',sans-serif; font-size:13px; width:100%; }
        .ks-input:focus { outline:none; border-color:var(--brass); }
        .ks-chip { font-size:11px; font-family:'IBM Plex Mono',monospace; border-radius:6px; padding:2px 7px; display:inline-flex; align-items:center; gap:4px; }
        @keyframes ksFadeUp { from{opacity:0; transform:translateY(8px);} to{opacity:1; transform:translateY(0);} }
        .ks-anim { animation: ksFadeUp 0.45s ease both; }
        @keyframes ksSlide { from{ transform:translateX(100%); } to { transform:translateX(0); } }
        .ks-drawer { animation: ksSlide 0.28s ease both; }
        .ks-scroll::-webkit-scrollbar { width:6px; }
        .ks-scroll::-webkit-scrollbar-thumb { background:var(--line); border-radius:3px; }
      `}</style>

      {/* Top bar */}
      <div className="px-4 md:px-8 pt-6 pb-4 border-b" style={{ borderColor: "var(--line)" }}>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center rounded-lg" style={{ width: 40, height: 40, background: "var(--brass-soft)", border: "1px solid var(--brass)" }}>
              <Factory size={20} style={{ color: "var(--brass)" }} />
            </div>
            <div>
              <div className="ks-disp text-2xl font-bold" style={{ color: "var(--ink)" }}>KARKHANA</div>
              <div className="text-xs" style={{ color: "var(--ink-dim)" }}>AI Studio for Business Management &middot; demo workspace: Anand Namkeen Udyog</div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {TIER_ORDER.map((t) => (
              <button key={t} onClick={() => setTier(t)} className={`ks-tierbtn ${tier === t ? "active" : ""}`} title={TIER_BLURB[t]}>
                {TIER_LABEL[t]}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs mt-2" style={{ color: "var(--ink-dim)" }}>{TIER_BLURB[tier]} &mdash; current plan</p>
      </div>

      {/* Stats ticker */}
      <div className="px-4 md:px-8 py-3 flex flex-wrap gap-3 border-b" style={{ borderColor: "var(--line)", background: "var(--panel2)" }}>
        <span className="ks-chip ks-mono" style={{ background: "var(--brass-soft)", color: "var(--brass)" }}>
          <Sparkles size={12} /> AI queries: {aiUsed}/{cap === Infinity ? "\u221E" : cap}
        </span>
        <span className="ks-chip ks-mono" style={{ background: lowStock.length ? "var(--red-soft)" : "var(--teal-soft)", color: lowStock.length ? "var(--red)" : "var(--teal)" }}>
          <AlertTriangle size={12} /> Low stock: {lowStock.length}
        </span>
        <span className="ks-chip ks-mono" style={{ background: "var(--teal-soft)", color: "var(--teal)" }}>
          <Wallet size={12} /> Today's profit: {fmtINR(todayProfit)}
        </span>
        <span className="ks-chip ks-mono" style={{ background: "var(--panel)", color: "var(--ink-dim)", border: "1px solid var(--line)" }}>
          Modules unlocked: {Object.keys(UNLOCK).filter((k) => isUnlocked(k, tier)).length}/{Object.keys(UNLOCK).length}
        </span>
        <button onClick={resetDemo} className="ks-btn-ghost ml-auto"><RotateCcw size={12} /> Reset demo</button>
      </div>

      {/* Upgrade nudge banner */}
      {showUpgradeNudge && (
        <div className="ks-anim mx-4 md:mx-8 mt-4 px-4 py-3 rounded-lg flex items-center gap-3" style={{ background: "var(--brass-soft)", border: "1px solid var(--brass)" }}>
          <Sparkles size={16} style={{ color: "var(--brass)", flexShrink: 0 }} />
          <p className="text-sm" style={{ color: "var(--ink)" }}>
            You've used {aiUsed} of {cap} AI queries today on the {TIER_LABEL[tier]} plan &mdash; usage like this usually means the next tier pays for itself in saved AI quota alone.
          </p>
          {tierIndex(tier) < 3 && (
            <button className="ks-btn-ghost ml-auto whitespace-nowrap" onClick={() => setTier(TIER_ORDER[tierIndex(tier) + 1])}>
              Try {TIER_LABEL[TIER_ORDER[tierIndex(tier) + 1]]} <ChevronRight size={12} />
            </button>
          )}
        </div>
      )}

      {/* Quick log bar */}
      <div className="px-4 md:px-8 mt-4">
        <div className="ks-card ks-anim p-4" style={{ paddingTop: 16 }}>
          {!isUnlocked("quicklog", tier) ? (
            <LockedRow tierNeeded="operate" label="Quick Log (type it like you'd text it)" onTry={() => setTier("operate")} />
          ) : (
            <>
              <div className="flex items-center gap-2 mb-2">
                <Radio size={14} style={{ color: "var(--brass)" }} />
                <span className="ks-disp text-sm font-semibold" style={{ color: "var(--ink)" }}>Quick Log</span>
                <span className="text-xs" style={{ color: "var(--ink-dim)" }}>&mdash; type a sale, restock, or production update in plain English</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  className="ks-input" placeholder='e.g. "sold 6 Sev packets for 210" or "made 150 Bhujia"'
                  value={quickLogText} onChange={(e) => setQuickLogText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleQuickLog()}
                />
                <button className="ks-btn flex items-center gap-1 justify-center" disabled={quickLogBusy} onClick={handleQuickLog}>
                  {quickLogBusy ? "Reading\u2026" : <>Log <Send size={14} /></>}
                </button>
              </div>
              {quickLogNote && (
                <div className="mt-2 text-sm flex items-center gap-2" style={{ color: quickLogNote.kind === "ok" ? "var(--teal)" : quickLogNote.kind === "lock" ? "var(--brass)" : "var(--red)" }}>
                  {quickLogNote.kind === "ok" ? <CheckCircle2 size={14} /> : quickLogNote.kind === "lock" ? <Lock size={14} /> : <AlertTriangle size={14} />}
                  <span>{quickLogNote.text}</span>
                  {quickLogNote.kind === "lock" && (
                    <button className="ks-btn-ghost" onClick={() => setTier(quickLogNote.tierNeeded)}>Try {TIER_LABEL[quickLogNote.tierNeeded]}</button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Module grid */}
      <div className="px-4 md:px-8 py-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">

        {/* Website & Storefront */}
        <ModuleCard stamp={<Globe size={16} style={{ color: "var(--brass)" }} />} title="Website & Storefront" code="WEB">
          <p className="text-sm mb-3" style={{ color: "var(--ink-dim)" }}>Public-facing site, AI-answered FAQs, and storefront leads.</p>
          <div className="space-y-2">
            {leads.map((l) => (
              <div key={l.id} className="text-xs p-2 rounded" style={{ background: "var(--panel2)" }}>
                <span className="font-semibold" style={{ color: "var(--ink)" }}>{l.name}</span>
                <span className="ks-mono" style={{ color: "var(--ink-dim)" }}> &middot; {l.time}</span>
                <p style={{ color: "var(--ink-dim)" }}>{l.message}</p>
              </div>
            ))}
          </div>
        </ModuleCard>

        {/* Inventory */}
        <ModuleCard stamp={<Package size={16} style={{ color: "var(--brass)" }} />} title="Inventory" code="INV"
          locked={!isUnlocked("inventory", tier)} tierNeeded="operate" onTry={() => setTier("operate")}>
          <div className="space-y-1.5">
            {inventory.map((it) => (
              <div key={it.id} className="flex items-center justify-between text-sm p-1.5 rounded" style={{ background: it.qty <= it.threshold ? "var(--red-soft)" : "transparent" }}>
                <div>
                  <span className="ks-mono text-xs" style={{ color: "var(--ink-dim)" }}>{it.sku}</span>{" "}
                  <span style={{ color: "var(--ink)" }}>{it.name}</span>
                </div>
                <span className="ks-mono" style={{ color: it.qty <= it.threshold ? "var(--red)" : "var(--ink-dim)" }}>
                  {it.qty.toFixed(it.qty % 1 ? 1 : 0)} {it.unit}
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <button className="ks-btn-ghost flex-1 justify-center" onClick={() => { const r = recordSale("fg1", 5); pushToast(r.ok ? r.summary : r.reason, r.ok ? "ok" : "warn"); }}>
              <ScanLine size={12} /> Scan sale (5 Sev)
            </button>
            <button className="ks-btn-ghost flex-1 justify-center" onClick={() => { const r = restock("rm1", 20); pushToast(r.ok ? r.summary : r.reason, r.ok ? "ok" : "warn"); }}>
              <PackagePlus size={12} /> Restock besan
            </button>
          </div>
        </ModuleCard>

        {/* Workers */}
        <ModuleCard stamp={<Users size={16} style={{ color: "var(--brass)" }} />} title="Worker Management" code="WRK"
          locked={!isUnlocked("workers", tier)} tierNeeded="operate" onTry={() => setTier("operate")}>
          <div className="space-y-2">
            {workers.map((w) => (
              <label key={w.id} className="flex items-center justify-between text-sm cursor-pointer">
                <div>
                  <span style={{ color: "var(--ink)" }}>{w.name}</span>{" "}
                  <span className="text-xs" style={{ color: "var(--ink-dim)" }}>&middot; {w.role}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="ks-mono text-xs" style={{ color: "var(--ink-dim)" }}>{fmtINR(w.wage)}/day</span>
                  <input type="checkbox" checked={w.present} onChange={() => toggleWorker(w.id)} />
                </div>
              </label>
            ))}
          </div>
          <p className="text-xs mt-3" style={{ color: "var(--ink-dim)" }}>Today's labor cost: <span className="ks-mono" style={{ color: "var(--ink)" }}>{fmtINR(todayLabor)}</span></p>
        </ModuleCard>

        {/* Production */}
        <ModuleCard stamp={<Factory size={16} style={{ color: "var(--brass)" }} />} title="Production" code="PRD"
          locked={!isUnlocked("production", tier)} tierNeeded="grow" onTry={() => setTier("grow")}>
          <div className="flex gap-2 mb-2">
            <select className="ks-input" value={prodItem} onChange={(e) => setProdItem(e.target.value)}>
              {inventory.filter((i) => i.category === "finished").map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <input type="number" min="1" className="ks-input" style={{ width: 90 }} value={prodUnits} onChange={(e) => setProdUnits(+e.target.value || 0)} />
          </div>
          <div className="text-xs space-y-0.5 mb-2" style={{ color: "var(--ink-dim)" }}>
            {recipePreview.map((r, idx) => (
              <div key={idx} style={{ color: r.short ? "var(--red)" : "var(--ink-dim)" }}>
                uses {r.need} {r.unit} {r.name}{r.short ? " \u2014 not enough!" : ""}
              </div>
            ))}
          </div>
          <button className="ks-btn w-full" onClick={() => { const r = runProduction(prodItem, prodUnits); pushToast(r.ok ? r.summary : r.reason, r.ok ? "ok" : "warn"); }}>
            Log production
          </button>
          {productionLog.length > 0 && (
            <p className="text-xs mt-2" style={{ color: "var(--ink-dim)" }}>Last: {productionLog[productionLog.length - 1].time} &mdash; +{productionLog[productionLog.length - 1].units} {productionLog[productionLog.length - 1].item}</p>
          )}
        </ModuleCard>

        {/* P&L */}
        <ModuleCard stamp={<Wallet size={16} style={{ color: "var(--brass)" }} />} title="Profit & Loss" code="P&L"
          locked={!isUnlocked("pnl", tier)} tierNeeded="operate" onTry={() => setTier("operate")}>
          <div className="grid grid-cols-3 gap-2 mb-3 text-center">
            <div><div className="text-xs" style={{ color: "var(--ink-dim)" }}>Revenue</div><div className="ks-mono text-sm" style={{ color: "var(--teal)" }}>{fmtINR(todayRevenue)}</div></div>
            <div><div className="text-xs" style={{ color: "var(--ink-dim)" }}>Costs</div><div className="ks-mono text-sm" style={{ color: "var(--red)" }}>{fmtINR(todayMaterial + todayLabor)}</div></div>
            <div><div className="text-xs" style={{ color: "var(--ink-dim)" }}>Profit</div><div className="ks-mono text-sm" style={{ color: "var(--ink)" }}>{fmtINR(todayProfit)}</div></div>
          </div>
          <div style={{ height: 90 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid stroke="rgba(241,234,217,0.08)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: "#B8AE9C", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip contentStyle={{ background: "#272219", border: "1px solid #3a3327", fontSize: 12 }} labelStyle={{ color: "#F1EAD9" }} />
                <Line type="monotone" dataKey="profit" stroke="#D2A35C" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ModuleCard>

        {/* Marketing */}
        <ModuleCard stamp={<Megaphone size={16} style={{ color: "var(--brass)" }} />} title="Marketing" code="MKT"
          locked={!isUnlocked("marketing", tier)} tierNeeded="grow" onTry={() => setTier("grow")}>
          <div className="space-y-2 text-sm">
            <Row label="Spend this week" value={fmtINR(2400)} />
            <Row label="Leads generated" value="2" />
            <Row label="Cost per lead" value={fmtINR(1200)} />
          </div>
          <p className="text-xs mt-3" style={{ color: "var(--ink-dim)" }}>AI-calculated ROI metrics feed directly into the P&amp;L revenue line.</p>
        </ModuleCard>

        {/* Factory depth */}
        <ModuleCard stamp={<ShieldCheck size={16} style={{ color: "var(--brass)" }} />} title="Factory Depth" code="FAC"
          locked={!isUnlocked("factory", tier)} tierNeeded="scale" onTry={() => setTier("scale")}>
          <div className="space-y-2 text-sm">
            <Row label="Top supplier" value="Shree Oil Traders \u2014 98% on-time" />
            <Row label="Open safety incidents" value="0" />
            <Row label="Audit log entries today" value={String(activity.length)} />
          </div>
        </ModuleCard>

        {/* Activity / audit trail */}
        <div className="ks-card ks-anim p-4 md:col-span-2 lg:col-span-1">
          <div className="ks-stamp"><ScanLine size={16} style={{ color: "var(--brass)" }} /></div>
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="ks-disp text-base font-semibold" style={{ color: "var(--ink)" }}>Activity Trail</h3>
            <span className="ks-mono text-xs" style={{ color: "var(--ink-dim)" }}>AUD</span>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto ks-scroll pr-1">
            {activity.map((a) => (
              <div key={a.id} className="text-xs flex gap-2">
                <span className="ks-mono" style={{ color: "var(--ink-dim)", flexShrink: 0 }}>{a.time}</span>
                <span style={{ color: "var(--ink)" }}>{a.text}</span>
                <span className="ks-chip ks-mono ml-auto" style={{ background: a.actor === "Owner" ? "var(--panel2)" : "var(--brass-soft)", color: a.actor === "Owner" ? "var(--ink-dim)" : "var(--brass)", flexShrink: 0 }}>{a.actor}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 md:px-8 pb-8 text-xs" style={{ color: "var(--ink-dim)" }}>
        Prototype &middot; data lives in this session only and resets on reload. The AI assistant and Quick Log make real calls to Claude; everything else (Sheets/n8n) is simulated with local state for this demo.
      </div>

      {/* Floating AI button */}
      <button
        onClick={() => setDrawerOpen(true)}
        className="fixed bottom-6 right-6 flex items-center gap-2 ks-btn shadow-lg"
        style={{ boxShadow: "0 6px 20px rgba(0,0,0,0.35)" }}
      >
        <Radio size={16} /> AI Supervisor
      </button>

      {/* Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(0,0,0,0.45)" }} onClick={() => setDrawerOpen(false)}>
          <div className="ks-drawer w-full sm:w-96 h-full flex flex-col" style={{ background: "var(--panel)" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--line)" }}>
              <div className="flex items-center gap-2">
                <Radio size={16} style={{ color: "var(--brass)" }} />
                <span className="ks-disp font-semibold" style={{ color: "var(--ink)" }}>AI Supervisor</span>
              </div>
              <button onClick={() => setDrawerOpen(false)}><X size={18} style={{ color: "var(--ink-dim)" }} /></button>
            </div>
            <div className="flex-1 overflow-y-auto ks-scroll p-4 space-y-3">
              {chatMessages.map((m, idx) => (
                <div key={idx} className="text-sm p-2.5 rounded-lg"
                  style={{ background: m.role === "user" ? "var(--brass-soft)" : "var(--panel2)", color: "var(--ink)", marginLeft: m.role === "user" ? "auto" : 0, maxWidth: "90%" }}>
                  {m.text}
                </div>
              ))}
              {chatBusy && <div className="text-sm" style={{ color: "var(--ink-dim)" }}>Thinking{"\u2026"}</div>}
              <div ref={chatEndRef} />
            </div>
            <div className="p-3 border-t flex gap-2" style={{ borderColor: "var(--line)" }}>
              <input className="ks-input" placeholder="How much stock is left of Sev?" value={chatInput}
                onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleChatSend()} />
              <button className="ks-btn" disabled={chatBusy} onClick={handleChatSend}><Send size={14} /></button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 ks-anim px-4 py-2 rounded-lg text-sm flex items-center gap-2"
          style={{ background: toast.kind === "ok" ? "var(--teal-soft)" : "var(--red-soft)", border: `1px solid ${toast.kind === "ok" ? "var(--teal)" : "var(--red)"}`, color: "var(--ink)" }}>
          {toast.kind === "ok" ? <CheckCircle2 size={14} style={{ color: "var(--teal)" }} /> : <AlertTriangle size={14} style={{ color: "var(--red)" }} />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Small presentational helpers                                           */
/* ---------------------------------------------------------------------- */

function ModuleCard({ stamp, title, code, locked, tierNeeded, onTry, children }) {
  return (
    <div className="ks-card ks-anim p-4" style={{ minHeight: 180 }}>
      <div className="ks-stamp">{stamp}</div>
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="ks-disp text-base font-semibold" style={{ color: "var(--ink)" }}>{title}</h3>
        <span className="ks-mono text-xs" style={{ color: "var(--ink-dim)" }}>{code}</span>
      </div>
      {children}
      {locked && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center"
          style={{ background: "rgba(30,27,22,0.92)", backdropFilter: "blur(1px)" }}>
          <Lock size={20} style={{ color: "var(--brass)" }} />
          <p className="text-sm" style={{ color: "var(--ink-dim)" }}>
            Unlocks on the <span style={{ color: "var(--ink)" }}>{TIER_LABEL[tierNeeded]}</span> plan
          </p>
          <button className="ks-btn-ghost" onClick={onTry}>Try {TIER_LABEL[tierNeeded]} <ChevronRight size={12} /></button>
        </div>
      )}
    </div>
  );
}

function LockedRow({ tierNeeded, label, onTry }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Lock size={14} style={{ color: "var(--brass)" }} />
        <span className="text-sm" style={{ color: "var(--ink-dim)" }}>{label} &mdash; unlocks on {TIER_LABEL[tierNeeded]}</span>
      </div>
      <button className="ks-btn-ghost" onClick={onTry}>Try {TIER_LABEL[tierNeeded]}</button>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span style={{ color: "var(--ink-dim)" }}>{label}</span>
      <span className="ks-mono" style={{ color: "var(--ink)" }}>{value}</span>
    </div>
  );
}
