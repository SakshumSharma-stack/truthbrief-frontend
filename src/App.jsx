import { useState, useEffect, useRef } from "react"
import axios from "axios"
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, LineChart, Line, Area, AreaChart } from "recharts"
import { Search, Download, TrendingUp, TrendingDown, Minus, Copy, Check, ChevronDown, ChevronUp, ExternalLink, User, Building2 } from "lucide-react"

const AMBER = "#f5a623"
const AMBER_GLOW = "rgba(245,166,35,0.15)"
const AMBER_BRIGHT = "rgba(245,166,35,0.3)"
const BG = "#1a1814"
const CARD = "#211f1b"
const CARD2 = "#2a2720"
const BORDER = "#3a3630"
const TEXT = "#e8e0d0"
const TEXT_DIM = "#8a8070"
const CHART_COLORS = ["#f5a623", "#e8813a", "#d4694e", "#b85555", "#8a3a3a"]

function parseSection(text, header) {
  const pattern = new RegExp(`##\\s*${header}\\s*\\n([\\s\\S]*?)(?=\\n##|$)`, 'i')
  const match = text.match(pattern)
  return match ? match[1].trim() : ""
}
function parseSnapshot(text) {
  const fields = {}
  const keys = ["Founded", "Founders", "HQ", "Stage", "Total Funding", "Valuation", "Team Size", "Investors"]
  keys.forEach(key => {
    const m = text.match(new RegExp(`-\\s*${key}:\\s*(.+)`, 'i'))
    if (m) fields[key] = m[1].trim()
  })
  return fields
}
function parseSwot(text) {
  const swot = { Strengths: [], Weaknesses: [], Opportunities: [], Threats: [] }
  Object.keys(swot).forEach(key => {
    const m = text.match(new RegExp(`${key}:\\s*\\n([\\s\\S]*?)(?=\\n(?:Strengths|Weaknesses|Opportunities|Threats)|$)`, 'i'))
    if (m) {
      const pts = m[1].match(/-\s*(.+)/g)
      if (pts) swot[key] = pts.map(p => p.replace(/^-\s*/, '').trim())
    }
  })
  return swot
}
function parseRisks(text) {
  const pattern = /-\s*\[(HIGH|MEDIUM|LOW)\]\s*([^:]+):\s*(.+)/gi
  const risks = []; let m
  while ((m = pattern.exec(text)) !== null)
    risks.push({ level: m[1].toUpperCase(), name: m[2].trim(), desc: m[3].trim() })
  return risks
}
function parseSignal(text) {
  const v = text.match(/VERDICT:\s*(BULLISH|NEUTRAL|BEARISH)/i)
  const r = text.match(/Reasoning:\s*(.+)/is)
  return { verdict: v ? v[1].toUpperCase() : "NEUTRAL", reasoning: r ? r[1].trim().substring(0, 300) : "" }
}
function parseRevenue(text) {
  const pattern = /[-•]\s*(?:Stream\s*\d+:\s*)?([^:\n]+):\s*(\d+)\s*%/g
  const s = []; let m
  while ((m = pattern.exec(text)) !== null) {
    const name = m[1].trim()
    const val = parseInt(m[2])
    if (name && val > 0 && val <= 100) s.push({ name, value: val })
  }
  return s
}
function parseScores(text) {
  const pattern = /([A-Za-z0-9\s]+):\s*Product=(\d+),\s*Reach=(\d+),\s*Brand=(\d+),\s*Tech=(\d+),\s*Economics=(\d+)/g
  const s = []; let m
  while ((m = pattern.exec(text)) !== null)
    s.push({ company: m[1].trim(), Product: +m[2], Reach: +m[3], Brand: +m[4], Tech: +m[5], Economics: +m[6] })
  return s
}
function parseSentiment(text) {
  const pattern = /Month\d+:\s*([^,]+),\s*Score:\s*(\d+),\s*Note:\s*(.+)/gi
  const s = []; let m
  while ((m = pattern.exec(text)) !== null)
    s.push({ month: m[1].trim(), score: parseInt(m[2]), note: m[3].trim() })
  return s
}
function parseMarket(text) {
  const result = {}
  const tam = text.match(/TAM:\s*\$?([\d.]+)\s*(billion|B|M)?[^—\n]*[—-]\s*([^\n]+)/i)
  const sam = text.match(/SAM:\s*\$?([\d.]+)\s*(billion|B|M)?[^—\n]*[—-]\s*([^\n]+)/i)
  const som = text.match(/SOM:\s*\$?([\d.]+)\s*(billion|B|M)?[^—\n]*[—-]\s*([^\n]+)/i)
  if (tam) result.tam = { value: parseFloat(tam[1]), label: tam[3]?.trim() }
  if (sam) result.sam = { value: parseFloat(sam[1]), label: sam[3]?.trim() }
  if (som) result.som = { value: parseFloat(som[1]), label: som[3]?.trim() }
  return result
}
function parseFounders(text) {
  const founders = []
  const blocks = text.split('---').filter(b => b.trim())
  blocks.forEach(block => {
    const name = block.match(/FOUNDER:\s*(.+)/i)
    const role = block.match(/Role:\s*(.+)/i)
    const bg = block.match(/Background:\s*(.+)/is)
    const exits = block.match(/Previous Exits:\s*(.+)/i)
    const achievement = block.match(/Achievement:\s*(.+)/i)
    if (name) founders.push({
      name: name[1].trim(),
      role: role?.[1].trim() || "",
      background: bg?.[1].trim().substring(0, 200) || "",
      exits: exits?.[1].trim() || "None",
      achievement: achievement?.[1].trim() || ""
    })
  })
  return founders
}
function parseComps(text) {
  const pattern = /Company:\s*([^|]+)\|\s*Valuation:\s*([^|]+)\|\s*Revenue:\s*([^|]+)\|\s*Growth:\s*([^|]+)\|\s*Stage:\s*([^|]+)\|\s*Moat:\s*(.+)/gi
  const comps = []; let m
  while ((m = pattern.exec(text)) !== null)
    comps.push({ company: m[1].trim(), valuation: m[2].trim(), revenue: m[3].trim(), growth: m[4].trim(), stage: m[5].trim(), moat: m[6].trim() })
  return comps
}

function ParticleMesh() {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight }
    resize()
    window.addEventListener('resize', resize)
    const particles = Array.from({ length: 50 }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, r: Math.random() * 1.5 + 0.5
    }))
    let animId
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(245,166,35,0.35)'; ctx.fill()
      })
      particles.forEach((p, i) => particles.slice(i + 1).forEach(q => {
        const d = Math.hypot(p.x - q.x, p.y - q.y)
        if (d < 100) {
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y)
          ctx.strokeStyle = `rgba(245,166,35,${0.12 * (1 - d / 100)})`; ctx.lineWidth = 0.5; ctx.stroke()
        }
      }))
      animId = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize) }
  }, [])
  return <canvas ref={canvasRef} style={{ position: 'fixed', top: 0, left: 0, pointerEvents: 'none', zIndex: 0 }} />
}

function Ticker() {
  const items = ["Zepto", "Razorpay", "CRED", "Groww", "Swiggy", "Zomato", "PhonePe", "boAt", "Meesho", "Ola", "Nykaa", "Paytm", "Flipkart", "Unacademy", "ShareChat"]
  const text = items.join("  ·  ")
  return (
    <div style={{ overflow: 'hidden', borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`, padding: '7px 0', background: 'rgba(20,18,16,0.9)', position: 'relative' }}>
      <div style={{ display: 'flex', animation: 'ticker 30s linear infinite', whiteSpace: 'nowrap' }}>
        {[...Array(4)].map((_, i) => <span key={i} style={{ fontSize: '10px', color: TEXT_DIM, letterSpacing: '1px', marginRight: '60px' }}>{text}</span>)}
      </div>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '80px', background: `linear-gradient(to right, rgba(20,18,16,0.9), transparent)`, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '80px', background: `linear-gradient(to left, rgba(20,18,16,0.9), transparent)`, pointerEvents: 'none' }} />
    </div>
  )
}

function Section({ title, children, defaultOpen = true, accent = AMBER }) {
  const [open, setOpen] = useState(defaultOpen)
  const [copied, setCopied] = useState(false)
  const ref = useRef(null)
  const copy = (e) => {
    e.stopPropagation()
    navigator.clipboard.writeText(ref.current?.innerText || "")
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: '12px', overflow: 'hidden', transition: 'box-shadow 0.25s' }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = `0 4px 28px rgba(245,166,35,0.07)`}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}>
      <div onClick={() => setOpen(!open)}
        style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', borderBottom: open ? `1px solid ${BORDER}` : 'none' }}
        onMouseEnter={e => e.currentTarget.style.background = CARD2}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
        <div style={{ width: '3px', height: '13px', background: accent, borderRadius: '2px', flexShrink: 0 }} />
        <span style={{ fontSize: '10px', fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '2px', flex: 1 }}>{title}</span>
        <button onClick={copy} style={{ background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DIM, borderRadius: '5px', padding: '2px 7px', fontSize: '9px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}>
          {copied ? <><Check style={{ width: 9, height: 9 }} />Copied</> : <><Copy style={{ width: 9, height: 9 }} />Copy</>}
        </button>
        {open ? <ChevronUp style={{ width: 13, height: 13, color: TEXT_DIM }} /> : <ChevronDown style={{ width: 13, height: 13, color: TEXT_DIM }} />}
      </div>
      {open && <div ref={ref} style={{ padding: '18px' }}>{children}</div>}
    </div>
  )
}

function RiskMeter({ risks }) {
  const score = risks.reduce((a, r) => a + (r.level === 'HIGH' ? 3 : r.level === 'MEDIUM' ? 2 : 1), 0)
  const pct = risks.length ? (score / (risks.length * 3)) * 100 : 0
  const color = pct > 66 ? '#f87171' : pct > 33 ? '#fbbf24' : '#4ade80'
  return (
    <div style={{ marginBottom: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
        <span style={{ fontSize: '9px', color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1px' }}>Overall Risk</span>
        <span style={{ fontSize: '9px', fontWeight: 700, color }}>{pct > 66 ? 'HIGH' : pct > 33 ? 'MODERATE' : 'LOW'}</span>
      </div>
      <div style={{ height: '5px', background: BORDER, borderRadius: '3px', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: '3px', transition: 'width 1.2s ease', boxShadow: `0 0 8px ${color}55` }} />
      </div>
    </div>
  )
}
function MarketCircles({ market }) {
  const tam = market?.tam?.value || 0
  const sam = market?.sam?.value || 0
  const som = market?.som?.value || 0
  if (!tam) return <p style={{ color: TEXT_DIM, fontSize: '12px' }}>Market data processing...</p>
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
      <div style={{ position: 'relative', width: '180px', height: '180px', flexShrink: 0 }}>
        {[
          { label: 'TAM', value: tam, color: 'rgba(245,166,35,0.08)', border: 'rgba(245,166,35,0.3)', size: 180 },
          { label: 'SAM', value: sam, color: 'rgba(245,166,35,0.15)', border: 'rgba(245,166,35,0.5)', size: 120 },
          { label: 'SOM', value: som, color: 'rgba(245,166,35,0.28)', border: AMBER, size: 65 },
        ].map(({ label, value, color, border, size }) => (
          <div key={label} style={{ position: 'absolute', width: `${size}px`, height: `${size}px`, borderRadius: '50%', background: color, border: `2px solid ${border}`, left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
            {label === 'SOM' && <>
              <span style={{ fontSize: '9px', fontWeight: 700, color: AMBER }}>{label}</span>
              <span style={{ fontSize: '11px', fontWeight: 700, color: TEXT }}>${som}B</span>
            </>}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {[
          { label: 'TAM', value: tam, color: 'rgba(245,166,35,0.5)', desc: market.tam?.label },
          { label: 'SAM', value: sam, color: 'rgba(245,166,35,0.75)', desc: market.sam?.label },
          { label: 'SOM', value: som, color: AMBER, desc: market.som?.label },
        ].map(({ label, value, color, desc }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: color, flexShrink: 0 }} />
            <div>
              <span style={{ fontSize: '10px', color, fontWeight: 700 }}>{label} </span>
              <span style={{ fontSize: '10px', color: TEXT }}>${value}B</span>
              {desc && <div style={{ fontSize: '9px', color: TEXT_DIM, lineHeight: 1.3 }}>{desc}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function FadeIn({ children, delay = 0 }) {
  const [v, setV] = useState(false)
  useEffect(() => { const t = setTimeout(() => setV(true), delay); return () => clearTimeout(t) }, [delay])
  return <div style={{ opacity: v ? 1 : 0, transform: v ? 'none' : 'translateY(16px)', transition: 'all 0.5s ease' }}>{children}</div>
}

function SignalCard({ verdict, reasoning }) {
  const cfg = {
    BULLISH: { Icon: TrendingUp, color: "#4ade80", bg: "rgba(74,222,128,0.08)", border: "rgba(74,222,128,0.25)" },
    BEARISH: { Icon: TrendingDown, color: "#f87171", bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.25)" },
    NEUTRAL: { Icon: Minus, color: AMBER, bg: AMBER_GLOW, border: AMBER_BRIGHT }
  }
  const c = cfg[verdict] || cfg.NEUTRAL
  return (
    <div style={{ background: c.bg, border: `1px solid ${c.border}`, borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '6px' }}>
        <c.Icon style={{ color: c.color, width: 22, height: 22 }} />
        <span style={{ fontSize: '20px', fontWeight: 800, color: c.color, letterSpacing: '2px' }}>{verdict}</span>
      </div>
      <p style={{ fontSize: '11px', color: TEXT_DIM, lineHeight: 1.6 }}>{reasoning}</p>
    </div>
  )
}

const CT = ({ active, payload, label }) => active && payload?.length ? (
  <div style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: '8px', padding: '8px 12px' }}>
    <p style={{ color: TEXT, fontSize: '11px', fontWeight: 600, marginBottom: '4px' }}>{label}</p>
    {payload.map((p, i) => <p key={i} style={{ color: p.color || AMBER, fontSize: '10px' }}>{p.name}: {p.value}</p>)}
  </div>
) : null

export default function App() {
  const [company, setCompany] = useState("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState("")
  const [activeAgent, setActiveAgent] = useState(-1)
  const [compTab, setCompTab] = useState("text")
  const [activeSwot, setActiveSwot] = useState(null)
  const [exportLoading, setExportLoading] = useState(false)

  const agents = [
    { name: "Research Analyst", desc: "Gathering company intelligence..." },
    { name: "Business Analyst", desc: "Modeling revenue and markets..." },
    { name: "Competitive Analyst", desc: "Mapping competitive landscape..." },
    { name: "Strategy Writer", desc: "Composing intelligence brief..." }
  ]

  const analyze = async (name = company) => {
    if (!name.trim()) return
    setCompany(name); setLoading(true); setResult(null); setError(""); setActiveAgent(0)
    const iv = setInterval(() => setActiveAgent(p => p < 3 ? p + 1 : p), 22000)
    try {
      const res = await axios.post("http://localhost:8000/analyze", { company_name: name }, { timeout: 360000 })
      clearInterval(iv)
      if (res.data.success) {
        const t = res.data.data
        const compSection = parseSection(t, "Competitive Landscape")
        const bizSection = parseSection(t, "Business Model")
        const mktSection = parseSection(t, "Market Sizing")
        const sentSection = parseSection(t, "Sentiment Timeline")
        const founderSection = parseSection(t, "Founder Intelligence")
        const compsSection = parseSection(t, "Comparable Companies")
        setResult({
          raw: t,
          executive: parseSection(t, "Executive Summary"),
          snapshot: parseSnapshot(parseSection(t, "Company Snapshot")),
          founders: parseFounders(founderSection),
          founderRaw: founderSection,
          business: bizSection,
          revenue: parseRevenue(parseSection(t, "Revenue Breakdown")),
          market: parseMarket(mktSection),
          marketRaw: mktSection,
          funding: parseSection(t, "Funding History"),
          sentiment: parseSentiment(sentSection),
          growth: parseSection(t, "Growth Signals"),
          competitive: compSection,
          scores: parseScores(compSection),
          comps: parseComps(compsSection),
          compsRaw: compsSection,
          swot: parseSwot(parseSection(t, "SWOT Analysis")),
          risks: parseRisks(parseSection(t, "Risk Assessment")),
          signal: parseSignal(parseSection(t, "Investment Signal")),
          outlook: parseSection(t, "Strategic Outlook"),
        })
        setActiveAgent(4)
      } else setError(res.data.error)
    } catch (e) { clearInterval(iv); setError(e.message) }
    setLoading(false)
  }

  const exportPDF = async () => {
    setExportLoading(true)
    const { jsPDF } = await import('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
    const doc = new jsPDF()
    const lines = result.raw.split('\n')
    let y = 20
    doc.setFontSize(18); doc.setTextColor(245, 166, 35)
    doc.text(`TruthBrief — ${company.toUpperCase()}`, 20, y); y += 12
    doc.setFontSize(9); doc.setTextColor(180, 160, 140)
    doc.text(`Generated ${new Date().toLocaleDateString()}`, 20, y); y += 10
    lines.forEach(line => {
      if (y > 270) { doc.addPage(); y = 20 }
      if (line.startsWith('## ')) {
        y += 4; doc.setFontSize(11); doc.setTextColor(245, 166, 35)
        doc.text(line.replace('## ', ''), 20, y); y += 6
      } else if (line.trim()) {
        doc.setFontSize(8); doc.setTextColor(220, 210, 195)
        const split = doc.splitTextToSize(line, 170)
        doc.text(split, 20, y); y += split.length * 4
      }
    })
    doc.save(`${company}_TruthBrief.pdf`)
    setExportLoading(false)
  }

  const logoUrl = `https://logo.clearbit.com/${company.toLowerCase().replace(/\s/g, '')}.com`
  const competitors = result?.scores?.slice(1).map(s => s.company) || []

  return (
    <div style={{ minHeight: '100vh', background: BG, color: TEXT, fontFamily: "'Inter',-apple-system,sans-serif", position: 'relative' }}>
      <ParticleMesh />
      <div style={{ position: 'fixed', top: '-150px', left: '50%', transform: 'translateX(-50%)', width: '700px', height: '500px', background: 'radial-gradient(ellipse,rgba(245,166,35,0.05) 0%,transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />

      {/* Navbar */}
      <div style={{ borderBottom: `1px solid ${BORDER}`, padding: '13px 28px', display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(20,18,16,0.92)', backdropFilter: 'blur(12px)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ width: '26px', height: '26px', background: AMBER, borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 14px ${AMBER_GLOW}`, fontSize: '13px' }}>◈</div>
        <span style={{ fontWeight: 700, fontSize: '14px', color: TEXT }}>TruthBrief</span>
        <span style={{ color: TEXT_DIM, fontSize: '11px' }}>/ Intelligence Platform</span>
        {result && (
          <div style={{ marginLeft: '16px', display: 'flex', gap: '6px' }}>
            {["Zepto","Razorpay","CRED","Groww","Swiggy"].map(c => (
              <button key={c} onClick={() => analyze(c)}
                style={{ background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DIM, borderRadius: '20px', padding: '2px 9px', fontSize: '10px', cursor: 'pointer', transition: 'all 0.2s' }}
                onMouseEnter={e => { e.target.style.borderColor = AMBER; e.target.style.color = AMBER }}
                onMouseLeave={e => { e.target.style.borderColor = BORDER; e.target.style.color = TEXT_DIM }}
              >{c}</button>
            ))}
          </div>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
          {['#ff5f56','#ffbd2e','#27c93f'].map((c,i) => <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: c }} />)}
        </div>
      </div>

      <Ticker />

      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '36px 20px', position: 'relative', zIndex: 1 }}>

        {/* Hero */}
        {!result && !loading && (
          <FadeIn>
            <div style={{ textAlign: 'center', paddingTop: '48px' }}>
              <div style={{ display: 'inline-block', background: AMBER_GLOW, border: `1px solid ${AMBER_BRIGHT}`, borderRadius: '20px', padding: '4px 14px', marginBottom: '22px' }}>
                <span style={{ fontSize: '10px', color: AMBER, fontWeight: 700, letterSpacing: '1.5px' }}>POWERED BY 4 AI AGENTS</span>
              </div>
              <h1 style={{ fontSize: '54px', fontWeight: 800, lineHeight: 1.08, marginBottom: '14px' }}>
                Company Intelligence<br />
                <span style={{ color: AMBER, textShadow: `0 0 50px rgba(245,166,35,0.25)` }}>at your fingertips</span>
              </h1>
              <p style={{ color: TEXT_DIM, fontSize: '15px', maxWidth: '460px', margin: '0 auto 36px', lineHeight: 1.6 }}>
                Research. Analyze. Compete. Consulting-grade briefs with charts, SWOT, market sizing, and founder intelligence.
              </p>
              <div style={{ display: 'flex', gap: '10px', maxWidth: '540px', margin: '0 auto 14px' }}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <Search style={{ position: 'absolute', left: '13px', top: '12px', width: '15px', height: '15px', color: TEXT_DIM }} />
                  <input style={{ width: '100%', background: CARD, border: `1px solid ${BORDER}`, borderRadius: '10px', padding: '11px 13px 11px 38px', color: TEXT, fontSize: '14px', outline: 'none', transition: 'all 0.2s' }}
                    placeholder="Enter company — Zepto, Razorpay..."
                    value={company} onChange={e => setCompany(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && analyze()}
                    onFocus={e => { e.target.style.borderColor = AMBER; e.target.style.boxShadow = `0 0 0 3px ${AMBER_GLOW}` }}
                    onBlur={e => { e.target.style.borderColor = BORDER; e.target.style.boxShadow = 'none' }}
                  />
                </div>
                <button onClick={() => analyze()} style={{ background: AMBER, color: '#1a1814', border: 'none', borderRadius: '10px', padding: '11px 22px', fontWeight: 700, fontSize: '14px', cursor: 'pointer', boxShadow: `0 4px 20px rgba(245,166,35,0.25)`, transition: 'transform 0.15s' }}
                  onMouseEnter={e => e.target.style.transform = 'translateY(-2px)'}
                  onMouseLeave={e => e.target.style.transform = 'none'}
                >Analyze →</button>
              </div>
              <div style={{ display: 'flex', gap: '7px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '52px' }}>
                {["Zepto","Razorpay","CRED","Groww","Swiggy","Zomato","PhonePe","boAt","Meesho"].map(c => (
                  <button key={c} onClick={() => analyze(c)}
                    style={{ background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DIM, borderRadius: '20px', padding: '4px 12px', fontSize: '11px', cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={e => { e.target.style.borderColor = AMBER; e.target.style.color = AMBER; e.target.style.background = AMBER_GLOW }}
                    onMouseLeave={e => { e.target.style.borderColor = BORDER; e.target.style.color = TEXT_DIM; e.target.style.background = 'transparent' }}
                  >{c}</button>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
                {[{ icon: "⚡", val: "4", label: "AI Agents" }, { icon: "📊", val: "15", label: "Sections" }, { icon: "⏱", val: "~3min", label: "Gen Time" }, { icon: "📈", val: "5", label: "New Features" }].map((s, i) => (
                  <div key={s.label} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: '12px', padding: '14px 20px', textAlign: 'center', animation: `float ${3 + i * 0.6}s ease-in-out infinite`, minWidth: '90px', transition: 'border-color 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = AMBER_BRIGHT}
                    onMouseLeave={e => e.currentTarget.style.borderColor = BORDER}>
                    <div style={{ fontSize: '18px', marginBottom: '4px' }}>{s.icon}</div>
                    <div style={{ fontSize: '18px', fontWeight: 700, color: AMBER }}>{s.val}</div>
                    <div style={{ fontSize: '9px', color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1px' }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </FadeIn>
        )}

        {/* Loading */}
        {loading && (
          <FadeIn>
            <div style={{ maxWidth: '520px', margin: '70px auto' }}>
              <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                <div style={{ fontSize: '12px', color: TEXT_DIM, marginBottom: '5px' }}>Deploying agents on</div>
                <div style={{ fontSize: '26px', fontWeight: 700, color: TEXT, textTransform: 'capitalize' }}>{company}</div>
              </div>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', left: '20px', top: '26px', bottom: '26px', width: '1px', background: BORDER }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {agents.map((ag, i) => (
                    <div key={ag.name} style={{ background: i === activeAgent ? AMBER_GLOW : CARD, border: `1px solid ${i === activeAgent ? AMBER_BRIGHT : i < activeAgent ? 'rgba(74,222,128,0.25)' : BORDER}`, borderRadius: '10px', padding: '12px 16px 12px 48px', position: 'relative', transition: 'all 0.4s' }}>
                      <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', width: '17px', height: '17px', borderRadius: '50%', background: i < activeAgent ? '#4ade80' : i === activeAgent ? AMBER : BG, border: `2px solid ${i < activeAgent ? '#4ade80' : i === activeAgent ? AMBER : BORDER}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '8px', fontWeight: 700, color: BG, zIndex: 1 }}>
                        {i < activeAgent ? '✓' : i + 1}
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: i === activeAgent ? AMBER : i < activeAgent ? '#4ade80' : TEXT_DIM }}>{ag.name}</div>
                      {i === activeAgent && <div style={{ fontSize: '10px', color: TEXT_DIM, marginTop: '2px' }}>{ag.desc}</div>}
                      {i === activeAgent && (
                        <div style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', display: 'flex', gap: '3px' }}>
                          {[0,1,2].map(j => <div key={j} style={{ width: '3px', height: '3px', borderRadius: '50%', background: AMBER, animation: `pulse 1.2s ${j*0.2}s ease-in-out infinite` }} />)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </FadeIn>
        )}

        {error && <div style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', borderRadius: '10px', padding: '12px 16px', color: '#f87171', fontSize: '12px', marginBottom: '16px' }}>{error}</div>}

        {result && (
          <div>
            {/* Action bar */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', alignItems: 'center' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <Search style={{ position: 'absolute', left: '11px', top: '9px', width: '13px', height: '13px', color: TEXT_DIM }} />
                <input style={{ width: '100%', background: CARD, border: `1px solid ${BORDER}`, borderRadius: '8px', padding: '8px 11px 8px 32px', color: TEXT, fontSize: '12px', outline: 'none' }}
                  placeholder="Analyze another company..."
                  value={company} onChange={e => setCompany(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && analyze()}
                  onFocus={e => e.target.style.borderColor = AMBER}
                  onBlur={e => e.target.style.borderColor = BORDER}
                />
              </div>
              <button onClick={() => analyze()} style={{ background: AMBER, color: '#1a1814', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Analyze →</button>
              <button onClick={exportPDF} disabled={exportLoading}
                style={{ background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DIM, borderRadius: '8px', padding: '8px 13px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', transition: 'all 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = AMBER; e.currentTarget.style.color = AMBER }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = TEXT_DIM }}
              ><Download style={{ width: 12, height: 12 }} />{exportLoading ? 'Exporting...' : 'Export PDF'}</button>
              <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([result.raw])); a.download = `${company}_TruthBrief.txt`; a.click() }}
                style={{ background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DIM, borderRadius: '8px', padding: '8px 13px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
              ><Download style={{ width: 12, height: 12 }} />TXT</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '270px 1fr', gap: '18px', alignItems: 'start' }}>

              {/* SIDEBAR */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', position: 'sticky', top: '72px' }}>

                <FadeIn>
                  <div style={{ background: CARD, border: `1px solid ${AMBER_BRIGHT}`, borderRadius: '12px', padding: '18px', boxShadow: `0 0 28px ${AMBER_GLOW}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '14px' }}>
                      <div style={{ width: '42px', height: '42px', borderRadius: '9px', border: `1px solid ${BORDER}`, background: CARD2, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                        <img src={logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={e => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = `<span style="font-size:18px">🏢</span>` }} />
                      </div>
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: TEXT, textTransform: 'capitalize' }}>{company}</div>
                        <div style={{ fontSize: '9px', color: TEXT_DIM, marginTop: '1px' }}>Intelligence Brief · {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                    {Object.entries(result.snapshot).slice(0, 6).map(([k, v]) => (
                      <div key={k} style={{ borderTop: `1px solid ${BORDER}`, padding: '6px 0' }}>
                        <span style={{ fontSize: '8px', color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1px', display: 'block' }}>{k}</span>
                        <span style={{ fontSize: '11px', color: TEXT, fontWeight: 500 }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </FadeIn>

                <FadeIn delay={80}>
                  <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: '12px', padding: '14px' }}>
                    <div style={{ fontSize: '9px', fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '2px', height: '10px', background: AMBER, borderRadius: '1px' }} /> Investment Signal
                    </div>
                    <SignalCard verdict={result.signal.verdict} reasoning={result.signal.reasoning} />
                  </div>
                </FadeIn>

                <FadeIn delay={120}>
                  <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: '12px', padding: '14px' }}>
                    <div style={{ fontSize: '9px', fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '2px', height: '10px', background: AMBER, borderRadius: '1px' }} /> Risk Assessment
                    </div>
                    <RiskMeter risks={result.risks} />
                    {result.risks.map((r, i) => (
                      <div key={i} style={{ padding: '7px 9px', borderRadius: '7px', marginBottom: '6px', background: r.level === 'HIGH' ? 'rgba(248,113,113,0.07)' : r.level === 'MEDIUM' ? 'rgba(251,191,36,0.07)' : 'rgba(74,222,128,0.07)', borderLeft: `2px solid ${r.level === 'HIGH' ? '#f87171' : r.level === 'MEDIUM' ? '#fbbf24' : '#4ade80'}` }}>
                        <span style={{ fontSize: '8px', fontWeight: 700, color: r.level === 'HIGH' ? '#f87171' : r.level === 'MEDIUM' ? '#fbbf24' : '#4ade80', display: 'block', marginBottom: '2px' }}>{r.level}</span>
                        <div style={{ fontSize: '10px', fontWeight: 600, color: TEXT }}>{r.name}</div>
                        <div style={{ fontSize: '9px', color: TEXT_DIM, marginTop: '2px', lineHeight: 1.4 }}>{r.desc}</div>
                      </div>
                    ))}
                  </div>
                </FadeIn>

                {competitors.length > 0 && (
                  <FadeIn delay={160}>
                    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: '12px', padding: '14px' }}>
                      <div style={{ fontSize: '9px', fontWeight: 700, color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '10px' }}>Analyze Competitor</div>
                      {competitors.map(c => (
                        <button key={c} onClick={() => analyze(c)}
                          style={{ width: '100%', background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DIM, borderRadius: '7px', padding: '7px 10px', fontSize: '11px', cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', transition: 'all 0.2s' }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = AMBER; e.currentTarget.style.color = AMBER; e.currentTarget.style.background = AMBER_GLOW }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = TEXT_DIM; e.currentTarget.style.background = 'transparent' }}
                        >{c} <ExternalLink style={{ width: 9, height: 9 }} /></button>
                      ))}
                    </div>
                  </FadeIn>
                )}
              </div>

              {/* MAIN CONTENT */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

                <FadeIn><Section title="Executive Summary"><p style={{ fontSize: '13px', color: TEXT, lineHeight: 1.8 }}>{result.executive}</p></Section></FadeIn>

                <FadeIn delay={60}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Section title="Business Model"><p style={{ fontSize: '12px', color: TEXT, lineHeight: 1.7 }}>{result.business}</p></Section>
                    <Section title="Revenue Breakdown">
                      {result.revenue.length > 0 ? (
                        <>
                          <ResponsiveContainer width="100%" height={140}>
                            <PieChart>
                              <Pie data={result.revenue} cx="50%" cy="50%" innerRadius={38} outerRadius={62} dataKey="value" strokeWidth={0}
                                onMouseEnter={(_, i) => {}} >
                                {result.revenue.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % 5]} />)}
                              </Pie>
                              <Tooltip content={<CT />} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                            {result.revenue.map((s, i) => (
                              <span key={i} style={{ fontSize: '9px', padding: '2px 6px', borderRadius: '8px', background: `${CHART_COLORS[i%5]}20`, color: CHART_COLORS[i%5], border: `1px solid ${CHART_COLORS[i%5]}40` }}>{s.name} {s.value}%</span>
                            ))}
                          </div>
                        </>
                      ) : <p style={{ fontSize: '11px', color: TEXT_DIM }}>Processing...</p>}
                    </Section>
                  </div>
                </FadeIn>

                {/* Sentiment Timeline */}
                <FadeIn delay={80}>
                  <Section title="Sentiment Timeline — Last 6 Months" accent="#60a5fa">
                    {result.sentiment.length > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={160}>
                          <AreaChart data={result.sentiment} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="sentGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
                            <XAxis dataKey="month" tick={{ fontSize: 9, fill: TEXT_DIM }} />
                            <YAxis domain={[0, 10]} tick={{ fontSize: 9, fill: TEXT_DIM }} />
                            <Tooltip content={<CT />} />
                            <Area type="monotone" dataKey="score" stroke="#60a5fa" strokeWidth={2} fill="url(#sentGrad)" dot={{ fill: '#60a5fa', r: 4 }} activeDot={{ r: 6, fill: '#60a5fa' }} name="Sentiment" />
                          </AreaChart>
                        </ResponsiveContainer>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' }}>
                          {result.sentiment.map((s, i) => (
                            <div key={i} style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: '7px', padding: '5px 8px', fontSize: '9px', flex: '1', minWidth: '80px' }}>
                              <div style={{ fontWeight: 700, color: s.score >= 7 ? '#4ade80' : s.score >= 5 ? AMBER : '#f87171', marginBottom: '2px' }}>{s.month}: {s.score}/10</div>
                              <div style={{ color: TEXT_DIM, lineHeight: 1.3 }}>{s.note}</div>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : <p style={{ fontSize: '11px', color: TEXT_DIM }}>Sentiment data processing...</p>}
                  </Section>
                </FadeIn>

                {/* Founder Intelligence */}
                <FadeIn delay={100}>
                  <Section title="Founder Intelligence" accent="#a78bfa">
                    {result.founders.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: result.founders.length > 1 ? '1fr 1fr' : '1fr', gap: '10px' }}>
                        {result.founders.map((f, i) => (
                          <div key={i} style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: '10px', padding: '14px', transition: 'border-color 0.2s' }}
                            onMouseEnter={e => e.currentTarget.style.borderColor = '#a78bfa55'}
                            onMouseLeave={e => e.currentTarget.style.borderColor = BORDER}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <User style={{ width: 16, height: 16, color: '#a78bfa' }} />
                              </div>
                              <div>
                                <div style={{ fontSize: '13px', fontWeight: 700, color: TEXT }}>{f.name}</div>
                                <div style={{ fontSize: '10px', color: '#a78bfa' }}>{f.role}</div>
                              </div>
                            </div>
                            <div style={{ fontSize: '11px', color: TEXT, lineHeight: 1.6, marginBottom: '8px' }}>{f.background}</div>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '9px', padding: '2px 7px', borderRadius: '6px', background: 'rgba(167,139,250,0.1)', color: '#a78bfa', border: '1px solid rgba(167,139,250,0.2)' }}>Exits: {f.exits}</span>
                              {f.achievement && <span style={{ fontSize: '9px', padding: '2px 7px', borderRadius: '6px', background: AMBER_GLOW, color: AMBER, border: `1px solid ${AMBER_BRIGHT}` }}>⭐ {f.achievement.substring(0, 40)}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p style={{ fontSize: '11px', color: TEXT_DIM }}>{result.founderRaw || "Founder data processing..."}</p>}
                  </Section>
                </FadeIn>

                {/* Market Sizing */}
                <FadeIn delay={110}>
                  <Section title="Market Sizing — TAM / SAM / SOM" accent={AMBER}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'center' }}>
                      <MarketCircles market={result.market} />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {[
                          { key: 'tam', label: 'Total Addressable Market', color: 'rgba(245,166,35,0.5)' },
                          { key: 'sam', label: 'Serviceable Addressable Market', color: 'rgba(245,166,35,0.75)' },
                          { key: 'som', label: 'Serviceable Obtainable Market', color: AMBER },
                        ].map(({ key, label, color }) => result.market[key] && (
                          <div key={key} style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: '8px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '9px', color: TEXT_DIM, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '3px' }}>{label}</div>
                            <div style={{ fontSize: '18px', fontWeight: 700, color }}>${result.market[key].value}B</div>
                            <div style={{ fontSize: '10px', color: TEXT_DIM, marginTop: '2px', lineHeight: 1.4 }}>{result.market[key].label}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Section>
                </FadeIn>

                <FadeIn delay={120}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Section title="Growth Signals"><p style={{ fontSize: '12px', color: TEXT, lineHeight: 1.7, whiteSpace: 'pre-line' }}>{result.growth}</p></Section>
                    <Section title="Funding History"><p style={{ fontSize: '12px', color: TEXT, lineHeight: 1.7, whiteSpace: 'pre-line' }}>{result.funding}</p></Section>
                  </div>
                </FadeIn>

                {/* Competitive + chart tabs */}
                <FadeIn delay={140}>
                  <Section title="Competitive Intelligence">
                    <div style={{ display: 'flex', gap: '7px', marginBottom: '14px' }}>
                      {[["text", "📝 Analysis"], ["chart", "📊 Scoring"]].map(([tab, label]) => (
                        <button key={tab} onClick={() => setCompTab(tab)}
                          style={{ padding: '4px 12px', borderRadius: '6px', fontSize: '10px', fontWeight: 600, cursor: 'pointer', border: `1px solid ${compTab === tab ? AMBER : BORDER}`, background: compTab === tab ? AMBER_GLOW : 'transparent', color: compTab === tab ? AMBER : TEXT_DIM, transition: 'all 0.2s' }}
                        >{label}</button>
                      ))}
                    </div>
                    {compTab === "text" ? (
                      <p style={{ fontSize: '12px', color: TEXT, lineHeight: 1.7 }}>{result.competitive.substring(0, 700)}...</p>
                    ) : result.scores.length > 0 ? (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={['Product','Reach','Brand','Tech','Economics'].map(m => ({ m, ...Object.fromEntries(result.scores.map(s => [s.company, s[m]])) }))} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
                          <XAxis dataKey="m" tick={{ fontSize: 9, fill: TEXT_DIM }} />
                          <YAxis domain={[0,10]} tick={{ fontSize: 9, fill: TEXT_DIM }} />
                          <Tooltip content={<CT />} />
                          <Legend wrapperStyle={{ fontSize: '9px', color: TEXT_DIM }} />
                          {result.scores.map((s, i) => <Bar key={s.company} dataKey={s.company} fill={CHART_COLORS[i%5]} radius={[3,3,0,0]} />)}
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <p style={{ fontSize: '11px', color: TEXT_DIM }}>No data</p>}
                  </Section>
                </FadeIn>

                {/* Comparable companies */}
                <FadeIn delay={155}>
                  <Section title="Comparable Companies" accent="#34d399">
                    {result.comps.length > 0 ? (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                          <thead>
                            <tr style={{ borderBottom: `1px solid ${BORDER}` }}>
                              {['Company','Valuation','Revenue','Growth','Stage','Moat'].map(h => (
                                <th key={h} style={{ padding: '7px 10px', textAlign: 'left', fontSize: '9px', color: TEXT_DIM, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', whiteSpace: 'nowrap' }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {result.comps.map((c, i) => (
                              <tr key={i} style={{ borderBottom: `1px solid ${BORDER}`, transition: 'background 0.15s', cursor: 'pointer' }}
                                onMouseEnter={e => e.currentTarget.style.background = CARD2}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                onClick={() => analyze(c.company)}>
                                <td style={{ padding: '8px 10px', fontWeight: 600, color: AMBER }}>{c.company}</td>
                                <td style={{ padding: '8px 10px', color: TEXT }}>{c.valuation}</td>
                                <td style={{ padding: '8px 10px', color: TEXT }}>{c.revenue}</td>
                                <td style={{ padding: '8px 10px', color: '#4ade80' }}>{c.growth}</td>
                                <td style={{ padding: '8px 10px', color: TEXT_DIM }}>{c.stage}</td>
                                <td style={{ padding: '8px 10px' }}><span style={{ background: 'rgba(52,211,153,0.1)', color: '#34d399', border: '1px solid rgba(52,211,153,0.2)', borderRadius: '4px', padding: '1px 6px', fontSize: '9px' }}>{c.moat}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <p style={{ fontSize: '9px', color: TEXT_DIM, marginTop: '8px' }}>Click any row to analyze that company</p>
                      </div>
                    ) : <p style={{ fontSize: '11px', color: TEXT_DIM }}>{result.compsRaw || "Comparable data processing..."}</p>}
                  </Section>
                </FadeIn>

                {/* SWOT */}
                <FadeIn delay={170}>
                  <Section title="SWOT Analysis">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      {[
                        { key: "Strengths", emoji: "💪", color: "#4ade80", bg: "rgba(74,222,128,0.05)", border: "rgba(74,222,128,0.15)" },
                        { key: "Weaknesses", emoji: "⚠️", color: "#fb923c", bg: "rgba(251,146,60,0.05)", border: "rgba(251,146,60,0.15)" },
                        { key: "Opportunities", emoji: "🚀", color: "#60a5fa", bg: "rgba(96,165,250,0.05)", border: "rgba(96,165,250,0.15)" },
                        { key: "Threats", emoji: "🔥", color: "#f87171", bg: "rgba(248,113,113,0.05)", border: "rgba(248,113,113,0.15)" },
                      ].map(({ key, emoji, color, bg, border }) => (
                        <div key={key} style={{ background: activeSwot === key ? `${bg.replace('0.05','0.1')}` : bg, border: `1px solid ${activeSwot === key ? color.replace(')', ',0.4)').replace('rgb','rgba') : border}`, borderRadius: '10px', padding: '12px 14px', cursor: 'pointer', transition: 'all 0.2s' }}
                          onClick={() => setActiveSwot(activeSwot === key ? null : key)}>
                          <div style={{ fontSize: '11px', fontWeight: 700, color, marginBottom: '7px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>{emoji} {key}</span>
                            <span style={{ fontSize: '9px', opacity: 0.6 }}>{activeSwot === key ? '▲' : '▼'}</span>
                          </div>
                          {(result.swot[key]?.length > 0 ? result.swot[key] : ["Data unavailable"]).map((pt, i) => (
                            <div key={i} style={{ display: 'flex', gap: '5px', marginBottom: '4px', opacity: activeSwot && activeSwot !== key ? 0.4 : 1, transition: 'opacity 0.2s' }}>
                              <span style={{ color, fontSize: '9px', marginTop: '2px', flexShrink: 0 }}>▸</span>
                              <span style={{ fontSize: '11px', color: TEXT, lineHeight: 1.5 }}>{pt}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </Section>
                </FadeIn>

                <FadeIn delay={185}>
                  <Section title="Strategic Outlook">
                    <p style={{ fontSize: '13px', color: TEXT, lineHeight: 1.8 }}>{result.outlook}</p>
                  </Section>
                </FadeIn>

              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.4;transform:scale(0.7)}}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        @keyframes ticker{0%{transform:translateX(0)}100%{transform:translateX(-25%)}}
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-track{background:${BG}}
        ::-webkit-scrollbar-thumb{background:${BORDER};border-radius:3px}
        input::placeholder{color:${TEXT_DIM}}
        table tr:first-child td{padding-top:10px}
      `}</style>
    </div>
  )
}