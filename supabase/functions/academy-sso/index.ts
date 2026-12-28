import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const normalizePhone = (value: unknown) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("0020") && digits.length === 14) return "0" + digits.slice(4);
  if (digits.startsWith("20") && digits.length === 12) return "0" + digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) return digits;
  if (digits.length === 10 && digits.startsWith("1")) return "0" + digits;
  return "";
};
const emailFor = (phone: string) => `${phone}@abacademy.invalid`;
const decodeB64Url = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return json({ error: "server_configuration_missing" }, 500);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const client = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });

  let body: { assertion?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const assertion = String(body.assertion ?? "");
  const parts = assertion.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return json({ error: "invalid_assertion" }, 401);

  let claims: { sub?: string; phone?: string; iat?: number; jti?: string };
  try {
    claims = JSON.parse(new TextDecoder().decode(decodeB64Url(parts[0])));
  } catch {
    return json({ error: "invalid_assertion" }, 401);
  }

  const { data: keyRow, error: keyError } = await admin
    .from("ab_sso_keys").select("secret").eq("id", "tech-academy").maybeSingle();
  if (keyError || !keyRow?.secret) return json({ error: "sso_not_configured" }, 503);

  let supplied: Uint8Array;
  try {
    supplied = decodeB64Url(parts[1]);
  } catch {
    return json({ error: "invalid_assertion" }, 401);
  }
  const cryptoKey = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(keyRow.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(parts[0])));
  let diff = expected.length ^ supplied.length;
  for (let i = 0; i < Math.max(expected.length, supplied.length); i++) {
    diff |= (expected[i] ?? 0) ^ (supplied[i] ?? 0);
  }
  if (diff !== 0) return json({ error: "invalid_assertion" }, 401);

  const phone = normalizePhone(claims.phone);
  const now = Date.now();
  if (
    !phone || !/^01[0125]\d{8}$/.test(phone) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(claims.sub ?? "")) ||
    !Number.isFinite(claims.iat) || Math.abs(now - Number(claims.iat)) > 60_000 ||
    !/^[a-f0-9]{32}$/i.test(String(claims.jti ?? ""))
  ) return json({ error: "assertion_expired_or_invalid" }, 401);

  // First login links the already-existing academy account by its unique phone.
  // Later logins use the immutable Tech user ID mapping; no password is copied.
  const { data: link, error: linkError } = await admin
    .from("academy_identity_links")
    .select("supabase_user_id,phone")
    .eq("tech_user_id", claims.sub)
    .maybeSingle();
  if (linkError) return json({ error: "identity_lookup_failed" }, 500);

  let supabaseUserId = link?.supabase_user_id as string | undefined;
  if (link && link.phone !== phone) return json({ error: "identity_phone_changed" }, 409);

  if (!supabaseUserId) {
    const { data: profile, error: profileError } = await admin
      .from("academy_profiles")
      .select("user_id,phone,role,active")
      .eq("phone", phone)
      .maybeSingle();
    if (profileError) return json({ error: "academy_profile_lookup_failed" }, 500);
    if (!profile?.active || !profile.user_id) return json({ error: "academy_account_not_linked" }, 404);

    const { error: insertError } = await admin.from("academy_identity_links").insert({
      tech_user_id: claims.sub,
      supabase_user_id: profile.user_id,
      phone,
    });
    if (insertError) return json({ error: "identity_link_conflict" }, 409);
    supabaseUserId = profile.user_id;
  }

  const { data: profile, error: profileError } = await admin
    .from("academy_profiles")
    .select("user_id,phone,role,active")
    .eq("user_id", supabaseUserId)
    .maybeSingle();
  if (profileError || !profile?.active || profile.phone !== phone) {
    return json({ error: "academy_account_inactive_or_mismatched" }, 403);
  }

  const email = emailFor(phone);
  const { data: authRecord, error: authUserError } = await admin.auth.admin.getUserById(supabaseUserId);
  if (authUserError || !authRecord.user || authRecord.user.email !== email) {
    return json({ error: "academy_auth_account_mismatch" }, 403);
  }
  if (authRecord.user.banned_until && new Date(authRecord.user.banned_until).getTime() > now) {
    return json({ error: "academy_account_suspended" }, 403);
  }

  // Admin generates a one-use magic-link token without sending an email; the
  // anonymous client immediately redeems it to obtain the normal Supabase session.
  const { data: generated, error: generateError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const tokenHash = generated?.properties?.hashed_token;
  if (generateError || !tokenHash) return json({ error: "session_issue_failed" }, 503);

  const { data: sessionResult, error: sessionError } = await client.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  if (sessionError || !sessionResult.session) return json({ error: "session_exchange_failed" }, 503);

  return json({
    access_token: sessionResult.session.access_token,
    refresh_token: sessionResult.session.refresh_token,
    expires_in: sessionResult.session.expires_in,
    expires_at: sessionResult.session.expires_at,
  });
});
