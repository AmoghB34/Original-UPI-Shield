import { useEffect, useState } from "react";
import { AlertTriangle, Check, FileUp, Trash2 } from "lucide-react";
import { clearTransactionHistory, getTransactionHistoryCount, parseTransactionHistoryCsv, replaceTransactionHistory } from "@/lib/transaction-history";
import "./TransactionHistoryManager.css";

export default function TransactionHistoryManager() {
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refreshCount() {
    try {
      setCount(await getTransactionHistoryCount());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your history status.");
    }
  }

  useEffect(() => { void refreshCount(); }, []);

  async function upload(file?: File) {
    if (!file) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const rows = await parseTransactionHistoryCsv(file);
      const saved = await replaceTransactionHistory(rows);
      setCount(saved);
      setNotice(`Saved ${saved.toLocaleString()} transactions. This replaces your previously uploaded history.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save this CSV.");
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    if (!confirm("Delete your imported transaction history? This cannot be undone.")) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await clearTransactionHistory();
      setCount(0);
      setNotice("Imported transaction history deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete your history.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="panel history-manager"><div className="panel-heading"><div><span className="eyebrow">OPTIONAL · PRIVATE TO YOUR ACCOUNT</span><h3>Transaction history</h3></div><FileUp size={19} className="heading-icon"/></div><p>Upload your own CSV to calculate recent frequency and amount patterns automatically. It is saved securely to your account, used for future assessments, and never shared with a receiver.</p><small className="history-format">Columns: transaction_timestamp, amount, receiver_upi, phone_number · 15 transactions.</small><div className="history-actions"><label className="secondary-button"><FileUp size={15}/>{busy ? "Working…" : count ? "Replace history CSV" : "Upload history CSV"}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={(e)=>{void upload(e.target.files?.[0]);e.target.value=""}} hidden/></label>{count ? <button className="danger-button" disabled={busy} onClick={clear}><Trash2 size={14}/> Delete history</button> : <span className="history-count">{count === null ? "Checking history…" : "No history uploaded"}</span>}</div>{count !== null && count > 0 && <div className="history-count"><Check size={14}/> {count.toLocaleString()} saved transactions</div>}{notice && <div className="history-notice"><Check size={14}/>{notice}</div>}{error && <div className="inline-error"><AlertTriangle size={15}/>{error}</div>}</div>;
}
