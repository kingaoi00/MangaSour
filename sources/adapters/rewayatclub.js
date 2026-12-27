var Scraper = (function () {
  var BASE = "https://rewayat.club";
  var API = "https://api.rewayat.club/api/novels/";

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "Unknown error") }; }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "Accept": "application/json, text/html" }));
  }
  function bodyText(response) {
    if (typeof response === "string") return response;
    if (response && typeof response.body === "string") return response.body;
    if (response && typeof response.data === "string") return response.data;
    return JSON.stringify(response);
  }
  function json(url) {
    var response = get(url);
    return JSON.parse(bodyText(response));
  }
  function novelFrom(row) {
    return {
      id: row.slug,
      slug: row.slug,
      title: row.arabic || row.english || row.slug,
      titleAlt: row.english || "",
      description: row.about || "",
      cover: row.poster_url || "",
      contentType: "novel",
      url: BASE + "/novel/" + encodeURIComponent(row.slug),
      completed: !!row.complete,
      genres: (row.genre || []).map(function (g) { return g.arabic || g.english; }),
      chapterCount: row.num_chapters || row.chapters_count || 0
    };
  }
  function listData(payload) {
    var rows = Array.isArray(payload) ? payload : (payload.results || []);
    return { contentType: "novel", items: rows.map(novelFrom), next: payload.next || null, count: payload.count || rows.length };
  }
  function scrapeHome(params) {
    try {
      params = params || {};
      var sections = getHomeSections();
      if (params.section) {
        var known = sections.some(function (section) { return section.options.section === params.section; });
        if (!known) return fail("Unverified home section: " + params.section);
      }
      var page = Math.max(1, Number(params.page) || 1);
      return ok(listData(json(API + "?page=" + page)));
    } catch (e) { return fail(e); }
  }
  function getHomeSections() { return []; }
  function scrapeSearch(params) {
    try {
      params = params || {};
      var query = params.query || params.search || "";
      var page = Math.max(1, Number(params.page) || 1);
      return ok(listData(json(API + "?page=" + page + "&search=" + encodeURIComponent(query))));
    } catch (e) { return fail(e); }
  }
  function scrapeDetails(params) {
    try {
      params = params || {};
      var slug = params.slug || params.id;
      if (!slug && params.url) slug = params.url.replace(/\/$/, "").split("/").pop();
      if (!slug) return fail("A novel slug, id, or URL is required");
      var row = json(API + encodeURIComponent(slug) + "/");
      var item = novelFrom(row);
      item.contributors = row.contributors || [];
      item.status = row.get_novel_status || "";
      item.latestChapterDate = row.latest_chapter_date || "";
      return ok(item);
    } catch (e) { return fail(e); }
  }
  function scrapeChapters(params) {
    try {
      params = params || {};
      var slug = params.slug || params.id;
      if (!slug && params.url) slug = params.url.replace(/\/$/, "").split("/").pop();
      if (!slug) return fail("A novel slug, id, or URL is required");
      var url = BASE + "/novel/" + encodeURIComponent(slug);
      var doc = new DOMParser().parseFromString(bodyText(get(url)), "text/html");
      var anchors = doc.querySelectorAll('a[href*="/novel/' + slug + '/"]');
      var seen = {};
      var chapters = [];
      for (var i = 0; i < anchors.length; i++) {
        var a = anchors[i];
        var href = a.getAttribute("href") || "";
        var match = href.match(/\/novel\/[^/]+\/(\d+)\/?(?:\?.*)?$/);
        if (!match || seen[match[1]]) continue;
        seen[match[1]] = true;
        chapters.push({ id: match[1], number: Number(match[1]), title: (a.textContent || "").trim(), url: new URL(href, BASE).href, contentType: "novel" });
      }
      if (!chapters.length) return fail("No chapter links found in the public novel page");
      return ok({ contentType: "novel", items: chapters });
    } catch (e) { return fail(e); }
  }
  function scrapePages(params) {
    try {
      params = params || {};
      var url = params.url;
      if (!url && params.slug && (params.chapterId || params.chapter)) {
        url = BASE + "/novel/" + encodeURIComponent(params.slug) + "/" + encodeURIComponent(params.chapterId || params.chapter);
      }
      if (!url) return fail("A chapter URL or slug and chapterId are required");
      var doc = new DOMParser().parseFromString(bodyText(get(url)), "text/html");
      var container = doc.querySelector(".chapter-container");
      if (!container) return fail("The public chapter page did not contain .chapter-container");
      var titleNode = container.querySelector("h1");
      return ok({ contentType: "novel", url: url, title: titleNode ? titleNode.textContent.trim() : "", content: container.textContent.trim() });
    } catch (e) { return fail(e); }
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
