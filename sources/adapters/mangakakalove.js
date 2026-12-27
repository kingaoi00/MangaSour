var Scraper = (function () {
  var BASE = "https://www.mangakakalove.com";
  var READER = "https://www.mangagoku.com";

  function fail(message) { return { success: false, error: String(message || "Request failed") }; }
  function ok(data) { return { success: true, data: data }; }
  function getText(url) {
    var raw = window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "User-Agent": "Mozilla/5.0", "Accept": "text/html,application/json" }));
    if (raw && typeof raw.then === "function") return raw.then(unpack);
    return unpack(raw);
  }
  function unpack(raw) {
    if (raw == null) throw new Error("Empty response");
    if (typeof raw === "string") return raw;
    if (typeof raw.body === "string") return raw.body;
    if (typeof raw.data === "string") return raw.data;
    if (typeof raw.responseText === "string") return raw.responseText;
    return JSON.stringify(raw);
  }
  function parseHtml(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function parseJson(text) { return JSON.parse(text); }
  function abs(url, base) { try { return new URL(url, base || BASE).href; } catch (_) { return ""; } }
  function text(el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function slugFrom(url) { var m = String(url || "").match(/\/manga\/([^/?#]+)/); return m ? m[1] : ""; }
  function mangaCards(doc) {
    var out = [], seen = {};
    var links = doc.querySelectorAll('a[href*="/manga/"]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i], href = abs(a.getAttribute("href"));
      if (!href || new URL(href).hostname !== "www.mangakakalove.com") continue;
      var slug = slugFrom(href), title = text(a), node = a, cover = "", latest = "";
      if (!slug || seen[slug]) continue;
      for (var depth = 0; depth < 4 && node; depth++, node = node.parentElement) {
        var image = node.querySelector && node.querySelector("img");
        if (image && !cover) cover = abs(image.getAttribute("data-src") || image.getAttribute("src"), BASE);
        var chapter = node.querySelector && node.querySelector('a[href*="mangagoku.com/manga/"]');
        if (chapter) latest = text(chapter);
        if (title || cover || latest) {
          if (!title && image) title = image.getAttribute("alt") || "";
          if (title && (cover || latest)) break;
        }
      }
      if (!title) title = a.querySelector("img") ? (a.querySelector("img").getAttribute("alt") || "") : "";
      if (!title) continue;
      seen[slug] = true;
      out.push({ title: title, url: href, slug: slug, cover: cover, latestChapter: latest, contentType: "manga" });
    }
    return out;
  }
  var HOME_SECTIONS = [
    { id: "latest", label: "LATEST MANGA", path: "/manga-list/latest-manga" },
    { id: "hot", label: "HOT MANGA", path: "/manga-list/hot-manga" },
    { id: "new", label: "NEW MANGA", path: "/manga-list/new-manga" },
    { id: "completed", label: "COMPLETED MANGA", path: "/manga-list/completed-manga" }
  ];
  function getHomeSections() {
    return HOME_SECTIONS.map(function (s) { return { id: s.id, label: s.label, options: { section: s.id, page: 1 } }; });
  }
  function scrapeHome(options) {
    try {
      options = options && typeof options === "object" ? options : {};
      var target = "/";
      if (options.section) {
        var selected = null;
        for (var i = 0; i < HOME_SECTIONS.length; i++) if (HOME_SECTIONS[i].id === options.section) selected = HOME_SECTIONS[i];
        if (!selected) return fail("Unknown home section");
        target = selected.path;
        if (options.page != null && String(options.page) !== "") target += "?page=" + encodeURIComponent(String(options.page));
      }
      var r = getText(BASE + target);
      var done = function (html) { return ok(mangaCards(parseHtml(html))); };
      return r && typeof r.then === "function" ? r.then(done).catch(function (e) { return fail(e); }) : done(r);
    } catch (e) { return fail(e); }
  }
  function queryAlias(q) {
    return String(q || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function scrapeSearch(query) {
    try {
      var q = typeof query === "object" && query ? (query.query || query.keyword || query.search || "") : query;
      if (!String(q || "").trim()) return ok([]);
      var url = BASE + "/home/search/json?searchword=" + encodeURIComponent(queryAlias(q));
      var r = getText(url);
      var done = function (body) {
        var list = parseJson(body); if (!Array.isArray(list)) throw new Error("Unexpected public search response");
        return ok(list.map(function (x) { return { title: x.name || "", url: abs(x.url), slug: x.slug || slugFrom(x.url), cover: abs(x.thumb), author: x.author || "", latestChapter: x.chapterLatest || "", contentType: "manga" }; }));
      };
      return r && typeof r.then === "function" ? r.then(done).catch(function (e) { return fail(e); }) : done(r);
    } catch (e) { return fail(e); }
  }
  function scrapeDetails(urlOrSlug) {
    try {
      var value = typeof urlOrSlug === "object" && urlOrSlug ? (urlOrSlug.url || urlOrSlug.slug || "") : urlOrSlug;
      var url = /^https?:\/\//i.test(String(value)) ? String(value) : BASE + "/manga/" + String(value || "").replace(/^\/+/, "");
      var r = getText(url);
      var done = function (html) {
        var doc = parseHtml(html), box = doc.querySelector(".manga-info-top");
        var title = text(doc.querySelector("h1")) || text(doc.querySelector("title"));
        var data = { title: title, url: url, slug: slugFrom(url), contentType: "manga", chaptersUrl: "" };
        if (box) {
          data.info = text(box);
          var image = box.querySelector("img"); if (image) data.cover = abs(image.getAttribute("data-src") || image.getAttribute("src"), url);
        }
        var list = doc.querySelector("#chapter-list-container[data-api-url]");
        if (list) data.chaptersUrl = list.getAttribute("data-api-url").replace("__SLUG__", data.slug);
        var desc = doc.querySelector(".detail-content, .manga-summary, #noidungm"); if (desc) data.description = text(desc);
        return ok(data);
      };
      return r && typeof r.then === "function" ? r.then(done).catch(function (e) { return fail(e); }) : done(r);
    } catch (e) { return fail(e); }
  }
  function scrapeChapters(urlOrSlug) {
    try {
      var value = typeof urlOrSlug === "object" && urlOrSlug ? (urlOrSlug.url || urlOrSlug.slug || "") : urlOrSlug;
      var slug = /^https?:\/\//i.test(String(value)) ? slugFrom(value) : String(value || "").replace(/^\/+|^manga\//, "");
      if (!slug) return fail("A manga URL or slug is required");
      var r = getText(BASE + "/api/manga/" + encodeURIComponent(slug) + "/chapters");
      var done = function (body) {
        var j = parseJson(body), chapters = j && j.data && j.data.chapters;
        if (!Array.isArray(chapters)) throw new Error("Unexpected public chapter response");
        return ok(chapters.map(function (c) { return { title: c.chapter_name || "", chapter: c.chapter_num, slug: c.chapter_slug || "", updatedAt: c.updated_at || "", url: READER + "/manga/" + slug + "/" + (c.chapter_slug || ""), contentType: "manga" }; }));
      };
      return r && typeof r.then === "function" ? r.then(done).catch(function (e) { return fail(e); }) : done(r);
    } catch (e) { return fail(e); }
  }
  function scrapePages(chapterUrl) {
    try {
      var value = typeof chapterUrl === "object" && chapterUrl ? (chapterUrl.url || "") : chapterUrl;
      if (!value) return fail("A chapter URL is required");
      var url = abs(value, READER);
      var r = getText(url);
      var done = function (html) {
        var doc = parseHtml(html), imgs = doc.querySelectorAll("img[src]");
        var pages = [];
        for (var i = 0; i < imgs.length; i++) {
          var src = abs(imgs[i].getAttribute("src"), url), alt = imgs[i].getAttribute("alt") || "";
          if (/2xstorage\.com\//i.test(src) && /page\s*\d+/i.test(alt)) pages.push({ url: src, title: alt, contentType: "manga" });
        }
        if (!pages.length) throw new Error("No public chapter images found in the returned HTML");
        return ok(pages);
      };
      return r && typeof r.then === "function" ? r.then(done).catch(function (e) { return fail(e); }) : done(r);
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
