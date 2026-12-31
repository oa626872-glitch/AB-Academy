/* AB Academy deployment config — the only place a platform host lives.
   No host is written anywhere else in the app; index.html, enter.html and ab-sso.js
   read window.AB_DOOR / window.AB_SSO from here.

   A host can generate this file from its environment at deploy time instead of
   editing it by hand:
     AB_PLATFORM=https://example.com ./write-config.sh
   If it is not generated, the committed value below is used. */
window.AB_PLATFORM = window.AB_PLATFORM || "https://tik-academy.netlify.app";
window.AB_DOOR = window.AB_PLATFORM + "/login";
window.AB_SSO = window.AB_PLATFORM + "/api/ab-sso";
