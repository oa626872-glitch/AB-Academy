/* AB Academy — door hand-off.
   Accepts a one-time code from the OQOOL login door, exchanges it for the
   academy session, and restores that session. No tokens travel in the URL and
   nothing here changes academy data. If anything fails the normal login screen
   stays exactly as it was. */
(function () {
  var params = new URLSearchParams(window.location.search);
  var code = params.get("sso");
  if (!code) return;

  params.delete("sso");
  var query = params.toString();
  window.history.replaceState(
    null,
    "",
    window.location.pathname + (query ? "?" + query : "") + window.location.hash
  );

  var SUPABASE_URL = "https://kascqjttxklbffwapifm.supabase.co";
  var SUPABASE_KEY = "sb_publishable_M9cs09zq-bVDRJDwYMYE5A_iHFWaA1-";

  function exchange() {
    return fetch("https://oqool.onrender.com/api/ab-sso", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "exchange", code: code })
    }).then(function (response) {
      if (!response.ok) throw new Error("exchange failed");
      return response.json();
    });
  }

  function waitForLibrary() {
    return new Promise(function (resolve, reject) {
      var tries = 0;
      (function poll() {
        if (window.supabase && window.supabase.createClient) return resolve(window.supabase);
        if (++tries > 80) return reject(new Error("supabase library unavailable"));
        setTimeout(poll, 100);
      })();
    });
  }

  exchange()
    .then(function (session) {
      return waitForLibrary().then(function (library) {
        if (!window.__abDoorClient) {
          window.__abDoorClient = library.createClient(SUPABASE_URL, SUPABASE_KEY);
        }
        return window.__abDoorClient.auth.setSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token
        });
      });
    })
    .then(function (result) {
      if (result && result.error) throw result.error;
      window.location.reload();
    })
    .catch(function () {
      /* stay on the academy login screen */
    });
})();
