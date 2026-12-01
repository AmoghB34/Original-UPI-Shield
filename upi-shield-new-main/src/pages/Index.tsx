import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, ArrowUpRight, Bell, Check, ChevronDown, CircleHelp, Clock3, Download, FileCheck2, Fingerprint, Gauge, Laptop, LayoutDashboard, LockKeyhole, LogOut, Menu, Plus, Shield, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { request } from "@/lib/upi-api";
import EmailCodeLogin from "@/components/EmailCodeLogin";
import TransactionHistoryManager from "@/components/TransactionHistoryManager";
import "./Index.css";

type User = { id: string; name: string; username: string; role: string };
type Transaction = { id: string; amount: number; receiver: string; phone_number?: string; created_at: string };
type Assessment = { id: string; transaction_id: string; score: number; category: string; probability: number };
type Dash = { transaction_count: number; pending_consents: number; transactions: Transaction[]; assessments: Assessment[] };
type AssessmentResult = {
  transaction_id: string | number;
  risk_category: string;
  risk_score: number;
  fraud_probability: number;
  receiver_found?: boolean;
  receiver_check_available?: boolean;
  verification_status?: string;
  explanation: {
    recommendation: string;
    factors: string[];
    history_warning?: boolean;
  };
};
type ConsentRequestItem = {
  id: number;
  transaction_id: string | number;
  sender: string;
  status: string;
  requested_at: string;
};
type ReportData = {
  error?: string;
  rows?: number;
  metrics?: {
    accuracy: number;
    precision?: number;
    recall?: number;
    f1?: number;
  };
  [key: string]: unknown;
};
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
type Page = "Overview" | "Transactions" | "Consent requests" | "Risk insights" | "Preprocessing" | "Model performance" | "Privacy & security" | "Objective verification";
const navItems: { label: Page; icon: typeof LayoutDashboard }[] = [{ label: "Overview", icon: LayoutDashboard }, { label: "Transactions", icon: Activity }, { label: "Consent requests", icon: Users }, { label: "Risk insights", icon: Gauge }, { label: "Preprocessing", icon: FileCheck2 }, { label: "Model performance", icon: Sparkles }, { label: "Privacy & security", icon: LockKeyhole }, { label: "Objective verification", icon: ShieldCheck }];
const money = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

function Mark() { return <div className="brand-mark"><ShieldCheck size={21} strokeWidth={2.3} /></div>; }
const Login = EmailCodeLogin;
function AppShell({ user, onLogout }: { user: User; onLogout: () => void }) {
 const [page, setPage] = useState<Page>("Overview"); const [dash, setDash] = useState<Dash | null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [mobileNav, setMobileNav] = useState(false); const [result, setResult] = useState<AssessmentResult | null>(null); const [requests, setRequests] = useState<ConsentRequestItem[]>([]); const [report, setReport] = useState<ReportData | null>(null); const [success, setSuccess] = useState("");
 const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
 const [showDesktopModal, setShowDesktopModal] = useState(false);

 useEffect(() => {
   const handler = (e: Event) => {
     e.preventDefault();
     setInstallPrompt(e as BeforeInstallPromptEvent);
   };
   window.addEventListener("beforeinstallprompt", handler);
   return () => window.removeEventListener("beforeinstallprompt", handler);
 }, []);

 async function handleInstallPwa() {
   if (installPrompt) {
     await installPrompt.prompt();
     const choice = await installPrompt.userChoice;
     if (choice.outcome === "accepted") {
       setInstallPrompt(null);
     }
   } else {
     setShowDesktopModal(true);
   }
 }

 async function load() { try { const d = await request<Dash>("/dashboard"); setDash(d); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Backend unavailable"); } }
 useEffect(()=>{ void load(); }, []);
 useEffect(()=>{ if(page === "Consent requests") void request<{ requests: ConsentRequestItem[] }>("/consents").then(d=>setRequests(d.requests)).catch(e=>setError(e.message)); if(page === "Preprocessing") void request<ReportData>("/reports/preprocessing").then(setReport).catch(e=>setReport({error:e.message})); if(page === "Model performance") void request<ReportData>("/reports/model").then(setReport).catch(e=>setReport({error:e.message})); },[page]);
 async function logout() { try { await request("/logout", "POST"); } finally { onLogout(); } }
 async function transaction(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setError(""); const data: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget).entries()); data.amount = Number(data.amount); data.transactions_last_24h = Number(data.transactions_last_24h); data.phone_number = String(data.phone_number || "").trim(); data.is_new_receiver = data.is_new_receiver === "on"; data.request_receiver_consent = data.request_receiver_consent === "on"; data.transaction_timestamp = new Date().toISOString(); try { const created = await request<{ transaction_id: string | number; verification_status: string; receiver_found: boolean }>("/transactions", "POST", data); const assessed = await request<AssessmentResult>(`/transactions/${created.transaction_id}/assess`, "POST", {}); setResult({...assessed, verification_status: created.verification_status, receiver_found: created.receiver_found}); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Could not assess transaction"); } finally { setBusy(false); } }
 async function consent(id: number, decision: string) { try { await request(`/consents/${id}/respond`, "POST", {decision}); setRequests((prev)=>prev.map(r=>r.id===id?{...r,status:decision}:r)); } catch(e) { setError(e instanceof Error?e.message:"Unable to respond"); } }
 const chart = useMemo(()=>[...(dash?.assessments||[])].reverse().map((a,i)=>({name:`#${i+1}`, score:a.score})),[dash]);
 return <div className="app-layout"><aside className={`sidebar ${mobileNav?"open":""}`}><div className="sidebar-brand"><Mark/><div><strong>upi<span>shield</span></strong><small>TRANSACTION SAFETY</small></div><button className="mobile-close" onClick={()=>setMobileNav(false)}><X size={19}/></button></div><div className="workspace"><span className="workspace-avatar">{user.name.slice(0,1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.role === "admin" ? "Administrator" : "Personal account"}</small></div><ChevronDown size={15}/></div><nav className="sidebar-nav">{navItems.map(({label,icon:Icon})=><button key={label} className={page===label?"nav-item active":"nav-item"} onClick={()=>{setPage(label);setMobileNav(false);setResult(null)}}><Icon size={18}/><span>{label}</span>{label==="Consent requests"&&dash?.pending_consents? <b>{dash.pending_consents}</b>:null}</button>)}</nav><div className="sidebar-bottom"><div className="privacy-card"><div><LockKeyhole size={16}/><span>Privacy protected</span></div><p>Only share what you choose. You stay in control.</p><button onClick={()=>setPage("Privacy & security")}>Manage privacy <ArrowUpRight size={13}/></button></div><button className="nav-item signout" onClick={logout}><LogOut size={18}/><span>Sign out</span></button><div className="sidebar-version">UPI Shield · Learning prototype</div></div></aside><main className="main-area"><header className="topbar"><button className="menu-button" onClick={()=>setMobileNav(true)}><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{page}</strong></div><div className="topbar-actions"><button className="desktop-launcher-btn" onClick={() => setShowDesktopModal(true)} title="Run as Desktop App (.exe)"><Laptop size={14} /> <span>Desktop (.exe)</span></button><span className="demo-pill"><span/> {user.role === "preview" ? "Preview mode" : "Supabase connected"}</span><button className="icon-button" title="Help"><CircleHelp size={18}/></button><button className="notification-button" onClick={()=>setPage("Consent requests")} title="Consent requests"><Bell size={18}/>{dash?.pending_consents? <i/>:null}</button><div className="top-avatar">{user.name.slice(0,1).toUpperCase()}</div></div></header><section className="page-content">{user.role === "preview"&&<div className="preview-banner"><ShieldCheck size={17}/><span><strong>Guest preview</strong> — no Supabase data is read or saved. Risk assessments run only if the local model is available.</span></div>}{success&&<div className="upload-success"><Check size={16}/>{success}</div>}{error&&<div className="inline-error global-error"><AlertTriangle size={17}/>{error}<button onClick={()=>setError("")}><X size={16}/></button></div>}{page==="Overview"&&<><div className="welcome-row"><div><div className="eyebrow">{new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"}).toUpperCase()}</div><h1>Good to see you, {user.name.split(" ")[0]} <span className="wave">✦</span></h1><p>Here’s your transaction safety snapshot.</p></div><button className="primary-button compact" onClick={()=>setPage("Transactions")}><Plus size={17}/> New assessment</button></div><div className="notice-banner"><div className="notice-icon"><ShieldCheck size={20}/></div><div><strong>Advisory, never action.</strong><span>UPI Shield shares insights only. No payment is ever approved, blocked or executed.</span></div><button onClick={()=>setPage("Objective verification")}><ArrowUpRight size={16}/></button></div><div className="stats-grid"><Stat icon={Activity} title="Transactions assessed" value={dash?.transaction_count??"—"} sub="Your recent activity" tone="blue"/><Stat icon={Bell} title="Pending consent" value={dash?.pending_consents??"—"} sub="Receiver requests to review" tone="amber"/><Stat icon={ShieldCheck} title="Risk checks" value={dash?.assessments?.length??"—"} sub="Model-based assessments" tone="green"/><Stat icon={Fingerprint} title="Your data" value="Private" sub="Permission-led by default" tone="violet"/></div><div className="overview-grid"><div className="panel chart-panel"><div className="panel-heading"><div><span className="eyebrow">RECENT SIGNALS</span><h3>Risk score activity</h3></div><span className="range-chip">Recent</span></div>{chart.length?<div className="chart-wrap"><ResponsiveContainer width="100%" height="230"><AreaChart data={chart}><defs><linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3686c5" stopOpacity={.23}/><stop offset="90%" stopColor="#3686c5" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#eaf0f4" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill:"#8b9aa8",fontSize:11}}/><YAxis domain={[0,100]} axisLine={false} tickLine={false} tick={{fill:"#8b9aa8",fontSize:11}}/><Tooltip contentStyle={{borderRadius:12,border:"1px solid #e6edf2",boxShadow:"0 8px 24px #1232"}}/><Area dataKey="score" stroke="#2679b8" strokeWidth={2.5} fill="url(#scoreFill)"/></AreaChart></ResponsiveContainer></div>:<Empty icon={Activity} title="Your risk activity starts here" detail="Submit a transaction to see model-based insights plotted here."/>}</div><div className="panel side-insight"><div className="panel-heading"><div><span className="eyebrow">YOUR SAFETY CHECKLIST</span><h3>Small steps, safer transfers</h3></div><ShieldCheck size={20} className="heading-icon"/></div><div className="check-list"><CheckRow title="Verify the receiver" text="Double-check the UPI ID before paying."/><CheckRow title="Review the advisory" text="Look at the risk factors, not just the score."/><CheckRow title="Share by choice" text="Transaction history needs receiver consent."/></div><div className="trust-note"><LockKeyhole size={15}/> We never ask for your PIN or OTP.</div></div></div><div className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR HISTORY</span><h3>Recent transactions</h3></div><button className="text-button" onClick={()=>setPage("Transactions")}>View all <ArrowUpRight size={14}/></button></div><Transactions rows={dash?.transactions||[]} assessments={dash?.assessments||[]}/></div></>}
 {page==="Transactions"&&<><PageTitle eyebrow="PRE-PAYMENT ADVISORY" title="Assess a transaction" text="Enter transaction details to get a model-based risk advisory. This does not initiate a payment."/><div className="history-import-prompt"><AlertTriangle size={16}/><span>Transaction history CSV is optional. If you have not uploaded one, 15 points are added to the risk score. Upload it during sign-in or in Privacy & security.</span></div><div className="form-grid"><form className="panel transaction-form" onSubmit={transaction}><div className="form-section-title"><span className="section-number">01</span><div><strong>Transaction details</strong><small>Only simulated details. Never enter payment credentials.</small></div></div><div className="field-grid"><Field label="Receiver UPI ID" name="receiver_upi" placeholder="receiver@upi" required/><Field label="Receiver UPI Shield username (optional)" name="receiver_shield_username" placeholder="e.g. receiver_123"/><Field label="Phone number (Mobile)" name="phone_number" type="tel" placeholder="+91 98765 43210"/><Field label="Amount (₹)" name="amount" type="number" placeholder="2,500" required min="0.01" step="0.01"/><Field label="Transactions in last 24 hours" name="transactions_last_24h" type="number" defaultValue="0" min="0"/></div><div className="toggle-fields"><CheckField name="is_new_receiver" label="New receiver (used when no history is uploaded)"/></div><p className="auto-feature-note">Transaction time and your account age are calculated automatically. A saved CSV provides recent frequency, average amount, deviation, and new-receiver status; without one, use the frequency and new-receiver inputs. Device/location changes, failed attempts, and receiver account age stay unknown and are handled by the model imputer. Receiver lookup uses this username, or the UPI ID prefix before @ when blank.</p><div className="consent-hint"><Users size={17}/><span>Receiver consent does not affect the score. A missing UPI Shield username adds 10 points, capped at 100. Registration checks use the entered username (or the UPI ID prefix before @ when blank); they do not verify bank-side ownership.</span></div><div className="toggle-fields"><CheckField name="request_receiver_consent" label="Request optional receiver verification" defaultChecked/></div><button className="primary-button" disabled={busy}>{busy?"Assessing…":"Assess transaction"}<ArrowUpRight size={17}/></button></form><div className="form-aside"><div className="panel assurance-panel"><div className="assurance-icon"><ShieldCheck size={25}/></div><h3>A considered second look</h3><p>Our Random Forest model analyzes patterns to give you useful context before a payment decision.</p><div className="assurance-rule"><Check size={15}/> Risk score comes from model probability</div><div className="assurance-rule"><Check size={15}/> Receiver history shared only with consent</div><div className="assurance-rule"><Check size={15}/> Your payment is never touched</div></div><div className="disclaimer-card"><AlertTriangle size={17}/><p><strong>Learning prototype</strong><br/>Scores and thresholds are educational—not bank-approved or a guarantee of safety.</p></div></div></div>{result&&<div className="panel result-panel"><div className={`result-icon ${result.risk_category.toLowerCase()}`}><Shield size={25}/></div><div className="result-copy"><span className="eyebrow">RISK ADVISORY · TRANSACTION #{result.transaction_id}</span><h3>{result.risk_category} risk <span>{result.risk_score}/100</span></h3>{result.receiver_check_available && result.receiver_found === false && <div className="receiver-unregistered-alert"><AlertTriangle size={15}/><span><strong>Receiver not found in UPI Shield.</strong> Verify the complete UPI ID and payee independently. This is a registration alert, not proof of fraud.</span></div>}<p>{result.explanation.recommendation}</p><div className="factor-tags">{result.explanation.factors.map((f:string)=><span key={f}>{f}</span>)}</div><small>Receiver app status: {result.receiver_check_available===false?"Not checked in guest preview":result.receiver_found?"Registered in UPI Shield":"No matching UPI Shield account"}. Consent status: {result.verification_status}. Registration checks use the entered username (or the UPI ID prefix before @ when blank); they do not verify bank-side ownership.</small>{result.explanation.history_warning&&<div className="missing-history-warning"><AlertTriangle size={15}/><span>No personal history CSV was uploaded. 15 points were added to the risk score (capped at 100).</span></div>}</div><div className="probability"><strong>{(result.fraud_probability*100).toFixed(1)}%</strong><small>base model probability</small><button className="text-button" onClick={()=>setResult(null)}>Dismiss <X size={14}/></button></div></div>}</>}
 {page==="Consent requests"&&<><PageTitle eyebrow="YOUR PERMISSION MATTERS" title="Consent requests" text="You decide whether to share selected transaction details. Declining is not a fraud signal."/>{requests.length?requests.map(r=><div className="panel consent-row" key={r.id}><div className="consent-icon"><Users size={20}/></div><div className="consent-copy"><strong>Verification request from @{r.sender}</strong><span>Transaction #{r.transaction_id} · {new Date(r.requested_at).toLocaleString()}</span><small>Accept shares only selected details for this risk assessment.</small></div><span className={`status-pill ${r.status}`}>{r.status}</span>{r.status==="pending"&&<div className="consent-actions"><button className="secondary-button" onClick={()=>consent(r.id,"declined")}>Decline</button><button className="primary-button compact" onClick={()=>consent(r.id,"accepted")}><Check size={15}/> Accept</button></div>}{r.status==="accepted"&&<button className="text-button withdraw" onClick={()=>request(`/consents/${r.id}/withdraw`,"POST",{}).then(()=>setRequests(x=>x.map(y=>y.id===r.id?{...y,status:"withdrawn"}:y))).catch(e=>setError(e.message))}>Withdraw consent</button>}</div>):<Empty icon={Users} title="No consent requests" detail="When someone requests verification, it will appear here. Nothing is shared without your approval."/>}</>}
 {page==="Risk insights"&&<><PageTitle eyebrow="MODEL-BASED ADVISORY" title="Risk insights" text="A helpful signal, not a decision. Review your recent model assessments."/><div className="panel activity-panel"><Transactions rows={dash?.transactions||[]} assessments={dash?.assessments||[]}/></div><div className="disclaimer-card wide"><AlertTriangle size={17}/><p>Risk categories use prototype thresholds (0–30 Low, 31–70 Medium, 71–100 High). They are not bank-approved fraud thresholds. Always independently verify the payee.</p></div></>}
  {(page==="Preprocessing"||page==="Model performance")&&<><PageTitle eyebrow="TRANSPARENCY & EVALUATION" title={page} text="Actual saved artifacts from the training workflow. Synthetic-data results are educational only."/>{page==="Preprocessing"&&user.role==="admin"&&<label className="upload-control">Upload CSV & train model<input type="file" accept=".csv,text/csv" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setError("");setSuccess("");setBusy(true);const data=new FormData();data.append("file",file);try{const result=await request<ReportData>("/admin/dataset","POST",data);const acc = result.metrics?.accuracy ?? 0; setSuccess(`Model trained on ${result.rows ?? 0} rows · holdout accuracy ${(acc*100).toFixed(1)}%. Synthetic data metrics are educational only.`)}catch(err){setError(err instanceof Error?err.message:"CSV upload or training failed")}finally{setBusy(false);e.target.value=""}}}/></label>}{report?.error?<Empty icon={FileCheck2} title="Training report not available" detail={report.error}/>:<div className="panel report-panel"><pre>{JSON.stringify(report,null,2)}</pre></div>}</>}
 {page==="Privacy & security"&&<><PageTitle eyebrow="YOUR DATA, YOUR RULES" title="Privacy & security" text="This local learning prototype does not connect to bank or UPI payment infrastructure."/><div className="privacy-grid">{user.role!=="preview"&&<TransactionHistoryManager/>}<div className="panel privacy-tile"><Fingerprint/><h3>Unique UPI Shield username</h3><p>Your username identifies your UPI Shield account for receiver matching. Phone SMS OTP is not used for sign-up or sign-in.</p></div><div className="panel privacy-tile"><LockKeyhole/><h3>Account security</h3><p>Passwords are managed by Supabase Auth. Use a strong, unique password to protect your account.</p></div><div className="panel privacy-tile"><Users/><h3>Consent controls</h3><p>Receiver history is shared only after an explicit acceptance. Withdrawal removes the shared snapshot.</p><button className="secondary-button" onClick={()=>setPage("Consent requests")}>Manage consent requests</button></div><div className="panel privacy-tile"><Fingerprint/><h3>Never collect secrets</h3><p>UPI PINs, payment OTPs, bank passwords and payment credentials are never requested or stored.</p></div></div><div className="danger-zone"><div><strong>Delete your account and associated data</strong><p>This permanently deletes your account and linked records from your Supabase account.</p></div><button className="danger-button" onClick={async()=>{if(confirm("Delete your account and associated data permanently?")){try{await request("/account","DELETE");onLogout()}catch(e){setError(e instanceof Error?e.message:"Unable to delete account")}}}}>Delete account</button></div></>}
 {page==="Objective verification"&&<><PageTitle eyebrow="PROJECT ACCEPTANCE CHECKLIST" title="Objective verification" text="Status reflects available saved artifacts and live checks—not simply the presence of a page."/><div className="objective-cards"><Objective n="01" title="Secure data collection" checks={["Authentication and password hashing","Transaction data stored in Supabase","Consent and withdrawal endpoints"]} status={dash?"PARTIAL":"NOT TESTED"}/><Objective n="02" title="Data preprocessing" checks={["Duplicate and missing-value report","Variance + correlation filtering","Leakage-safe train/test split"]} status={report&&!report.error?"PASS":"NOT TESTED"}/><Objective n="03" title="Fraud detection" checks={["Random Forest saved model","Held-out model metrics","Live probability assessment"]} status={dash?.assessments.length?"PARTIAL":"NOT TESTED"}/><Objective n="04" title="Risk & privacy" checks={["Probability-based risk score","Consent-aware advisory","Privacy and deletion controls"]} status={dash?"PARTIAL":"NOT TESTED"}/></div><div className="disclaimer-card wide"><CircleHelp size={17}/><p>Automated test results are not yet available in the browser. No feature is marked PASS solely because a UI page exists. Run the pytest suite in the local backend to verify implementation.</p></div></>}
 <footer className="page-footer"><span>UPI Shield is a local educational prototype.</span><span>Advisory only · Never initiates a payment</span></footer></section></main>{mobileNav&&<button className="nav-scrim" aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
 {showDesktopModal && (
   <div className="modal-backdrop" onClick={() => setShowDesktopModal(false)}>
     <div className="desktop-modal" onClick={(e) => e.stopPropagation()}>
       <div className="modal-header">
         <div className="modal-title-wrap">
           <div className="modal-icon"><Laptop size={22} /></div>
           <div>
             <h3>Run UPI Shield as Desktop App</h3>
             <p>Multiple options to run like a native .exe on your computer</p>
           </div>
         </div>
         <button className="modal-close-btn" onClick={() => setShowDesktopModal(false)}><X size={18} /></button>
       </div>
       <div className="modal-options">
         <div className="option-card primary-opt">
           <span className="option-badge">Instant 1-Click</span>
           <h4>1. Windows 1-Click Launcher</h4>
           <p>No commands needed. Double-click the included launcher file in your project folder:</p>
           <div className="code-snippet">
             <code>run-windows.bat</code>
           </div>
           <small>Automatically checks Node.js, installs dependencies if needed, and starts the app.</small>
         </div>
         <div className="option-card">
           <span className="option-badge">Native Window</span>
           <h4>2. Install as Desktop App (PWA)</h4>
           <p>Runs as a standalone desktop window with its own icon in the taskbar and Start Menu.</p>
           {installPrompt ? (
             <button className="primary-button compact" onClick={handleInstallPwa}><Download size={14} /> Install Desktop App Now</button>
           ) : (
             <div className="pwa-instructions">
               <span>Click the <strong>Install icon</strong> in your browser address bar (or Menu &gt; Install UPI Shield)</span>
             </div>
           )}
         </div>
         <div className="option-card">
           <span className="option-badge">Executable (.exe)</span>
           <h4>3. Build Standalone .exe Installer</h4>
           <p>Package into a standalone Windows executable (.exe) using Electron:</p>
           <div className="code-snippet">
             <code>npm run build:exe</code>
           </div>
           <small>Full instructions are provided in <strong>DESKTOP_EXE_GUIDE.md</strong>.</small>
         </div>
       </div>
       <div className="modal-footer">
         <button className="secondary-button" onClick={() => setShowDesktopModal(false)}>Got it</button>
       </div>
     </div>
   </div>
 )}
 </div>
}
function Stat({icon:Icon,title,value,sub,tone}:{icon:typeof Activity;title:string;value:string|number;sub:string;tone:string}) { return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18}/></div><span className="stat-title">{title}</span><strong>{value}</strong><small>{sub}</small></div> }
function PageTitle({eyebrow,title,text}:{eyebrow:string;title:string;text:string}) {return <div className="page-title"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div>}
function Empty({icon:Icon,title,detail}:{icon:typeof Activity;title:string;detail:string}) {return <div className="empty-state"><div><Icon size={24}/></div><strong>{title}</strong><p>{detail}</p></div>}
function CheckRow({title,text}:{title:string;text:string}){return <div className="check-row"><div><Check size={14}/></div><span><strong>{title}</strong><small>{text}</small></span></div>}
function Transactions({rows,assessments}:{rows:Transaction[];assessments:Assessment[]}) { if(!rows.length)return <Empty icon={Activity} title="No transactions yet" detail="Your assessments will show here once you submit a transaction."/>; return <div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Receiver</th><th>Phone number</th><th>Amount</th><th>Risk advisory</th><th>Date</th></tr></thead><tbody>{rows.map(t=>{const a=assessments.find(x=>x.transaction_id===t.id);return <tr key={t.id}><td><span className="tx-id">TX-{String(t.id).padStart(5,"0")}</span></td><td><span className="receiver-cell"><span className="receiver-avatar">{t.receiver.slice(0,1).toUpperCase()}</span>{t.receiver}</span></td><td><span className="phone-cell">{t.phone_number || "—"}</span></td><td className="amount-cell">{money(t.amount)}</td><td>{a?<span className={`status-pill ${a.category.toLowerCase()}`}>{a.category} · {a.score}</span>:<span className="status-pill pending">Pending model</span>}</td><td className="date-cell">{new Date(t.created_at).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})}</td></tr>})}</tbody></table></div> }
function Field({label,name,type="text",placeholder,required,min,step,defaultValue}:{label:string;name:string;type?:string;placeholder?:string;required?:boolean;min?:string;step?:string;defaultValue?:string}) {return <label className="form-field">{label}<input name={name} type={type} placeholder={placeholder} required={required} min={min} step={step} defaultValue={defaultValue}/></label>}
function CheckField({name,label,defaultChecked=false}:{name:string;label:string;defaultChecked?:boolean}) {return <label className="check-field"><input type="checkbox" name={name} defaultChecked={defaultChecked}/><span>{label}</span></label>}
function Objective({n,title,checks,status}:{n:string;title:string;checks:string[];status:string}) {return <div className="panel objective-card"><div className="objective-top"><span>{n}</span><b className={status.toLowerCase().replace(" ","-")}>{status}</b></div><h3>{title}</h3>{checks.map(c=><div className="objective-check" key={c}><span>{status==="PASS"?<Check size={13}/>:<Clock3 size={13}/>}</span>{c}</div>)}</div>}

export default function Index() {const [user,setUser]=useState<User|null>(null);const [checking,setChecking]=useState(true);useEffect(()=>{if(localStorage.getItem("upi-demo-mode")==="1"){setUser({id:"preview",name:"Demo User",username:"preview",role:"preview"});setChecking(false);return}request("/me").then(d=>setUser(d.user)).catch(()=>{}).finally(()=>setChecking(false))},[]);if(checking)return <div className="loading-screen"><Mark/><span>Connecting to UPI Shield…</span></div>;return user?<AppShell user={user} onLogout={()=>{localStorage.removeItem("upi-demo-mode");setUser(null)}}/>:<Login onLogin={setUser} onDemo={()=>{localStorage.setItem("upi-demo-mode","1");setUser({id:"preview",name:"Demo User",username:"preview",role:"preview"})}}/>}
