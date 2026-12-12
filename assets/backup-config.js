/* backup-backend-connect-v1: shared backend/database; no DB or secrets in repo. */
window.ANHDEV_BACKEND_URL="https://api-shoplq.duckdns.org";
window.API_BASE_URL=window.ANHDEV_BACKEND_URL;
(function(){"use strict";
 var page=(location.pathname.split("/").pop()||"index.html");
 if(page!=="index.html"&&page!=="")return; // login/admin/seller stay reachable
 var ctl=new AbortController();setTimeout(function(){ctl.abort()},6000);
 fetch(window.ANHDEV_BACKEND_URL+"/api/maintenance",{cache:"no-store",credentials:"omit",signal:ctl.signal})
  .then(function(r){if(!r.ok)throw 0;return r.json()})
  .then(function(d){if(!d||d.maintenance!==false)location.replace("maintenance.html")})
  .catch(function(){location.replace("maintenance.html")});
})();
