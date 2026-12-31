/* AB Academy — door hand-off.
 Takes a one-time code from the TEC login door, exchanges it for an academy
 session, and hands the tokens to the app itself in the URL fragment so the
 app writes its own session. No login screen, no storage written from here. */
(function () {
  var params = new URLSearchParams(window.location.search);
  var code = params.get("sso");
  if (!code) return;

  params.delete("sso");
  var query = params.toString();
  window.history.replaceState(null, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);

  var SSO_URL = window.AB_SSO || "";
  var DOOR_URL = window.AB_DOOR || "";

  fetch(SSO_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "exchange", code: code })
  })
    .then(function (r) { if (!r.ok) throw new Error("exchange failed"); return r.json(); })
    .then(function (s) {
      if (!s || !s.access_token) throw new Error("no session");
      window.location.replace("./#sso=" + encodeURIComponent(s.access_token) + "&r=" + encodeURIComponent(s.refresh_token || ""));
    })
    .catch(function (err) {
      /* Never a silent bounce to the door: tell the app, and let it show a real message. */
      try { console.warn("[AB] door hand-off failed:", err && (err.message || err)); } catch (_) {}
      if (typeof window.__abSsoFailed === "function") { window.__abSsoFailed(err); return; }
      if (DOOR_URL) { window.location.replace(DOOR_URL); }
    });
})();
