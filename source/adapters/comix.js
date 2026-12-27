var Scraper = (function () {
  var BASE = "https://comix.li";

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: error }; }
  function getText(node) { return node ? (node.textContent || "").trim() : ""; }
  function getDocument(url) {
    var response = window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "User-Agent": "Mozilla/5.0" }));
    if (!response) throw new Error("Empty HTTP response");
    var html = typeof response === "string" ? response : (response.body || response.data || "");
    if (!html) throw new Error("No HTML body in HTTP response");
    return new DOMParser().parseFromString(html, "text/html");
  }
  function initialData(doc) {
    var node = doc.getElementById("initial-data");
    if (!node) throw new Error("Public HTML has no #initial-data state");
    return JSON.parse(node.textContent || "{}");
  }
  function mapTitle(item) {
    return {
      id: item.hid || String(item.id || ""),
      title: item.title || "",
      url: item.url ? new URL(item.url, BASE).href : (item.hid ? BASE + "/title/" + item.hid : ""),
      cover: item.poster ? new URL(item.poster.medium || item.poster.large || item.poster, BASE).href : "",
      latestChapter: item.latestChapter || "",
      contentType: "manga"
    };
  }
  function scrapeHome() {
    try {
      var state = initialData(getDocument(BASE + "/"));
      var entries = [];
      Object.keys(state.queries || {}).forEach(function (key) {
        var value = state.queries[key];
        if (Array.isArray(value)) value.forEach(function (item) { if (item && item.hid && item.title) entries.push(mapTitle(item)); });
        else if (value && Array.isArray(value.items)) value.items.forEach(function (item) { if (item && item.hid && item.title) entries.push(mapTitle(item)); });
      });
      if (!entries.length) return fail("No public manga listing data found in homepage initial-data");
      return ok(entries);
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapeSearch(query) {
    try {
      var term = typeof query === "string" ? query : (query && (query.query || query.keyword || query.title)) || "";
      if (!term) return fail("Search requires a non-empty query");
      return fail("Search route/API was not verified from public page data; no search request is issued");
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapeDetails(url) {
    try {
      var doc = getDocument(new URL(url, BASE).href);
      var state = initialData(doc);
      var detail = null;
      Object.keys(state.queries || {}).some(function (key) {
        var value = state.queries[key];
        if (Array.isArray(value)) return false;
        if (value && value.hid && value.title && value.synopsis !== undefined) { detail = value; return true; }
        return false;
      });
      if (!detail) return fail("No public manga detail object found in #initial-data");
      return ok({ id: detail.hid || String(detail.id), title: detail.title, url: detail.url ? new URL(detail.url, BASE).href : new URL(url, BASE).href, cover: detail.poster ? new URL(detail.poster.large || detail.poster.medium || detail.poster, BASE).href : "", description: detail.synopsis || "", genres: (detail.genres || []).map(function (g) { return g.name || g; }), status: detail.status || "", contentType: "manga" });
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapeChapters(url) {
    try {
      var doc = getDocument(new URL(url, BASE).href);
      var anchors = doc.querySelectorAll('a[href*="/title/"]');
      var chapters = [];
      Array.prototype.forEach.call(anchors, function (a) {
        var href = a.getAttribute("href") || "";
        if (!/\/title\/[^/]+\/\d+-chapter-[^/?#]+/.test(href)) return;
        chapters.push({ title: getText(a), url: new URL(href, BASE).href, contentType: "manga" });
      });
      if (!chapters.length) return fail("Chapter links were visible in public page text, but no matching links were present in returned HTML");
      return ok(chapters);
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapePages(url) {
    try {
      var doc = getDocument(new URL(url, BASE).href);
      var imgs = doc.querySelectorAll("img");
      var pages = [];
      Array.prototype.forEach.call(imgs, function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-original");
        if (src) pages.push({ url: new URL(src, BASE).href, contentType: "manga" });
      });
      if (!pages.length) return fail("Chapter public HTML exposes page positions, but no image elements or page image URLs were returned");
      return ok(pages);
    } catch (e) { return fail(String(e.message || e)); }
  }
  return { scrapeHome: scrapeHome, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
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

/* HIKARI_ADVANCED_ENGINE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper || Scraper.__hikariAdvancedV1) return;

  var RATING_ONLY_RE = /^(?:10(?:\.0)?|[0-9](?:\.\d{1,2})?)$/;
  var GLUED_RATING_RE = /^(10(?:\.0)?|[0-9]\.\d{1,2})(?=\s*[A-Za-z\u0600-\u06FF])/;
  var JUNK_IMG_PATH_RE = /(?:^|\/)(?:avatar|avatars|logo|favicon|discord|spinner|loading|placeholder|pixel|blank|badge)(?:[/_.-]|$)/i;
  var JUNK_LINK_RE = /^(?:#|javascript:|mailto:|tel:)/i;
  var FULL_RES_KEYS = ["original_url", "full_url", "high_res_url", "raw_url", "hd_url", "original", "full"];
  var PRIMARY_IMG_KEYS = ["url", "img_url", "src", "image", "page"];

  function cleanText(v) {
    return String(v == null ? "" : v)
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitTitleAndRating(raw) {
    var s = cleanText(raw);
    if (!s) return { title: "", rating: "" };
    if (RATING_ONLY_RE.test(s)) return { title: "", rating: s };
    var m = s.match(GLUED_RATING_RE);
    if (m) return { title: s.slice(m[0].length).trim(), rating: m[1] };
    return { title: s, rating: "" };
  }

  function isValidHttpUrl(u) {
    return typeof u === "string" && /^https?:\/\//i.test(u.trim());
  }

  function isUsefulPageImage(u) {
    if (!isValidHttpUrl(u)) return false;
    var pathOnly = u.split("?")[0].split("#")[0];
    return !JUNK_IMG_PATH_RE.test(pathOnly);
  }

  function isBetterTitle(nextTitle, curTitle) {
    if (!nextTitle) return false;
    if (!curTitle) return true;
    var nextIsNum = RATING_ONLY_RE.test(nextTitle);
    var curIsNum = RATING_ONLY_RE.test(curTitle);
    if (curIsNum && !nextIsNum) return true;
    if (!curIsNum && nextIsNum) return false;
    return nextTitle.length > curTitle.length;
  }

  function normalizeItems(items) {
    if (!Array.isArray(items)) return items;
    var byUrl = Object.create(null);
    var order = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || typeof item !== "object") continue;
      var url = typeof item.url === "string" ? item.url.trim() : "";
      if (!url || JUNK_LINK_RE.test(url)) continue;
      var copy = {};
      for (var k in item) {
        if (Object.prototype.hasOwnProperty.call(item, k)) copy[k] = item[k];
      }
      var parsed = splitTitleAndRating(copy.title || copy.name || "");
      copy.title = parsed.title;
      if (!copy.rating && parsed.rating) copy.rating = parsed.rating;
      if (!copy.cover && typeof copy.image === "string") copy.cover = copy.image;
      if (!copy.latestChapter && (copy.chapter || copy.lastChapter)) {
        copy.latestChapter = cleanText(copy.chapter || copy.lastChapter);
      }
      if (typeof copy.cover === "string" && copy.cover.indexOf("data:image") === 0) copy.cover = "";

      var existing = byUrl[url];
      if (!existing) {
        byUrl[url] = copy;
        order.push(copy);
      } else {
        if (!existing.cover && copy.cover) existing.cover = copy.cover;
        if (!existing.rating && copy.rating) existing.rating = copy.rating;
        if (!existing.latestChapter && copy.latestChapter) existing.latestChapter = copy.latestChapter;
        if (isBetterTitle(copy.title, existing.title)) existing.title = copy.title;
      }
    }
    return order.filter(function (x) { return Boolean(x.url && (x.title || x.rating)); });
  }

  function normalizeChapters(chapters) {
    if (!Array.isArray(chapters)) return chapters;
    var byUrl = Object.create(null);
    var order = [];
    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      if (!ch || typeof ch !== "object") continue;
      var url = typeof ch.url === "string" ? ch.url.trim() : "";
      if (!url || JUNK_LINK_RE.test(url)) continue;
      var copy = {};
      for (var k in ch) {
        if (Object.prototype.hasOwnProperty.call(ch, k)) copy[k] = ch[k];
      }
      copy.title = cleanText(copy.title || copy.name || "");
      var existing = byUrl[url];
      if (!existing) {
        byUrl[url] = copy;
        order.push(copy);
      } else if ((!existing.title && copy.title) || (copy.title && copy.title.length > existing.title.length)) {
        existing.title = copy.title;
      }
    }
    return order;
  }

  function pickBestPageUrl(entry) {
    if (typeof entry === "string") return entry.trim();
    if (!entry || typeof entry !== "object") return "";
    var i, val;
    for (i = 0; i < FULL_RES_KEYS.length; i++) {
      val = entry[FULL_RES_KEYS[i]];
      if (isValidHttpUrl(val)) return val.trim();
    }
    for (i = 0; i < PRIMARY_IMG_KEYS.length; i++) {
      val = entry[PRIMARY_IMG_KEYS[i]];
      if (isValidHttpUrl(val)) return val.trim();
    }
    return "";
  }

  function normalizePages(pages) {
    if (!Array.isArray(pages)) return pages;
    var seen = Object.create(null);
    var out = [];
    for (var i = 0; i < pages.length; i++) {
      var raw = pages[i];
      var bestUrl = pickBestPageUrl(raw);
      if (!bestUrl || !isUsefulPageImage(bestUrl) || seen[bestUrl]) continue;
      seen[bestUrl] = true;
      if (raw && typeof raw === "object") {
        var copy = {};
        for (var k in raw) {
          if (Object.prototype.hasOwnProperty.call(raw, k)) copy[k] = raw[k];
        }
        copy.url = bestUrl;
        out.push(copy);
      } else {
        out.push({ url: bestUrl });
      }
    }
    return out;
  }

  function enhanceResult(methodName, res) {
    if (!res || typeof res !== "object" || !res.success || !res.data || typeof res.data !== "object") return res;
    var d = res.data;
    if (methodName === "scrapeHome" || methodName === "scrapeSearch") {
      if (Array.isArray(d.items)) d.items = normalizeItems(d.items);
      if (Array.isArray(d.results)) d.results = normalizeItems(d.results);
      if (Array.isArray(d.latestChapters)) d.latestChapters = normalizeChapters(d.latestChapters);
    } else if (methodName === "scrapeDetails") {
      if (typeof d.title === "string") {
        var parsed = splitTitleAndRating(d.title);
        if (parsed.title) d.title = parsed.title;
        if (!d.rating && parsed.rating) d.rating = parsed.rating;
      }
      if (typeof d.description === "string") d.description = cleanText(d.description);
      if (Array.isArray(d.chapters)) d.chapters = normalizeChapters(d.chapters);
    } else if (methodName === "scrapeChapters") {
      if (Array.isArray(d.chapters)) d.chapters = normalizeChapters(d.chapters);
    } else if (methodName === "scrapePages") {
      if (Array.isArray(d.pages)) d.pages = normalizePages(d.pages);
      if (Array.isArray(d.images)) d.images = normalizePages(d.images);
    }
    return res;
  }

  function wrapMethod(name) {
    var orig = Scraper[name];
    if (typeof orig !== "function") return;
    Scraper[name] = function () {
      var out;
      try {
        out = orig.apply(this, arguments);
      } catch (err) {
        return { success: false, error: String((err && err.message) || err) };
      }
      if (out && typeof out.then === "function") {
        return out.then(
          function (res) { return enhanceResult(name, res); },
          function (err) { return { success: false, error: String((err && err.message) || err) }; }
        );
      }
      return enhanceResult(name, out);
    };
  }

  ["scrapeHome", "scrapeSearch", "scrapeDetails", "scrapeChapters", "scrapePages"].forEach(wrapMethod);
  Scraper.__hikariAdvancedV1 = true;
})();
