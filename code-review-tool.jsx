import { useState } from "react";

const LANGS = ["JavaScript","TypeScript","Python","Go","Rust","C","C++","Shell","HTML/CSS","SQL","Other"];

const CHECKLIST = {
  "AUTH & ACCESS CONTROL": [
    { id:"aa1", text:"No hardcoded secrets, API keys, or credentials in source" },
    { id:"aa2", text:"Authentication tokens validated server-side, not just client" },
    { id:"aa3", text:"Authorization checks present on every sensitive route/function" },
    { id:"aa4", text:"Session tokens have proper expiry and invalidation logic" },
  ],
  "INPUT VALIDATION": [
    { id:"iv1", text:"All user inputs are sanitized and validated before use" },
    { id:"iv2", text:"SQL/NoSQL injection vectors are parameterized or escaped" },
    { id:"iv3", text:"XSS: output is encoded, innerHTML avoided or sanitized" },
    { id:"iv4", text:"File uploads validated for type, size, and content" },
  ],
  "NETWORK & HEADERS": [
    { id:"nh1", text:"CORS policy is explicit and not wildcard (*) on sensitive endpoints" },
    { id:"nh2", text:"CSP headers enforced — no unsafe-inline without nonce/hash" },
    { id:"nh3", text:"HTTPS enforced, HSTS header present" },
    { id:"nh4", text:"Sensitive data not leaked in URLs, logs, or error messages" },
  ],
  "CRYPTO & DATA": [
    { id:"cd1", text:"Passwords hashed with bcrypt/argon2 (not MD5/SHA1)" },
    { id:"cd2", text:"Sensitive data encrypted at rest and in transit" },
    { id:"cd3", text:"JWTs use strong algorithm (RS256/ES256, not HS256 with weak secret)" },
    { id:"cd4", text:"Random values use crypto-safe generators, not Math.random()" },
  ],
  "CODE QUALITY": [
    { id:"cq1", text:"Error handling is complete — no silent failures or broad catches" },
    { id:"cq2", text:"No dead code, commented-out blocks, or TODO bombs" },
    { id:"cq3", text:"Functions are single-purpose and under ~40 lines" },
    { id:"cq4", text:"Dependencies are up-to-date with no known CVEs" },
  ],
  "BROWSER OS SPECIFIC": [
    { id:"bo1", text:"Tab isolation boundaries are not crossed without explicit permission" },
    { id:"bo2", text:"IPC/message channels validate origin before processing" },
    { id:"bo3", text:"Sandbox escapes: postMessage, eval, new Function() audited" },
    { id:"bo4", text:"Extension/plugin APIs have capability checks enforced" },
  ],
};

async function callClaudeReview(code, language) {
  const prompt = `You are a senior security engineer and code reviewer specializing in browser security, web security, and systems programming. Review this ${language} code with a security-first lens.

Return ONLY valid JSON with NO markdown fences:
{
  "summary": "2-sentence assessment",
  "overall_score": <1-10>,
  "security_score": <1-10>,
  "quality_score": <1-10>,
  "threat_level": "critical|high|medium|low|clean",
  "issues": [
    {
      "id": "ISSUE-001",
      "severity": "critical|high|medium|low|info",
      "category": "security|performance|quality|style",
      "title": "Short title",
      "description": "What is wrong and why it matters",
      "line_hint": "line X or null",
      "fix": "Concrete fix with code snippet if applicable"
    }
  ],
  "strengths": ["thing done well"],
  "attack_vectors": ["potential attack vector if any"],
  "recommendation": "One clear next action for the developer"
}

Code:
\`\`\`${language.toLowerCase()}
${code}
\`\`\``;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  const text = data.content.map(b => b.text || "").join("");
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

async function callClaudePR(code, language, context) {
  const prompt = `You are a staff engineer. Generate a professional, security-aware PR description for this ${language} code change.

Return ONLY valid JSON with NO markdown fences:
{
  "title": "feat/fix/sec: concise title",
  "type": "feature|fix|security|refactor|chore",
  "summary": "What changed and why (2-3 sentences)",
  "security_impact": "Security implications of this change",
  "changes": ["specific change made"],
  "testing": "How this was/should be tested",
  "breaking_changes": "Breaking changes or None",
  "review_focus": ["area reviewers should focus on"]
}

Context: ${context || "No additional context provided"}
Code:
\`\`\`${language.toLowerCase()}
${code}
\`\`\``;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  const text = data.content.map(b => b.text || "").join("");
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

const SEV = {
  critical: { color: "#ff3b3b", bg: "rgba(255,59,59,0.08)",  border: "rgba(255,59,59,0.25)",  glyph: "◈" },
  high:     { color: "#ff8c00", bg: "rgba(255,140,0,0.08)",  border: "rgba(255,140,0,0.25)",  glyph: "◆" },
  medium:   { color: "#ffd700", bg: "rgba(255,215,0,0.07)",  border: "rgba(255,215,0,0.25)",  glyph: "◇" },
  low:      { color: "#4fc3f7", bg: "rgba(79,195,247,0.07)", border: "rgba(79,195,247,0.25)", glyph: "○" },
  info:     { color: "#69ff6e", bg: "rgba(105,255,110,0.06)",border: "rgba(105,255,110,0.2)", glyph: "·" },
};

const THREAT = {
  critical: { color: "#ff3b3b", label: "CRITICAL THREAT" },
  high:     { color: "#ff8c00", label: "HIGH RISK" },
  medium:   { color: "#ffd700", label: "MEDIUM RISK" },
  low:      { color: "#4fc3f7", label: "LOW RISK" },
  clean:    { color: "#69ff6e", label: "CLEAN" },
};

const PR_COLORS = { security:"#ff3b3b", feature:"#69ff6e", fix:"#ffd700", refactor:"#4fc3f7", chore:"#888" };

function Ring({ value, max=10, color, label, size=80 }) {
  const r = (size-10)/2, circ = 2*Math.PI*r, filled = (value/max)*circ;
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6 }}>
      <svg width={size} height={size} style={{ overflow:"visible" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={6}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={6}
          strokeDasharray={`${filled} ${circ}`} strokeLinecap="round"
          style={{ transform:"rotate(-90deg)", transformOrigin:"50% 50%", filter:`drop-shadow(0 0 6px ${color}88)` }}/>
        <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle"
          fill={color} fontSize={18} fontWeight="700" fontFamily="'JetBrains Mono',monospace">{value}</text>
      </svg>
      <span style={{ fontSize:9, color:"#444", letterSpacing:"0.12em" }}>{label}</span>
    </div>
  );
}

export default function App() {
  const [tab, setTab]           = useState(0);
  const [lang, setLang]         = useState("JavaScript");
  const [code, setCode]         = useState("");
  const [prCtx, setPrCtx]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [reviewData, setReview] = useState(null);
  const [prData, setPR]         = useState(null);
  const [checked, setChecked]   = useState({});
  const [err, setErr]           = useState(null);
  const [copied, setCopied]     = useState(false);
  const [open, setOpen]         = useState(null);

  const allItems   = Object.values(CHECKLIST).flat();
  const totalItems = allItems.length;
  const doneItems  = allItems.filter(i => checked[i.id]).length;
  const pct        = Math.round((doneItems/totalItems)*100);

  async function runReview() {
    if (!code.trim()) return;
    setLoading(true); setErr(null); setReview(null);
    try { setReview(await callClaudeReview(code, lang)); }
    catch(e) { setErr("Review failed — check your code and retry."); }
    setLoading(false);
  }

  async function runPR() {
    if (!code.trim()) return;
    setLoading(true); setErr(null); setPR(null);
    try { setPR(await callClaudePR(code, lang, prCtx)); }
    catch(e) { setErr("PR generation failed — retry."); }
    setLoading(false);
  }

  function copyPR() {
    if (!prData) return;
    const md = `## ${prData.title}\n\n**Type:** ${prData.type}\n\n### Summary\n${prData.summary}\n\n### Security Impact\n${prData.security_impact}\n\n### Changes\n${(prData.changes||[]).map(c=>`- ${c}`).join("\n")}\n\n### Testing\n${prData.testing}\n\n### Breaking Changes\n${prData.breaking_changes}\n\n### Review Checklist\n${(prData.review_focus||[]).map(c=>`- [ ] ${c}`).join("\n")}`;
    navigator.clipboard.writeText(md);
    setCopied(true); setTimeout(()=>setCopied(false), 2000);
  }

  const inputStyle = {
    background:"#0b0e11", border:"1px solid #1e2730", borderRadius:4,
    color:"#c9d1d9", fontSize:12, fontFamily:"'JetBrains Mono',monospace",
    padding:"10px 14px", width:"100%", lineHeight:1.7,
  };

  const sectionHeader = (label, color="#69ff6e") => (
    <div style={{ fontSize:9, fontWeight:700, color, letterSpacing:"0.18em", marginBottom:8 }}>{label}</div>
  );

  const card = (children, extra={}) => (
    <div style={{ background:"#0b0e11", border:"1px solid #1e2730", borderRadius:4,
      padding:"14px 16px", ...extra }}>
      {children}
    </div>
  );

  return (
    <div style={{
      fontFamily:"'JetBrains Mono','Fira Code',monospace",
      background:"#070909",
      minHeight:"100vh",
      color:"#c9d1d9",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;600;700&family=Bebas+Neue&display=swap');
        @keyframes fadeSlide { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:none} }
        @keyframes pulse { 0%,100%{opacity:1}50%{opacity:.35} }
        @keyframes spin { to{transform:rotate(360deg)} }
        @keyframes glow { 0%,100%{filter:drop-shadow(0 0 4px #69ff6e66)} 50%{filter:drop-shadow(0 0 14px #69ff6ecc)} }
        * { box-sizing:border-box; margin:0; padding:0; }
        ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-track{background:#070909} ::-webkit-scrollbar-thumb{background:#1e2730;border-radius:2px}
        button:focus,select:focus,textarea:focus,input:focus{outline:1px solid rgba(105,255,110,.35)!important;outline-offset:0}
        .issue-row:hover{background:rgba(255,255,255,.02)!important}
        .tab-btn:hover{color:#c9d1d9!important}
        .copy-btn:hover{border-color:#69ff6e!important;color:#69ff6e!important}
      `}</style>

      {/* Scanlines */}
      <div style={{ position:"fixed",inset:0,pointerEvents:"none",zIndex:999,
        background:"repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,.04) 2px,rgba(0,0,0,.04) 4px)" }}/>

      {/* ── HEADER ── */}
      <header style={{
        borderBottom:"1px solid #1e2730",
        background:"linear-gradient(180deg,#0d1117,#070909)",
        position:"sticky", top:0, zIndex:100,
      }}>
        <div style={{ maxWidth:1160, margin:"0 auto", padding:"0 24px",
          display:"flex", alignItems:"stretch", justifyContent:"space-between" }}>

          {/* Brand */}
          <div style={{ display:"flex", alignItems:"center", gap:14, padding:"14px 0" }}>
            <div style={{ display:"flex", gap:5 }}>
              {["#ff5f57","#febc2e","#28c840"].map(c=>(
                <div key={c} style={{ width:10,height:10,borderRadius:"50%",background:c }}/>
              ))}
            </div>
            <div style={{ width:1, height:18, background:"#1e2730" }}/>
            <span style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:22, letterSpacing:"0.2em",
              color:"#69ff6e", animation:"glow 3s ease-in-out infinite", lineHeight:1 }}>
              CODEWATCH
            </span>
            <span style={{ fontSize:9, color:"#2a3545", letterSpacing:"0.2em", display:"flex",
              alignItems:"center", gap:6 }}>
              <span style={{ width:5,height:5,borderRadius:"50%",background:"#2a3545",
                display:"inline-block" }}/>
              SECURITY CODE REVIEW
            </span>
          </div>

          {/* Tabs */}
          <div style={{ display:"flex" }}>
            {["AI REVIEW","CHECKLIST","PR GEN"].map((t,i)=>(
              <button key={t} className="tab-btn" onClick={()=>setTab(i)} style={{
                background: tab===i ? "rgba(105,255,110,.06)" : "none",
                border:"none",
                borderBottom:`2px solid ${tab===i?"#69ff6e":"transparent"}`,
                borderTop:"2px solid transparent",
                color: tab===i ? "#69ff6e" : "#2e3d50",
                padding:"0 22px",
                fontSize:10, fontFamily:"inherit", fontWeight:700,
                letterSpacing:"0.18em", cursor:"pointer",
                transition:"color .15s, border-color .15s",
              }}>{t}</button>
            ))}
          </div>
        </div>
      </header>

      <main style={{ maxWidth:1160, margin:"0 auto", padding:"24px 24px 80px" }}>

        {/* ══════════ TAB 0 — AI REVIEW ══════════ */}
        {tab===0 && (
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, alignItems:"start" }}>

            {/* ── Left panel ── */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {/* Lang selector */}
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.18em" }}>LANG</span>
                <select value={lang} onChange={e=>setLang(e.target.value)} style={{
                  ...inputStyle, padding:"5px 10px", width:"auto", cursor:"pointer",
                  color:"#69ff6e",
                }}>
                  {LANGS.map(l=><option key={l}>{l}</option>)}
                </select>
                {code.length>0 && (
                  <span style={{ marginLeft:"auto", fontSize:9, color:"#2e3d50" }}>
                    {code.split("\n").length}L · {code.length}ch
                  </span>
                )}
              </div>

              {/* Code editor */}
              <div style={{ border:"1px solid #1e2730", borderRadius:4, overflow:"hidden" }}>
                <div style={{ background:"#0d1117", padding:"7px 14px",
                  borderBottom:"1px solid #1e2730", display:"flex", alignItems:"center", gap:8 }}>
                  <div style={{ width:6,height:6,borderRadius:"50%",background:"#69ff6e",
                    animation:"pulse 2s ease infinite", boxShadow:"0 0 8px #69ff6e" }}/>
                  <span style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.15em" }}>
                    INPUT.{lang.toLowerCase().replace(/[/\s]/g,"_")}
                  </span>
                </div>
                <textarea value={code} onChange={e=>setCode(e.target.value)}
                  placeholder={`// Paste your ${lang} code here\n// CODEWATCH analyzes security vulnerabilities,\n// attack vectors, and code quality issues`}
                  style={{ ...inputStyle, height:400, border:"none", borderRadius:0,
                    resize:"vertical", display:"block" }}/>
              </div>

              {/* Run button */}
              <button onClick={runReview} disabled={loading||!code.trim()} style={{
                background: loading ? "transparent" : "rgba(105,255,110,.08)",
                border:`1px solid ${loading||!code.trim()?"#1e2730":"#69ff6e"}`,
                color: loading||!code.trim() ? "#2e3d50" : "#69ff6e",
                padding:"13px", fontFamily:"inherit", fontSize:11, fontWeight:700,
                letterSpacing:"0.22em", cursor: loading||!code.trim()?"not-allowed":"pointer",
                borderRadius:4, transition:"all .2s",
                boxShadow: !loading&&code.trim() ? "0 0 20px rgba(105,255,110,.1)" : "none",
              }}>
                {loading
                  ? <span style={{ animation:"pulse 1s infinite" }}>▶ ANALYZING...</span>
                  : "▶  RUN SECURITY REVIEW"}
              </button>

              {err && (
                <div style={{ padding:"10px 14px", background:"rgba(255,59,59,.08)",
                  border:"1px solid rgba(255,59,59,.3)", borderRadius:4,
                  color:"#ff3b3b", fontSize:11 }}>✗ {err}</div>
              )}
            </div>

            {/* ── Right panel ── */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {!reviewData && !loading && (
                <div style={{ height:500, border:"1px dashed #1a2232", borderRadius:4,
                  display:"flex", flexDirection:"column", alignItems:"center",
                  justifyContent:"center", gap:14 }}>
                  <div style={{ fontSize:48, color:"#1a2232" }}>⬡</div>
                  <div style={{ fontSize:10, color:"#1a2232", letterSpacing:"0.2em" }}>AWAITING INPUT</div>
                </div>
              )}

              {loading && (
                <div style={{ height:500, border:"1px solid #1e2730", borderRadius:4,
                  display:"flex", flexDirection:"column", alignItems:"center",
                  justifyContent:"center", gap:14, background:"#0b0e11" }}>
                  {["PARSING SYNTAX TREE","MAPPING ATTACK SURFACE","CHECKING SECURITY VECTORS","GENERATING REPORT"].map((l,i)=>(
                    <div key={i} style={{ fontSize:10, color:"#2e3d50", letterSpacing:"0.14em",
                      animation:`pulse 1.6s ease infinite`, animationDelay:`${i*.25}s` }}>
                      {">"} {l}...
                    </div>
                  ))}
                </div>
              )}

              {reviewData && (
                <div style={{ display:"flex", flexDirection:"column", gap:12,
                  animation:"fadeSlide .4s ease" }}>

                  {/* Threat banner */}
                  {(()=>{ const tc=THREAT[reviewData.threat_level]||THREAT.clean; return (
                    <div style={{ padding:"12px 16px", background:`${tc.color}0e`,
                      border:`1px solid ${tc.color}33`, borderRadius:4,
                      display:"flex", alignItems:"center", gap:12 }}>
                      <div style={{ width:8,height:8,borderRadius:"50%",background:tc.color,
                        boxShadow:`0 0 12px ${tc.color}`,animation:"pulse 2s infinite" }}/>
                      <span style={{ fontSize:11, fontWeight:700, color:tc.color,
                        letterSpacing:"0.18em" }}>{tc.label}</span>
                      <span style={{ marginLeft:"auto", fontSize:10, color:"#2e3d50" }}>
                        {reviewData.issues?.length||0} issues detected
                      </span>
                    </div>
                  ); })()}

                  {/* Score rings */}
                  {card(
                    <div style={{ display:"flex", justifyContent:"space-around", padding:"4px 0" }}>
                      <Ring value={reviewData.overall_score}  color="#69ff6e" label="OVERALL" />
                      <Ring value={reviewData.security_score} color="#ff8c00" label="SECURITY" />
                      <Ring value={reviewData.quality_score}  color="#4fc3f7" label="QUALITY" />
                    </div>
                  )}

                  {/* Summary */}
                  {card(<>
                    {sectionHeader("ASSESSMENT")}
                    <p style={{ fontSize:12, color:"#8b949e", lineHeight:1.75 }}>{reviewData.summary}</p>
                  </>)}

                  {/* Issues */}
                  {reviewData.issues?.length > 0 && (
                    <div>
                      <div style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.18em",
                        marginBottom:8, fontWeight:700 }}>
                        ISSUES [{reviewData.issues.length}]
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                        {reviewData.issues.map((issue,i)=>{
                          const s = SEV[issue.severity]||SEV.info;
                          const isOpen = open===i;
                          return (
                            <div key={i} style={{ border:`1px solid ${isOpen?s.border:"#1e2730"}`,
                              borderRadius:4, overflow:"hidden",
                              background: isOpen ? s.bg : "#0b0e11",
                              transition:"all .2s" }}>
                              <button className="issue-row" onClick={()=>setOpen(isOpen?null:i)} style={{
                                width:"100%", padding:"10px 14px", background:"none",
                                border:"none", cursor:"pointer",
                                display:"flex", alignItems:"center", gap:10, textAlign:"left",
                              }}>
                                <span style={{ color:s.color, fontSize:15 }}>{s.glyph}</span>
                                <span style={{ fontSize:9, fontWeight:700, color:s.color,
                                  letterSpacing:"0.14em", minWidth:64 }}>
                                  {issue.severity.toUpperCase()}
                                </span>
                                <span style={{ fontSize:11, color:"#c9d1d9", fontFamily:"inherit",
                                  flex:1 }}>{issue.title}</span>
                                {issue.line_hint && (
                                  <span style={{ fontSize:9, color:"#2e3d50" }}>{issue.line_hint}</span>
                                )}
                                <span style={{ color:"#2e3d50", fontSize:9, marginLeft:8 }}>
                                  {isOpen?"▲":"▼"}
                                </span>
                              </button>
                              {isOpen && (
                                <div style={{ padding:"0 14px 14px",
                                  display:"flex", flexDirection:"column", gap:10 }}>
                                  <p style={{ fontSize:11, color:"#8b949e", lineHeight:1.75 }}>
                                    {issue.description}
                                  </p>
                                  <div style={{ padding:"10px 12px",
                                    background:"rgba(105,255,110,.05)",
                                    border:"1px solid rgba(105,255,110,.15)", borderRadius:3 }}>
                                    <div style={{ fontSize:9, color:"#69ff6e",
                                      letterSpacing:"0.15em", marginBottom:6, fontWeight:700 }}>FIX</div>
                                    <pre style={{ fontSize:11, color:"#c9d1d9", lineHeight:1.7,
                                      whiteSpace:"pre-wrap", fontFamily:"inherit", margin:0 }}>
                                      {issue.fix}
                                    </pre>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Attack vectors */}
                  {reviewData.attack_vectors?.length > 0 && card(<>
                    {sectionHeader("ATTACK VECTORS","#ff3b3b")}
                    {reviewData.attack_vectors.map((v,i)=>(
                      <div key={i} style={{ fontSize:11, color:"#ff6b6b", padding:"3px 0",
                        display:"flex", gap:8, lineHeight:1.65 }}>
                        <span style={{ color:"#ff3b3b", flexShrink:0 }}>→</span>{v}
                      </div>
                    ))}
                  </>)}

                  {/* Strengths + Next action */}
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                    {reviewData.strengths?.length > 0 && card(<>
                      {sectionHeader("STRENGTHS")}
                      {reviewData.strengths.map((s,i)=>(
                        <div key={i} style={{ fontSize:11, color:"#8b949e", padding:"2px 0",
                          display:"flex", gap:8, lineHeight:1.65 }}>
                          <span style={{ color:"#69ff6e" }}>✓</span>{s}
                        </div>
                      ))}
                    </>)}
                    {reviewData.recommendation && card(<>
                      {sectionHeader("NEXT ACTION","#4fc3f7")}
                      <p style={{ fontSize:11, color:"#8b949e", lineHeight:1.75 }}>
                        {reviewData.recommendation}
                      </p>
                    </>)}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══════════ TAB 1 — CHECKLIST ══════════ */}
        {tab===1 && (
          <div style={{ display:"grid", gridTemplateColumns:"260px 1fr", gap:20, alignItems:"start" }}>

            {/* Sidebar */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {card(
                <div style={{ textAlign:"center" }}>
                  <div style={{ marginBottom:10 }}>
                    <Ring value={pct} max={100}
                      color={pct===100?"#69ff6e":pct>=60?"#ffd700":"#ff3b3b"}
                      label="COMPLETE" size={88}/>
                  </div>
                  <div style={{ fontSize:10, color:"#2e3d50" }}>
                    {doneItems} / {totalItems} checks passed
                  </div>
                </div>
              )}

              {card(
                <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
                  {Object.entries(CHECKLIST).map(([cat, items])=>{
                    const done = items.filter(i=>checked[i.id]).length;
                    const cp = Math.round((done/items.length)*100);
                    return (
                      <div key={cat}>
                        <div style={{ display:"flex", justifyContent:"space-between",
                          marginBottom:4 }}>
                          <span style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.1em" }}>
                            {cat.split(" ").pop()}
                          </span>
                          <span style={{ fontSize:9, color:cp===100?"#69ff6e":"#2e3d50" }}>
                            {done}/{items.length}
                          </span>
                        </div>
                        <div style={{ height:2, background:"#1e2730", borderRadius:1, overflow:"hidden" }}>
                          <div style={{ height:"100%", width:`${cp}%`,
                            background:cp===100?"#69ff6e":cp>=60?"#ffd700":"#ff3b3b",
                            transition:"width .4s ease", borderRadius:1 }}/>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button onClick={()=>setChecked({})} style={{
                background:"none", border:"1px solid #1e2730", color:"#2e3d50",
                padding:"9px", fontSize:9, fontFamily:"inherit",
                letterSpacing:"0.18em", cursor:"pointer", borderRadius:4,
                transition:"all .15s", fontWeight:700,
              }} onMouseOver={e=>{e.currentTarget.style.borderColor="#ff3b3b";e.currentTarget.style.color="#ff3b3b"}}
                 onMouseOut={e=>{e.currentTarget.style.borderColor="#1e2730";e.currentTarget.style.color="#2e3d50"}}>
                RESET ALL
              </button>
            </div>

            {/* Checklist items */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {Object.entries(CHECKLIST).map(([cat, items])=>(
                <div key={cat} style={{ border:"1px solid #1e2730", borderRadius:4, overflow:"hidden" }}>
                  <div style={{ padding:"9px 16px", borderBottom:"1px solid #1e2730",
                    background:"rgba(255,255,255,.015)",
                    display:"flex", alignItems:"center", gap:10 }}>
                    <div style={{ width:5,height:5,borderRadius:"50%",
                      background: items.every(i=>checked[i.id])?"#69ff6e":"#1e2730",
                      boxShadow: items.every(i=>checked[i.id])?"0 0 8px #69ff6e":"none",
                      transition:"all .3s" }}/>
                    <span style={{ fontSize:9, fontWeight:700, color:"#69ff6e",
                      letterSpacing:"0.18em" }}>{cat}</span>
                    <span style={{ marginLeft:"auto", fontSize:9, color:"#2e3d50" }}>
                      {items.filter(i=>checked[i.id]).length}/{items.length}
                    </span>
                  </div>
                  {items.map(item=>(
                    <label key={item.id} style={{
                      display:"flex", alignItems:"flex-start", gap:12, padding:"11px 16px",
                      cursor:"pointer",
                      borderBottom:"1px solid #0d1117",
                      background: checked[item.id]?"rgba(105,255,110,.025)":"none",
                      transition:"background .15s",
                    }}>
                      <input type="checkbox" checked={!!checked[item.id]}
                        onChange={()=>setChecked(p=>({...p,[item.id]:!p[item.id]}))}
                        style={{ display:"none" }}/>
                      <div style={{
                        width:15, height:15, flexShrink:0, marginTop:2,
                        border:`1px solid ${checked[item.id]?"#69ff6e":"#2e3d50"}`,
                        borderRadius:2,
                        background: checked[item.id]?"rgba(105,255,110,.15)":"none",
                        display:"flex", alignItems:"center", justifyContent:"center",
                        transition:"all .15s",
                      }}>
                        {checked[item.id] && <span style={{ color:"#69ff6e", fontSize:9 }}>✓</span>}
                      </div>
                      <span style={{ fontSize:11, color: checked[item.id]?"#3a4d5c":"#8b949e",
                        lineHeight:1.65,
                        textDecoration: checked[item.id]?"line-through":"none",
                        transition:"all .15s" }}>
                        {item.text}
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══════════ TAB 2 — PR GEN ══════════ */}
        {tab===2 && (
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, alignItems:"start" }}>

            {/* Input */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.18em" }}>LANG</span>
                <select value={lang} onChange={e=>setLang(e.target.value)} style={{
                  ...inputStyle, padding:"5px 10px", width:"auto", cursor:"pointer", color:"#ffd700",
                }}>
                  {LANGS.map(l=><option key={l}>{l}</option>)}
                </select>
              </div>

              <div>
                <div style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.18em",
                  marginBottom:7, fontWeight:700 }}>CONTEXT (optional)</div>
                <textarea value={prCtx} onChange={e=>setPrCtx(e.target.value)}
                  placeholder="What does this PR do? Any reviewer context..."
                  style={{ ...inputStyle, height:72, resize:"vertical", display:"block" }}/>
              </div>

              <div style={{ border:"1px solid #1e2730", borderRadius:4, overflow:"hidden" }}>
                <div style={{ background:"#0d1117", padding:"7px 14px",
                  borderBottom:"1px solid #1e2730", display:"flex", alignItems:"center", gap:8 }}>
                  <div style={{ width:6,height:6,borderRadius:"50%",background:"#ffd700",
                    animation:"pulse 2s ease infinite" }}/>
                  <span style={{ fontSize:9, color:"#2e3d50", letterSpacing:"0.15em" }}>
                    DIFF.{lang.toLowerCase().replace(/[/\s]/g,"_")}
                  </span>
                </div>
                <textarea value={code} onChange={e=>setCode(e.target.value)}
                  placeholder="// Paste the code you're submitting as a PR..."
                  style={{ ...inputStyle, height:340, border:"none", borderRadius:0,
                    resize:"vertical", display:"block" }}/>
              </div>

              <button onClick={runPR} disabled={loading||!code.trim()} style={{
                background: loading?"transparent":"rgba(255,215,0,.07)",
                border:`1px solid ${loading||!code.trim()?"#1e2730":"#ffd700"}`,
                color: loading||!code.trim()?"#2e3d50":"#ffd700",
                padding:"13px", fontFamily:"inherit", fontSize:11, fontWeight:700,
                letterSpacing:"0.22em", cursor:loading||!code.trim()?"not-allowed":"pointer",
                borderRadius:4, transition:"all .2s",
              }}>
                {loading
                  ? <span style={{ animation:"pulse 1s infinite" }}>▶ GENERATING...</span>
                  : "▶  GENERATE PR DESCRIPTION"}
              </button>

              {err && (
                <div style={{ padding:"10px 14px", background:"rgba(255,59,59,.08)",
                  border:"1px solid rgba(255,59,59,.3)", borderRadius:4,
                  color:"#ff3b3b", fontSize:11 }}>✗ {err}</div>
              )}
            </div>

            {/* Output */}
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {!prData && !loading && (
                <div style={{ height:500, border:"1px dashed #1a2232", borderRadius:4,
                  display:"flex", flexDirection:"column", alignItems:"center",
                  justifyContent:"center", gap:14 }}>
                  <div style={{ fontSize:48, color:"#1a2232" }}>⬡</div>
                  <div style={{ fontSize:10, color:"#1a2232", letterSpacing:"0.2em" }}>AWAITING INPUT</div>
                </div>
              )}

              {loading && (
                <div style={{ height:500, border:"1px solid #1e2730", borderRadius:4,
                  display:"flex", alignItems:"center", justifyContent:"center",
                  background:"#0b0e11" }}>
                  <span style={{ fontSize:10, color:"#2e3d50", letterSpacing:"0.15em",
                    animation:"pulse 1s infinite" }}>GENERATING PR DESCRIPTION...</span>
                </div>
              )}

              {prData && (
                <div style={{ display:"flex", flexDirection:"column", gap:12,
                  animation:"fadeSlide .4s ease" }}>

                  {/* Title */}
                  {card(<>
                    <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                      <span style={{
                        fontSize:9, fontWeight:700, letterSpacing:"0.15em",
                        color: PR_COLORS[prData.type]||"#888",
                        padding:"3px 8px",
                        border:`1px solid ${PR_COLORS[prData.type]||"#888"}44`,
                        borderRadius:2,
                        background:`${PR_COLORS[prData.type]||"#888"}0f`,
                      }}>{(prData.type||"").toUpperCase()}</span>
                      <button className="copy-btn" onClick={copyPR} style={{
                        marginLeft:"auto", background:"none",
                        border:"1px solid #1e2730", color: copied?"#69ff6e":"#2e3d50",
                        padding:"4px 12px", fontSize:9, fontFamily:"inherit",
                        letterSpacing:"0.15em", cursor:"pointer", borderRadius:3,
                        transition:"all .15s", fontWeight:700,
                      }}>
                        {copied?"✓ COPIED":"COPY MD"}
                      </button>
                    </div>
                    <div style={{ fontSize:14, fontWeight:600, color:"#e6edf3", lineHeight:1.5 }}>
                      {prData.title}
                    </div>
                  </>)}

                  {[
                    { label:"SUMMARY",         content:prData.summary,          color:"#c9d1d9" },
                    { label:"SECURITY IMPACT",  content:prData.security_impact,  color:"#ff8c00" },
                    { label:"TESTING",          content:prData.testing,          color:"#4fc3f7" },
                    { label:"BREAKING CHANGES", content:prData.breaking_changes, color:"#ffd700" },
                  ].filter(f=>f.content).map(({label,content,color})=>
                    card(<key={label}>
                      {sectionHeader(label, color)}
                      <p style={{ fontSize:11, color:"#8b949e", lineHeight:1.75 }}>{content}</p>
                    </key>, {key:label})
                  )}

                  {prData.changes?.length>0 && card(<>
                    {sectionHeader("CHANGES")}
                    {prData.changes.map((c,i)=>(
                      <div key={i} style={{ fontSize:11, color:"#8b949e", padding:"3px 0",
                        display:"flex", gap:8, lineHeight:1.65 }}>
                        <span style={{ color:"#69ff6e" }}>+</span>{c}
                      </div>
                    ))}
                  </>)}

                  {prData.review_focus?.length>0 && card(<>
                    {sectionHeader("REVIEWER FOCUS","#ff8c00")}
                    {prData.review_focus.map((c,i)=>(
                      <div key={i} style={{ fontSize:11, color:"#8b949e", padding:"3px 0",
                        display:"flex", gap:8, lineHeight:1.65 }}>
                        <span style={{ color:"#ff8c00" }}>□</span>{c}
                      </div>
                    ))}
                  </>)}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
