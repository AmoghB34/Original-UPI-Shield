import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed." }), { status: 405, headers: jsonHeaders });

  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (!ip) return new Response(JSON.stringify({ error: "Registration is temporarily unavailable." }), { status: 503, headers: jsonHeaders });

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request." }), { status: 400, headers: jsonHeaders });
  }

  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const username = typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
  const displayName = typeof input.display_name === "string" ? input.display_name.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 10 || password.length > 128 || !/^[a-z0-9_]{3,32}$/.test(username) || !displayName || displayName.length > 120) {
    return new Response(JSON.stringify({ error: "Enter a valid email, username, name, and a 10–128 character password." }), { status: 400, headers: jsonHeaders });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return new Response(JSON.stringify({ error: "Registration is temporarily unavailable." }), { status: 503, headers: jsonHeaders });

  const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const clientKey = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const { data: allowed, error: limitError } = await supabase.rpc("allow_signup_attempt", { p_client_key: clientKey });
  if (limitError) {
    console.error("[register] Signup rate-limit check failed", { message: limitError.message });
    return new Response(JSON.stringify({ error: "Registration is temporarily unavailable." }), { status: 503, headers: jsonHeaders });
  }
  if (!allowed) return new Response(JSON.stringify({ error: "Too many registration attempts. Try again in 15 minutes." }), { status: 429, headers: jsonHeaders });

  const usernamePattern = username.replace(/[%_\\]/g, "\\$&");
  const { data: existingUsername, error: usernameError } = await supabase.from("profiles").select("id").ilike("username", usernamePattern).maybeSingle();
  if (usernameError) {
    console.error("[register] Username availability check failed", { message: usernameError.message });
    return new Response(JSON.stringify({ error: "Registration is temporarily unavailable." }), { status: 503, headers: jsonHeaders });
  }
  if (existingUsername) return new Response(JSON.stringify({ error: "That UPI Shield username is already taken. Choose another one." }), { status: 409, headers: jsonHeaders });

  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: jsonHeaders });
});
