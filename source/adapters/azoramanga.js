var Scraper = (function(){
  var API = "https://api.azorafly.com/api/posts";
  var BASE = "https://azorafly.com";

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "Request failed") }; }
  function getJson(url) {
    var response = window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "Accept": "application/json" }));
    if (!response) throw new Error("Empty response from public API");
    if (typeof response === "string") {
      try { return JSON.parse(response); } catch (e) { throw new Error("Public API did not return JSON"); }
    }
    if (response.body && typeof response.body === "string") {
      try { return JSON.parse(response.body); } catch (e2) { throw new Error("Public API did not return JSON"); }
    }
    return response;
  }
  function rows(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.posts)) return payload.posts;
    return [];
  }
  function normalize(post) {
    return {
      id: post.id,
      slug: post.slug,
      title: post.postTitle,
      alternativeTitles: post.alternativeTitles || "",
      url: BASE + "/series/" + post.slug,
      cover: post.featuredImage || "",
      summary: post.summary || post.description || "",
      status: post.seriesStatus || "",
      type: post.seriesType || "",
      contentType: "comic",
      genres: post.genres || [],
      chapterCount: post._count && post._count.chapters || 0,
      chapters: post.chapters || []
    };
  }
  function listing(page, searchTerm, tag) {
    var q = "?page=" + encodeURIComponent(page || 1) + "&perPage=39&searchTerm=" + encodeURIComponent(searchTerm || "") + "&isNovel=false";
    if (tag) q += "&tag=" + encodeURIComponent(tag);
    return rows(getJson(API + q));
  }
  var HOME_SECTIONS = [
    { id: "latest", label: "أحدث التحديثات", options: { section: "new" } },
    { id: "popular", label: "الأكثر شعبية", options: { section: "popular" } }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    try {
      // Preserve the former numeric-page call form while accepting {section,page}.
      var opts = (options && typeof options === "object") ? options : { page: options };
      var tag = opts.section === "new" ? "new" : "popular";
      return ok(listing(opts.page || 1, "", tag).map(normalize));
    }
    catch (e) { return fail(e.message); }
  }
  function scrapeSearch(query, page) {
    try { return ok(listing(page || 1, query || "", "").map(normalize)); }
    catch (e) { return fail(e.message); }
  }
  function extractSlug(input) {
    var s = String(input || "").trim();
    if (!s) return "";
    var m = s.match(/\/(?:series|manga|comic)\/([^/?#]+)/i);
    if (m) return decodeURIComponent(m[1]);
    return s.replace(/^\/+|\/+$/g, "").split("?")[0].split("#")[0];
  }
  function scrapeDetails(slugOrId) {
    try {
      var key = extractSlug(slugOrId);
      var rawKey = String(slugOrId || "").trim();
      var found = listing(1, key, "").filter(function(p) {
        return String(p.id) === key || p.slug === key || String(p.id) === rawKey || p.slug === rawKey;
      })[0];
      if (!found) return fail("Series was not present in the public API search results");
      return ok(normalize(found));
    } catch (e) { return fail(e.message); }
  }
  function scrapeChapters(slugOrId) {
    var result = scrapeDetails(slugOrId);
    if (!result.success) return result;
    return ok({ contentType: "comic", chapters: result.data.chapters || [], series: result.data });
  }
  function getHtml(url) {
    var response = window.HikariBridge.nativeHttpGet(url, JSON.stringify({
      "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
      "Referer": BASE + "/"
    }));
    if (typeof response === "string") return response;
    if (response && typeof response.body === "string") return response.body;
    if (response && typeof response.text === "string") return response.text;
    return "";
  }
  function scrapePages(chapterUrl) {
    try {
      if (!chapterUrl) return fail("A public chapter URL is required");
      var target = /^https?:\/\//i.test(chapterUrl) ? chapterUrl : BASE + "/" + String(chapterUrl).replace(/^\/+/, "");
      var html = getHtml(target);
      if (!html) return fail("Empty chapter HTML response");
      var pages = [], seen = Object.create(null);
      function pushUrl(u) {
        if (!u || typeof u !== "string") return;
        var clean = u.replace(/\\\//g, "/").replace(/&amp;/gi, "&").trim();
        if (!/^https?:\/\//i.test(clean)) {
          try { clean = new URL(clean, target).href; } catch (_) { return; }
        }
        var pathOnly = clean.split("?")[0].split("#")[0];
        if (/(?:avatar|logo|favicon|discord|spinner|loading|placeholder|pixel|blank|badge|banner|icon|ads?|promo)/i.test(pathOnly)) return;
        if (!/\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(clean)) return;
        if (!seen[clean]) { seen[clean] = true; pages.push({ url: clean }); }
      }
      try {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var nodes = doc.querySelectorAll(".reading-content img, #readerarea img, .chapter-content img, [class*='reader'] img, [class*='chapter'] img, main img, article img, img");
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          var src = el.getAttribute("data-full-src") || el.getAttribute("data-original") || el.getAttribute("data-lazy-src") || el.getAttribute("data-src") || el.getAttribute("src") || "";
          pushUrl(src);
        }
      } catch (_) {}
      if (!pages.length) {
        var re = /https?:\\?\/\\?\/[^"'\s\\<>]+?\.(?:jpe?g|png|webp|avif)(?:\?[^"'\s\\<>]*)?/gi;
        var m;
        while ((m = re.exec(html)) !== null && pages.length < 250) {
          pushUrl(m[0]);
        }
      }
      if (!pages.length) return fail("No chapter images found in rendered HTML");
      return ok({ contentType: "comic", pages: pages });
    } catch (e) { return fail(e.message || e); }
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
