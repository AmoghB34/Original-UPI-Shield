import { useState } from "react";
import { Activity, AlertTriangle, ArrowUpRight, Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { currentProfileFor, supabaseAuth } from "@/lib/upi-api";
import { parseTransactionHistoryCsv, replaceTransactionHistory, type TransactionHistoryRow } from "@/lib/transaction-history";
import { toast } from "sonner";
import "./EmailCodeLogin.css";

type User = { id: string; name: string; username: string; role: string };

function Mark() {
  return <div className="brand-mark"><ShieldCheck size={21} strokeWidth={2.3} /></div>;
}

export default function EmailCodeLogin({ onLogin, onDemo }: { onLogin: (user: User) => void; onDemo: () => void }) {
  const [register, setRegister] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [historyRows, setHistoryRows] = useState<TransactionHistoryRow[]>([]);
  const [showHistoryWarning, setShowHistoryWarning] = useState(false);

  async function handleHistoryFile(file: File) {
    setError("");
    setHistoryRows([]);
    if (!file) return;
    try {
      const rows = await parseTransactionHistoryCsv(file);
      if (rows.length < 15) {
        setError(`Please upload at least 15 transactions. You uploaded ${rows.length}.`);
        return;
      }
      setHistoryRows(rows);
      setNotice(`${rows.length.toLocaleString()} transactions ready to save after registration.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid CSV file");
    }
  }

  // Submit registration or sign-in form.
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");

    try {
      if (register) {
        // Unified Registration validation
        const username = String(form.get("username") ?? "").trim().toLowerCase();
        const fullName = String(form.get("full_name") ?? "").trim();

        if (historyRows.length < 15) {
          setError(`Please upload at least 15 transactions. You have ${historyRows.length}.`);
          setBusy(false);
          return;
        }

        const { error: registrationError } = await supabase.functions.invoke("register", {
          body: { email, password, username, display_name: fullName }
        });
        if (registrationError) {
          const response = (registrationError as { context?: Response }).context;
          const details = response ? await response.json().catch(() => null) : null;
          throw new Error(details?.error || registrationError.message);
        }

        const { data: signupData, error: signupError } = await supabaseAuth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: new URL("/auth/callback", window.location.origin).href,
            data: { username, display_name: fullName },
          },
        });
        if (signupError) throw signupError;
        if (!signupData.user || signupData.user.identities?.length === 0) {
          setRegister(false);
          throw new Error("We couldn't start verification for that address. If you already have an account, sign in; otherwise check that email confirmation is enabled.");
        }

        setPendingEmail(email);
        setCode("");
        setNotice("Check your inbox for the email confirmation code.");
      } else {
        const { data, error: authError } = await supabaseAuth.signInWithPassword({ email, password });
        if (authError) throw authError;
        if (!data.user) throw new Error("Sign-in did not return a user.");
        onLogin(await currentProfileFor(data.user));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveSelectedHistory() {
    if (!historyRows.length) return;
    try {
      const saved = await replaceTransactionHistory(historyRows);
      toast.success(`Saved ${saved.toLocaleString()} transaction-history rows.`);
    } catch {
      toast.error("Your CSV could not be saved. You can import it later in Privacy & security.");
    }
  }

  // Verify Email code if required by Supabase
  async function verifyEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const { data, error: verifyError } = await supabaseAuth.verifyOtp({ email: pendingEmail, token: code.trim(), type: "signup" });
      if (verifyError) throw verifyError;
      if (!data.user) throw new Error("Verification succeeded, but no account session was returned. Please sign in.");
      await saveSelectedHistory();
      onLogin(await currentProfileFor(data.user));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Code verification failed.";
      setError(/token.*(expired|invalid)|(expired|invalid).*token/i.test(message) ? "This code expired or was replaced by a newer one. Request a new code and use the latest email." : message);
    } finally {
      setBusy(false);
    }
  }

  async function resendEmailCode() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const { error: resendError } = await supabaseAuth.resend({
        type: "signup",
        email: pendingEmail,
        options: { emailRedirectTo: new URL("/auth/callback", window.location.origin).href },
      });
      if (resendError) throw resendError;
      setNotice("A new verification code was requested. Check your inbox and spam folder.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to resend the code.");
    } finally {
      setBusy(false);
    }
  }

  function resetAuth(nextRegister: boolean) {
    const hasHistory = historyRows.length > 0;
    setRegister(nextRegister);
    setPendingEmail("");
    setCode("");
    setHistoryRows([]);
    setError("");
    setNotice("");
    setShowHistoryWarning(nextRegister && !hasHistory);
  }

  function dismissHistoryWarning() {
    setShowHistoryWarning(false);
  }

  return (
    <main className="auth-page">
      <div className="auth-art">
        <div className="auth-brand">
          <Mark/>
          <span>upi<span className="brand-light">shield</span></span>
        </div>
        <div className="auth-message">
          <span className="eyebrow">Secure Account Access</span>
          <h1>Every payment<br/>deserves a <em>second look.</em></h1>
          <p>Get a thoughtful risk advisory before you pay. Sign in securely with your email and password.</p>
          <div className="auth-proof">
            <span><ShieldCheck size={16}/> Privacy-first by design</span>
            <span><LockKeyhole size={16}/> Secure password sign-in</span>
            <span><Check size={16}/> Unique UPI Shield username</span>
          </div>
        </div>
        <div className="auth-orbit">
          <div className="orbit-core"><ShieldCheck size={38}/></div>
          <span className="orbit-dot d1"><LockKeyhole size={16}/></span>
          <span className="orbit-dot d2"><Activity size={16}/></span>
          <span className="orbit-dot d3"><Check size={16}/></span>
        </div>
      </div>
      <section className="auth-panel">
        <div className="auth-card">
          <span className="eyebrow">UPI SHIELD · SECURE ACCESS</span>

          {pendingEmail ? (
            /* Email verification code flow */
            <form onSubmit={verifyEmail} className="auth-form">
              <h2>Verify your email</h2>
              <p className="muted">Enter the 6-digit code sent to {pendingEmail}.</p>
              <label>Email confirmation code
                <input
                  aria-label="6-digit verification code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e)=>setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter 6-digit code"
                />
              </label>
              {error && <div className="inline-error">{error}</div>}
              {notice && <div className="verification-notice">{notice}</div>}
              <button className="primary-button" disabled={busy || code.length !== 6}>
                {busy ? "Please wait…" : "Confirm Email & Complete Setup"}
                <ArrowUpRight size={17}/>
              </button>
              <button type="button" className="auth-text-button" disabled={busy} onClick={resendEmailCode}>Resend email code</button>
              <button type="button" className="auth-text-button" disabled={busy} onClick={()=>resetAuth(true)}>Use a different email</button>
            </form>
          ) : (
            /* Unified Sign-In or Registration Form */
            <form onSubmit={submit} className="auth-form">
              <h2>{register ? "Create your account" : "Sign in securely"}</h2>
              <p className="muted">
                {register
                  ? "Create an account with an email, password, and unique UPI Shield username."
                  : "Sign in with your email and password."}
              </p>

              {register && (
                <>
                  <label>Full name<input name="full_name" required placeholder="Your name"/></label>
                  <label>Unique UPI Shield username<input name="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9_]+" placeholder="Choose a unique handle"/></label>
                </>
              )}

              {register && (
                <div className="history-upload-section">
                  <label className="history-file-field">
                    Transaction history CSV (Required - 15 recent transactions)
                    <input type="file" accept=".csv,text/csv" required onChange={(e)=>handleHistoryFile(e.target.files?.[0])}/>
                  </label>
                  <small>Upload your 15 most recent transactions for pattern recognition. The CSV stays strictly private to your account.</small>

                  {historyRows.length > 0 && (
                    <div className={`history-status ${historyRows.length === 15 ? 'status-success' : 'status-warning'}`}>
                      {historyRows.length === 15 ? (
                        <span>✅ Verified: {historyRows.length} transactions uploaded successfully</span>
                      ) : (
                        <span>⚠️ {historyRows.length} of 15 transactions uploaded. Please upload exactly 15 transactions.</span>
                      )}
                    </div>
                  )}

                  {register && !historyRows.length && showHistoryWarning && (
                    <div className="history-warning-banner">
                      <AlertTriangle size={20} className="warning-icon"/>
                      <span><strong>⚠️ Transaction History Required:</strong> You must upload a CSV with your 15 most recent transactions. Without it, 15 points will be added to your risk score (capped at 100), and the model will use imputed default values.</span>
                      <button type="button" onClick={dismissHistoryWarning} className="warning-close">×</button>
                      <a href="/sample-transaction-history.csv" download className="download-csv-link">Download sample CSV template</a>
                    </div>
                  )}
                </div>
              )}

              <label>Email address
                <input name="email" required type="email" placeholder="you@example.com"/>
              </label>

              <label>Password
                <input name="password" required type="password" minLength={10} placeholder={register ? "At least 10 characters" : "Enter your password"}/>
              </label>

              {error && <div className="inline-error">{error}</div>}
              {notice && <div className="verification-notice">{notice}</div>}

              <button className="primary-button" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : register
                  ? "Complete Account Registration"
                  : "Sign In"}
                <ArrowUpRight size={17}/>
              </button>
            </form>
          )}

          <button type="button" className="demo-entry" onClick={onDemo}><ShieldCheck size={16}/> Explore the app without signing in</button>
          <p className="demo-entry-note">Read-only preview. No account, sample records, or data writes are created.</p>
          {!pendingEmail && (
            <div className="auth-switch">
              {register ? "Already have an account? " : "New to UPI Shield? "}
              <button type="button" onClick={()=>resetAuth(!register)}>{register ? "Sign in" : "Create account"}</button>
            </div>
          )}
          <div className="security-note">
            <LockKeyhole size={15}/> Email and password account access. Never enter bank PINs or payment OTPs here.
          </div>
        </div>
      </section>
    </main>
  );
}