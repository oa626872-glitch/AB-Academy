import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const ALLOWED_ORIGINS = new Set(["https://oa626872-glitch.github.io"]);
const json = (req: Request, body: unknown, status = 200) => {
  const origin = req.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "content-type,x-blasy-cron-key",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("origin");
    const headers: Record<string, string> = {
      "Access-Control-Allow-Headers": "content-type,x-blasy-cron-key",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
      "Vary": "Origin",
    };
    if (origin && ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
    return new Response("ok", { headers });
  }
  if (req.method !== "POST") return json(req, { error: "method_not_allowed" }, 405);

  const expected = Deno.env.get("BLASY_CRON_KEY");
  if (!expected) return json(req, { error: "server_configuration_missing" }, 500);
  const supplied = req.headers.get("x-blasy-cron-key") || "";
  if (supplied.length !== expected.length || supplied !== expected) {
    return json(req, { error: "unauthorized" }, 401);
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json(req, { error: "server_configuration_missing" }, 500);
    const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());

    const { data: students, error: studentError } = await admin
      .from("academy_profiles").select("user_id,academy_id").eq("role", "student").eq("active", true);
    if (studentError) throw studentError;

    const { data: cfg, error: configError } = await admin
      .from("ab_push_config").select("vapid_public_key,vapid_private_key,vapid_subject").limit(1).maybeSingle();
    if (configError || !cfg?.vapid_public_key || !cfg?.vapid_private_key || !cfg?.vapid_subject) {
      return json(req, { error: "push_server_not_configured" }, 500);
    }

    const decode = (value: string) => {
      const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
      return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0));
    };
    const encode = (value: Uint8Array) => {
      let binary = "";
      for (const byte of value) binary += String.fromCharCode(byte);
      return btoa(binary).replace(/[+]/g, "-").replace(/[/]/g, "_").replace(/=+$/g, "");
    };

    const publicBytes = decode(cfg.vapid_public_key);
    const privateBytes = decode(cfg.vapid_private_key);
    if (publicBytes.length !== 65 || publicBytes[0] !== 4 || privateBytes.length !== 32) {
      throw new Error("invalid_vapid_key_length");
    }
    const x = encode(publicBytes.slice(1, 33));
    const y = encode(publicBytes.slice(33, 65));
    const d = encode(privateBytes);
    const subtle = globalThis.crypto.subtle;
    const vapidKeys = await webpush.importVapidKeys({
      publicKey: { kty: "EC", crv: "P-256", x, y, ext: true, key_ops: ["verify"] },
      privateKey: { kty: "EC", crv: "P-256", x, y, d, ext: true, key_ops: ["sign"] },
    }, { crypto: subtle, extractable: true });
    const app = await webpush.ApplicationServer.new({
      crypto: subtle, contactInformation: cfg.vapid_subject, vapidKeys,
    });

    let sent = 0, failed = 0, devices = 0;
    const groups = [...new Set((students || []).map((student: any) => student.academy_id))];
    for (const academy of groups) {
      const ids = (students || []).filter((student: any) => student.academy_id === academy)
        .map((student: any) => student.user_id);
      if (!ids.length) continue;

      const { data: subscriptions, error } = await admin.from("push_subscriptions")
        .select("id,endpoint,p256dh,auth").eq("academy_id", academy).in("user_id", ids);
      if (error) throw error;
      devices += (subscriptions || []).length;

      const expired: string[] = [];
      await Promise.all((subscriptions || []).map(async (subscription: any) => {
        try {
          const sub = app.subscribe({
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          });
          await sub.pushTextMessage(JSON.stringify({
            title: "مغامرة BLASY QUEST الجديدة وصلت! 🧠",
            body: "تحدي الكيمياء والذكاء اتجدد النهارده. افتح AB Academy وابدأ مغامرتك!",
            url: "https://oa626872-glitch.github.io/AB-Academy/",
            tag: "blasy-quest-" + date,
          }), { ttl: 86400, urgency: webpush.Urgency.High });
          sent++;
        } catch (error: any) {
          failed++;
          const status = error?.response?.status || error?.statusCode || error?.status;
          if (status === 404 || status === 410) expired.push(subscription.id);
          else console.error("quest push failed", String(error?.message || error).slice(0, 120));
        }
      }));
      if (expired.length) await admin.from("push_subscriptions").delete().in("id", expired);
    }
    return json(req, { date, activeStudents: students?.length || 0, devices, sent, failed });
  } catch (error: any) {
    console.error("BLASY QUEST notifier error", String(error?.message || error));
    return json(req, {
      error: "internal_error",
      detail: String(error?.message || error).slice(0, 140),
    }, 500);
  }
});
