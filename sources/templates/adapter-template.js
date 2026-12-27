/*
 * Hikari private-source adapter template.
 * Copy this file per site and replace TODOs only after observing the public site.
 * Keep the source readable; do not embed encoded or encrypted payloads.
 */
var Scraper = (function () {
  "use strict";

  var BASE = "https://example.com";

  function headers(cookies, userAgent, referer) {
    var value = {
      Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
      "User-Agent": userAgent || "Mozilla/5.0",
      Referer: referer || BASE + "/"
    };
    if (cookies) value.Cookie = cookies;
    return value;
  }

  function getText(url, cookies, userAgent, referer) {
    if (!window.HikariBridge || !window.HikariBridge.nativeHttpGet) {
      throw new Error("Hikari nativeHttpGet bridge is unavailable");
    }
    var result = window.HikariBridge.nativeHttpGet(
      url,
      JSON.stringify(headers(cookies, userAgent, referer))
    );
    if (!result) throw new Error("Empty response: " + url);
    return String(result);
  }

  function documentAt(url, cookies, userAgent, referer) {
    return new DOMParser().parseFromString(
      getText(url, cookies, userAgent, referer),
      "text/html"
    );
  }

  function result(work) {
    try {
      return { success: true, data: work() };
    } catch (error) {
      return { success: false, error: String(error && error.message || error) };
    }
  }

  function scrapeHome(options, cookies, userAgent) {
    return result(function () {
      // Hikari calls this with {query, page}; the compatibility bridge below
      // converts JSON-string query options into this site's option object.
      options = options || {};
      var page = options.page || 1;
      // TODO: request the observed listing URL and map visible work cards.
      var doc = documentAt(BASE + "/?page=" + page, cookies, userAgent);
      return [];
    });
  }

  function scrapeSearch(query, cookies, userAgent, page) {
    return result(function () {
      // TODO: build the observed search URL while preserving query and pagination.
      return [];
    });
  }

  function scrapeDetails(slugOrUrl, cookies, userAgent) {
    return result(function () {
      // TODO: map title, cover, summary, genres, status, and contentType.
      return {};
    });
  }

  function scrapeChapters(slugOrUrl, cookies, userAgent) {
    return result(function () {
      // TODO: return observed chapter links in the site's ordering.
      return [];
    });
  }

  function scrapePages(chapterUrl, cookies, userAgent) {
    return result(function () {
      // TODO: image source -> [{page_num, img_url}]; novel text -> [{page_num, text}].
      return [];
    });
  }

  return {
    scrapeHome: scrapeHome,
    scrapeSearch: scrapeSearch,
    scrapeDetails: scrapeDetails,
    scrapeChapters: scrapeChapters,
    scrapePages: scrapePages
  };
})();

/* HIKARI_QUERY_BRIDGE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper ||
      typeof Scraper.scrapeHome !== "function" ||
      Scraper.__hikariQueryBridgeWrapped) return;

  var originalScrapeHome = Scraper.scrapeHome;
  Scraper.scrapeHome = function (options, cookies, userAgent) {
    if (options && typeof options === "object" &&
        typeof options.query === "string") {
      var incoming = options;
      var queryOptions = {};
      var parsed = null;
      try { parsed = JSON.parse(incoming.query); } catch (ignored) {}

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        queryOptions = parsed;
      } else {
        queryOptions.section = incoming.query;
      }

      for (var key in incoming) {
        if (Object.prototype.hasOwnProperty.call(incoming, key) && key !== "query") {
          queryOptions[key] = incoming[key];
        }
      }
      options = queryOptions;
    }
    return originalScrapeHome.call(this, options, cookies, userAgent);
  };
  Scraper.__hikariQueryBridgeWrapped = true;
})();
