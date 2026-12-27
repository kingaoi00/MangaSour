var Scraper = (function () {
  var BASE = "https://procomic.pro";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, HEADERS).then(function (r) {
      if (typeof r === "string") return r;
      if (r && typeof r.body === "string") return r.body;
      if (r && typeof r.data === "string") return r.data;
      throw new Error("Unexpected HTTP response");
    });
  }
  function doc(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function abs(path) { try { return new URL(path, BASE).href; } catch (_) { return path; } }
  function text(el) { return el ? (el.textContent || "").trim().replace(/\s+/g, " ") : ""; }
  function fail(e) { return { success: false, error: String(e && e.message ? e.message : e) }; }
  function seriesFrom(a) {
    var box = a.closest("div.flex.items-stretch") || a;
    var im = box.querySelector("img");
    var h = box.querySelector("h3");
    return { title: text(h) || text(a), url: abs(a.getAttribute("href")), image: im ? (im.getAttribute("src") || "") : "", description: text(box.querySelector("p")), contentType: "image" };
  }
  var HOME_SECTIONS = [
    { id: "popular_manga", label: "أعمال مانغا ومانهوا شائعة", options: { section: "popular_manga" } },
    { id: "popular_novels", label: "روايات شائعة", options: { section: "popular_novels" } },
    { id: "latest_updates", label: "آخر التحديثات", options: { section: "latest_updates" } },
    { id: "seasonal", label: "سلاسل الموسم (الخيار الافتراضي: أسبوع)", options: { section: "seasonal" } },
    { id: "recently_added", label: "أضيف حديثًا", options: { section: "recently_added" } }
  ];
  function getHomeSections() {
    return HOME_SECTIONS.map(function (s) { return { id: s.id, label: s.label, options: { section: s.options.section } }; });
  }
  function collectSeries(container) {
    var seen = {}, items = [];
    if (!container) return items;
    Array.prototype.forEach.call(container.querySelectorAll('a[href^="/ar/"]'), function (a) {
      var href = a.getAttribute("href");
      if (!href || href.indexOf("/chapter/") >= 0 || href === "/ar/series" || href === "/ar/updates" || !/\-\d+$/.test(href) || seen[href]) return;
      seen[href] = true; items.push(seriesFrom(a));
    });
    return items;
  }
  function sectionItems(d, section) {
    var wanted = {
      popular_manga: "أعمال مانغا ومانهوا شائعة",
      popular_novels: "روايات شائعة",
      latest_updates: "آخر التحديثات",
      seasonal: "سلاسل الموسم",
      recently_added: "أضيف حديثًا"
    }[section];
    if (!wanted) return null;
    var headings = d.querySelectorAll("h2, h3"), heading = null;
    Array.prototype.forEach.call(headings, function (h) { if (!heading && text(h) === wanted) heading = h; });
    if (!heading) return [];
    var node = heading;
    while (node && node !== d.body) {
      var items = collectSeries(node);
      if (items.length) return items;
      node = node.parentElement;
    }
    return [];
  }
  function scrapeHome(options) {
    options = options || {};
    var page = options.page == null ? 1 : Number(options.page);
    if (!isFinite(page) || page < 1 || Math.floor(page) !== page) return Promise.resolve({ success: false, error: "Page must be a positive integer." });
    if (page !== 1) return Promise.resolve({ success: false, error: "Pagination beyond page 1 was not verified on the public site." });
    return get(BASE + "/ar").then(function (html) {
      var d = doc(html), items;
      if (options.section) {
        items = sectionItems(d, String(options.section));
        if (items === null) return { success: false, error: "Unknown or unverified home section." };
      } else items = collectSeries(d);
      return { success: true, data: { contentType: "image", items: items } };
    }).catch(fail);
  }
  function scrapeSearch(query) {
    if (!query) return Promise.resolve({ success: false, error: "Search query required; public search endpoint was not verified." });
    return Promise.resolve({ success: false, error: "The observed search control is client-side; no public search URL or API was verified." });
  }
  function scrapeDetails(url) {
    if (!url) return Promise.resolve({ success: false, error: "Series URL required." });
    return get(abs(url)).then(function (html) {
      var d = doc(html), h = d.querySelector("h1"), im = d.querySelector('img[alt]'), chapters = [];
      Array.prototype.forEach.call(d.querySelectorAll('a[href*="/chapter/"]'), function (a) {
        chapters.push({ title: text(a), url: abs(a.getAttribute("href")) });
      });
      return { success: true, data: { title: text(h) || (d.title ? d.title.textContent : ""), url: abs(url), image: im ? (im.getAttribute("src") || "") : "", description: text(d.querySelector("meta[name=description]")) || "", chapters: chapters, contentType: "image" } };
    }).catch(fail);
  }
  function scrapeChapters(url) {
    return scrapeDetails(url).then(function (r) {
      if (!r.success) return r;
      return { success: true, data: { contentType: "image", chapters: r.data.chapters || [] } };
    });
  }
  function scrapePages(chapterUrl) {
    if (!chapterUrl) return Promise.resolve({ success: false, error: "Chapter URL required." });
    return get(abs(chapterUrl)).then(function (html) {
      var d = doc(html), images = [];
      Array.prototype.forEach.call(d.querySelectorAll("img"), function (im) {
        var src = im.getAttribute("src") || im.getAttribute("data-src");
        if (src && !/^data:/.test(src)) images.push(abs(src));
      });
      var bodyText = text(d.body);
      if (!images.length && /مميز|العملات|الفتح|premium|coins/i.test(bodyText)) return { success: false, error: "Chapter reader is gated on the public page; no page images are exposed." };
      return { success: true, data: { contentType: "image", pages: images.map(function (src, i) { return { index: i + 1, url: src }; }) } };
    }).catch(fail);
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
