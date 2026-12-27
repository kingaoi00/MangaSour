var Scraper = (function () {
  var base = "https://mangafree.info";
  var homeSections = [
    { id: "latest", label: "Latest Manga Updates", options: { section: "latest" } },
    { id: "new_updates", label: "New Manga Updates", options: { section: "new_updates" } },
    { id: "hot_updates", label: "Hot Manga Updates", options: { section: "hot_updates" } },
    { id: "popular", label: "Popular Manga", options: { section: "popular" } }
  ];
  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "Request failed") }; }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "User-Agent": "Mozilla/5.0" }));
  }
  function text(el) { return el ? (el.textContent || "").trim().replace(/\s+/g, " ") : ""; }
  function abs(value, from) { try { return new URL(value, from || base).href; } catch (_) { return value || ""; } }
  function doc(url) {
    var raw = get(url);
    if (typeof raw !== "string") raw = raw && (raw.body || raw.responseText || raw.data) || "";
    if (!raw) throw new Error("Empty HTML response");
    return new DOMParser().parseFromString(raw, "text/html");
  }
  function cards(d, root, includeSlider) {
    var scope = root || d;
    var nodes = scope.querySelectorAll(includeSlider ? ".page-listing-item, .c-tabs-item, .slider__item" : ".page-listing-item, .c-tabs-item");
    var out = [];
    nodes.forEach(function (n) {
      var a = n.querySelector(".post-title a, h3 a, h4 a, a[href*='/manga/']");
      if (!a || !text(a)) return;
      var href = abs(a.getAttribute("href"), d.baseURI);
      if (out.some(function (x) { return x.url === href; })) return;
      var img = n.querySelector("img");
      out.push({ title: text(a), url: href, image: img ? abs(img.getAttribute("data-src") || img.getAttribute("src"), d.baseURI) : "" });
    });
    return out;
  }
  function getHomeSections() { return homeSections; }
  function scrapeHome(options) {
    try {
      options = options || {};
      var section = options.section || "latest";
      if (options.page !== undefined && Number(options.page) > 1) throw new Error("Pagination was not verified for this source");
      var url = section === "popular" ? base + "/manga/?m_orderby=trending" : base + "/";
      var d = doc(url), items;
      if (section === "latest") items = cards(d);
      else if (section === "popular") items = cards(d);
      else if (section === "new_updates" || section === "hot_updates") {
        var widgetId = section === "new_updates" ? "manga-popular-slider-12" : "manga-popular-slider-10";
        var widget = d.getElementById(widgetId);
        if (!widget) throw new Error("Verified listing widget not found: " + section);
        items = cards(d, widget, true);
      } else throw new Error("Unknown home section: " + section);
      return ok({ contentType: "manga", items: items });
    } catch (e) { return fail(e.message); }
  }
  function scrapeSearch(query) {
    try { var d = doc(base + "/?s=" + encodeURIComponent(query || "") + "&post_type=wp-manga"); return ok({ contentType: "manga", items: cards(d) }); } catch (e) { return fail(e.message); }
  }
  function scrapeDetails(url) {
    try {
      var d = doc(abs(url));
      var title = text(d.querySelector("h1"));
      var image = d.querySelector(".summary_image img, .summary_image a img");
      var summary = d.querySelector(".summary__content, .summary-content");
      var chapters = [];
      d.querySelectorAll("a[href*='/manga/']").forEach(function (a) { if (/\/chapter-|\/ep-[^/]+\/?$/i.test(a.pathname) && text(a)) chapters.push({ title: text(a), url: abs(a.href, d.baseURI) }); });
      var genres = [];
      d.querySelectorAll(".genres-content a, .mg_genres a").forEach(function (a) { genres.push(text(a)); });
      return ok({ contentType: "manga", title: title, url: abs(url), image: image ? abs(image.getAttribute("data-src") || image.getAttribute("src"), d.baseURI) : "", description: text(summary), genres: genres, chapters: chapters });
    } catch (e) { return fail(e.message); }
  }
  function scrapeChapters(url) {
    try {
      var d = doc(abs(url)); var out = [];
      d.querySelectorAll(".wp-manga-chapter a, .listing-chapters_wrap a, a[href*='/chapter-'], a[href*='/ep-']").forEach(function (a) {
        if (!text(a)) return;
        var href = abs(a.href, d.baseURI);
        if (out.every(function (x) { return x.url !== href; })) out.push({ title: text(a), url: href });
      });
      return ok({ contentType: "manga", chapters: out });
    } catch (e) { return fail(e.message); }
  }
  function scrapePages(url) {
    try {
      var d = doc(abs(url)); var pages = [];
      d.querySelectorAll("img.wp-manga-chapter-img").forEach(function (img) {
        var src = img.getAttribute("data-src") || img.getAttribute("src");
        if (src) pages.push({ url: abs(src.trim(), d.baseURI) });
      });
      return ok({ contentType: "manga", pages: pages });
    } catch (e) { return fail(e.message); }
  }
  return { scrapeHome: scrapeHome, getHomeSections: getHomeSections, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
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
