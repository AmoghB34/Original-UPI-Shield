import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";

export type TransactionHistoryRow = {
  occurred_at: string;
  amount: number;
  receiver_upi: string;
  phone_number?: string;
};

const DUMMY_VALUES = ["example@upi", "0000000000", "0.00"];

export function parseTransactionHistoryCsv(file: File): Promise<TransactionHistoryRow[]> {
  if (file.size > 1_000_000) return Promise.reject(new Error("Choose a CSV smaller than 1 MB."));
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: ({ data, errors, meta }) => {
        if (errors.length) return reject(new Error("The CSV contains invalid rows. Check its formatting and try again."));
        const columns = (meta.fields ?? []).map((field) => field.trim().toLowerCase());
        if (!["transaction_timestamp", "amount", "receiver_upi"].every((field) => columns.includes(field))) {
          return reject(new Error("CSV headers must include transaction_timestamp, amount, and receiver_upi."));
        }
        if (data.length !== 15) return reject(new Error("The CSV must contain exactly 15 transactions."));
                const normalized = data.map((record, index) => {
                  const row = Object.fromEntries(Object.entries(record).map(([key, value]) => [key.trim().toLowerCase(), value.trim()]));
                  const occurredAt = Date.parse(row.transaction_timestamp ?? "");
                  const amount = Number(row.amount);
                  const receiver = row.receiver_upi ?? "";
                  const phone = row.phone_number ?? "";
                  if (!Number.isFinite(occurredAt) || !Number.isFinite(amount) || amount <= 0 || amount > 10_000_000 || !/^[^\s@]+@[^\s@]+$/.test(receiver) || receiver.length > 120) {
                    throw new Error(`CSV row ${index + 2} has an invalid timestamp, amount, or receiver UPI ID.`);
                  }
                  if (phone && !/^\+?[0-9]{10,15}$/.test(phone)) {
                    throw new Error(`CSV row ${index + 2} has an invalid phone number.`);
                  }
                  // Check for dummy/template values
                  if (DUMMY_VALUES.includes(receiver) || DUMMY_VALUES.includes(phone) || amount === 0) {
                    throw new Error(`CSV row ${index + 2} appears to contain template/placeholder data. Please replace all 15 rows with your actual transaction data.`);
                  }
                  return { occurred_at: new Date(occurredAt).toISOString(), amount, receiver_upi: receiver, phone_number: phone || undefined };
                });
                resolve(normalized);
      },
      error: () => reject(new Error("Unable to read this CSV file.")),
    });
  });
}

export async function replaceTransactionHistory(rows: TransactionHistoryRow[]) {
  const { data, error } = await supabase.rpc("replace_my_transaction_history", { p_rows: rows });
  if (error) throw error;
  return Number(data);
}

export async function getTransactionHistoryCount() {
  const { count, error } = await supabase.from("transaction_history").select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

export async function clearTransactionHistory() {
  const { data, error } = await supabase.rpc("replace_my_transaction_history", { p_rows: [] });
  if (error) throw error;
  return Number(data);
}
