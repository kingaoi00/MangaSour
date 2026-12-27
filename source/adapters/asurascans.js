var Scraper = (function () {
  var BASE = "https://asurascans.com";
  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error) }; }
  function get(url) {
    try {
      var response = window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "User-Agent": "Mozilla/5.0" }));
      if (typeof response === "string") return response;
      if (response && typeof response.body === "string") return response.body;
      if (response && typeof response.data === "string") return response.data;
      throw new Error("Unexpected nativeHttpGet response");
    } catch (e) { throw e; }
  }
  function doc(url) { return new DOMParser().parseFromString(get(url), "text/html"); }
  function abs(value, base) { try { return new URL(value, base || BASE).href; } catch (_) { return ""; } }
  function titleFrom(a) { return (a.innerText || a.textContent || "").replace(/\s+/g, " ").trim(); }
  function unique(items) {
    var seen = {};
    return items.filter(function (x) { if (!x.url || seen[x.url]) return false; seen[x.url] = true; return true; });
  }
  var RATING_ONLY_RE = /^(?:10(?:\.0)?|[0-9](?:\.\d{1,2})?)$/;
  var GLUED_RATING_RE = /^(10(?:\.0)?|[0-9]\.\d{1,2})(?=\s*[A-Za-z\u0600-\u06FF])/;
  function parseTitleAndRating(raw) {
    var s = (raw || "").replace(/\s+/g, " ").trim();
    if (!s) return { title: "", rating: "" };
    if (RATING_ONLY_RE.test(s)) return { title: "", rating: s };
    var m = s.match(GLUED_RATING_RE);
    if (m) return { title: s.slice(m[0].length).trim(), rating: m[1] };
    return { title: s, rating: "" };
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
  function comicLinks(d, base) {
    var byUrl = Object.create(null);
    var order = [];
    Array.prototype.forEach.call(d.querySelectorAll('a[href*="/comics/"]'), function (a) {
      var href = abs(a.getAttribute("href"), base);
      if (!href || /\/chapter(?:\/|\-)/.test(href)) return;
      var img = a.querySelector("img");
      var cover = img ? abs(img.getAttribute("data-src") || img.getAttribute("data-lazy-src") || img.getAttribute("src"), base) : "";
      var h = a.querySelector("h1, h2, h3, h4, .font-bold, .title");
      var rawText = titleFrom(h || a);
      var parsed = parseTitleAndRating(rawText);
      if (!parsed.title) {
        var altParsed = parseTitleAndRating((img && img.getAttribute("alt")) || a.getAttribute("title") || a.getAttribute("aria-label") || "");
        if (altParsed.title) parsed.title = altParsed.title;
        if (!parsed.rating && altParsed.rating) parsed.rating = altParsed.rating;
      }
      var existing = byUrl[href];
      if (!existing) {
        existing = { title: parsed.title, url: href, cover: cover };
        if (parsed.rating) existing.rating = parsed.rating;
        byUrl[href] = existing;
        order.push(existing);
      } else {
        if (!existing.cover && cover) existing.cover = cover;
        if (!existing.rating && parsed.rating) existing.rating = parsed.rating;
        if (isBetterTitle(parsed.title, existing.title)) existing.title = parsed.title;
      }
    });
    return order.filter(function (x) { return Boolean(x.url && x.title); });
  }
  var HOME_SECTIONS = [
    { id: "browse", label: "قوائم الكوميكس", options: [
      { section: "latest" },
      { section: "completed" },
      { section: "genre_comedy" }
    ] }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    try {
      options = options || {};
      var section = options.section || "latest";
      var page = parseInt(options.page, 10);
      if (!(page > 0)) page = 1;
      var path = "/browse/comics", params = [];
      if (section === "completed") params.push("status=completed");
      else if (section === "genre_comedy") params.push("genres=comedy");
      else if (section !== "latest") return fail("Unsupported home section: " + section);
      if (page > 1) params.push("page=" + page);
      var url = BASE + path + (params.length ? "?" + params.join("&") : "");
      var d = doc(url);
      return ok({ contentType: "comic", items: comicLinks(d, url) });
    } catch (e) { return fail(e.message); }
  }
  function scrapeSearch(query) {
    return fail("Search/filtering is presented as JavaScript-enabled on the observed browse page; no public search URL or request contract was verified.");
  }
  function scrapeDetails(url) {
    try {
      if (!url) return fail("A series URL is required");
      var d = doc(abs(url));
      var chapters = [];
      Array.prototype.forEach.call(d.querySelectorAll('a[href*="/chapter/"], a[href*="/chapter-"], a[href*="/chap"]'), function (a) {
        var href = abs(a.getAttribute("href"), url), text = titleFrom(a);
        if (href && text) chapters.push({ title: text, url: href });
      });
      var headings = Array.prototype.map.call(d.querySelectorAll("h1"), function (h) { return parseTitleAndRating(h.textContent || "").title; }).filter(Boolean);
      var ogImg = d.querySelector('meta[property="og:image"]');
      var coverEl = d.querySelector('img[alt*="poster" i], img[alt*="cover" i], main img');
      var cover = ogImg && ogImg.getAttribute("content")
        ? abs(ogImg.getAttribute("content"), url)
        : (coverEl ? abs(coverEl.getAttribute("data-src") || coverEl.getAttribute("src"), url) : "");
      var fallbackTitle = parseTitleAndRating((d.title || "").replace(/\s*[|–-].*$/, "").trim()).title;
      return ok({ contentType: "comic", title: headings[0] || fallbackTitle, url: abs(url), cover: cover, chapters: unique(chapters) });
    } catch (e) { return fail(e.message); }
  }
  function scrapeChapters(url) {
    var result = scrapeDetails(url);
    if (!result.success) return result;
    return ok({ contentType: "comic", seriesUrl: abs(url), chapters: result.data.chapters });
  }
  function scrapePages(url) {
    try {
      if (!url) return fail("A chapter URL is required");
      var d = doc(abs(url)), pages = [];
      Array.prototype.forEach.call(d.querySelectorAll("img"), function (img) {
        var src = img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-lazy-src");
        var full = abs(src, url);
        if (full && /^https?:/.test(full)) pages.push({ url: full });
      });
      pages = unique(pages);
      if (!pages.length) return fail("No chapter page image URLs found in returned HTML; public reader markup may be client-rendered or images may be access-restricted.");
      return ok({ contentType: "comic", pages: pages });
    } catch (e) { return fail(e.message); }
  }
  return { getHomeSections: getHomeSections, scrapeHome: scrapeHome, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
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
