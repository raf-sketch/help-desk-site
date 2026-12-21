/* Public browser ingest config. Same pattern as the staff Supabase URL and publishable key. */
(function (root) {
  var cfg = {
    dsn: "https://e0bf17780d57510f0139da5bdf8e686e@o4512269809025024.ingest.us.sentry.io/4512631700258816"
  };
  if (typeof module === "object" && module.exports) module.exports = cfg;
  if (root) root.HD_SENTRY_CONFIG = cfg;
})(typeof globalThis !== "undefined" ? globalThis : this);
