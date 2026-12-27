var Scraper = (function () {
  var BASE = "https://mangatime.org";
  var SEARCH = BASE + "/api/trpc/search.searchSeries";
  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "Unknown error") }; }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "Accept": "application/json, text/html" }));
  }
  function bodyOf(response) {
    if (typeof response === "string") return response;
    if (response && typeof response.body === "string") return response.body;
    if (response && typeof response.data === "string") return response.data;
    throw new Error("Unexpected nativeHttpGet response");
  }
  function apiSearch(query, limit) {
    var input = encodeURIComponent(JSON.stringify({ json: { query: query || "", sortBy: "popularity", limit: limit || 30 } }));
    var raw = bodyOf(get(SEARCH + "?input=" + input));
    var parsed = JSON.parse(raw);
    var results = parsed && parsed.result && parsed.result.data && parsed.result.data.json && parsed.result.data.json.results;
    if (!Array.isArray(results)) throw new Error("Search API returned an unrecognized response");
    return results.map(function (item) {
      return { id: item.id, title: item.title, nameAr: item.nameAr, nameEn: item.nameEn, slug: item.slug,
        url: BASE + "/" + (item.type === "novel" ? "novel" : (item.type === "manhwa" ? "manhwa" : "manga")) + "/" + item.slug,
        cover: item.coverUrl ? (item.coverUrl.indexOf("http") === 0 ? item.coverUrl : BASE + item.coverUrl) : "",
        contentType: item.type === "novel" ? "novel" : "image", status: item.status, rating: item.rating,
        chapterCount: item.chapterCount, description: item.description, genres: item.genres };
    });
  }
  function parsePage(url) {
    var html = bodyOf(get(url));
    var doc = new DOMParser().parseFromString(html, "text/html");
    return { html: html, doc: doc };
  }
  function absolute(url, base) {
    if (!url) return "";
    try { return new URL(url, base || BASE).href; } catch (e) { return url; }
  }
  var HOME_SECTIONS = [
    { id: "manga", label: "مانجا", options: { section: "manga" } },
    { id: "manhwa", label: "مانهوا", options: { section: "manhwa" } },
    { id: "manhua", label: "مانها", options: { section: "manhua" } },
    { id: "webtoon", label: "ويب تون", options: { section: "webtoon" } },
    { id: "comic", label: "كوميكس", options: { section: "comic" } },
    { id: "novels", label: "روايات", options: { section: "novels" } }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeCatalog(section, page) {
    if (page !== undefined && page !== null && Number(page) !== 1) return fail("Only catalog page 1 has a verified public URL; pagination URL parameters are unverified");
    var config = null;
    for (var i = 0; i < HOME_SECTIONS.length; i++) if (HOME_SECTIONS[i].id === section) config = HOME_SECTIONS[i];
    if (!config) return fail("Unknown home section");
    var contentType = config.id === "novels" ? "novel" : "image";
    var items = [];
    try {
      var path = config.id === "novels" ? "/novels" : "/" + config.id;
      var pageData = parsePage(BASE + path), d = pageData.doc, anchors = d.querySelectorAll("a[href]");
      for (var j = 0; j < anchors.length; j++) {
        var a = anchors[j], href = a.getAttribute("href") || "", parsed;
        try { parsed = new URL(href, BASE); } catch (e) { continue; }
        var prefix = config.id === "novels" ? "/novel/" : "/" + config.id + "/";
        if (parsed.origin !== BASE || parsed.pathname.indexOf(prefix) !== 0 || parsed.pathname.slice(prefix.length).indexOf("/") !== -1) continue;
        var title = (a.textContent || "").trim();
        var img = a.querySelector("img") || (a.parentElement && a.parentElement.querySelector("img"));
        if (!title && img) title = img.getAttribute("alt") || "";
        if (!title) continue;
        items.push({ title: title, url: parsed.href, cover: img ? absolute(img.getAttribute("src") || img.getAttribute("data-src"), BASE) : "", contentType: contentType });
      }
    } catch (ignoredHtmlErr) {}
    if (!items.length) {
      var apiItems = apiSearch("", 30);
      var targetType = config.id === "novels" ? "novel" : "image";
      var filtered = apiItems.filter(function (x) { return x.contentType === targetType; });
      items = filtered.length ? filtered : apiItems;
    }
    return ok({ contentType: contentType, items: items });
  }
  function scrapeHome(options) {
    try {
      if (options && options.section) return scrapeCatalog(options.section, options.page);
      return ok({ contentType: "mixed", items: apiSearch("", 30) });
    } catch (e) { return fail(e.message); }
  }
  function scrapeSearch(query) {
    try { return ok({ contentType: "mixed", items: apiSearch(query, 30) }); }
    catch (e) { return fail(e.message); }
  }
  function scrapeDetails(url) {
    try {
      var page = parsePage(url), d = page.doc, title = d.querySelector("h1"), meta = d.querySelector('meta[property="og:image"]');
      var chapters = [], anchors = d.querySelectorAll("a[href]");
      for (var i = 0; i < anchors.length; i++) {
        var href = anchors[i].getAttribute("href") || "";
        if (/\/chapter(?:\/|-)/.test(href)) chapters.push({ title: (anchors[i].textContent || "").trim(), url: absolute(href, url) });
      }
      var path = new URL(url).pathname;
      var novel = path.indexOf("/novel/") === 0;
      return ok({ contentType: novel ? "novel" : "image", url: url, title: title ? title.textContent.trim() : d.title,
        cover: meta ? absolute(meta.getAttribute("content")) : "", description: (d.querySelector('meta[name="description"]') || {}).content || "",
        chapters: chapters, htmlTitle: d.title });
    } catch (e) { return fail(e.message); }
  }
  function scrapeChapters(url) {
    var result = scrapeDetails(url);
    if (!result.success) return result;
    return ok({ contentType: result.data.contentType, chapters: result.data.chapters });
  }
  function scrapePages(url) {
    try {
      var page = parsePage(url), d = page.doc, novel = new URL(url).pathname.indexOf("/novel/") === 0;
      if (novel) {
        var container = d.querySelector("article") || d.querySelector("main") || d.body;
        return ok({ contentType: "novel", text: (container.textContent || "").trim(), url: url });
      }
      var images = [], nodes = d.querySelectorAll("img[src], img[data-src]");
      for (var i = 0; i < nodes.length; i++) {
        var src = nodes[i].getAttribute("src") || nodes[i].getAttribute("data-src");
        if (src) images.push(absolute(src, url));
      }
      if (!images.length) return fail("No chapter image URLs found in public HTML");
      return ok({ contentType: "image", pages: images, url: url });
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
