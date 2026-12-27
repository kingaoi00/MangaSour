var Scraper = (function () {
  var BASE = "https://violetmanga.com";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });
  var HOME_SECTIONS = [
    { id: "popular", label: "Popular", options: { section: "popular" } },
    { id: "latest", label: "Latest", options: { section: "latest" } },
    { id: "completed", label: "Completed", options: { section: "completed" } },
    { id: "type-manga", label: "Manga", options: { section: "type-manga" } },
    { id: "type-manhwa", label: "Manhwa", options: { section: "type-manhwa" } },
    { id: "type-novel", label: "Novel", options: { section: "type-novel" } }
  ];

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || "Request failed") }; }
  function text(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function absolute(value, base) {
    if (!value) return "";
    try { return new URL(value, base || BASE).href; } catch (_) { return value; }
  }
  function getDoc(url) {
    var response = window.HikariBridge.nativeHttpGet(url, HEADERS);
    if (response && typeof response.then === "function") {
      return response.then(function (html) { return new DOMParser().parseFromString(String(html), "text/html"); });
    }
    return new DOMParser().parseFromString(String(response), "text/html");
  }
  function perform(url, parser) {
    try {
      var result = getDoc(url);
      if (result && typeof result.then === "function") {
        return result.then(function (doc) { return ok(parser(doc, url)); }).catch(function (e) { return fail(e && e.message || e); });
      }
      return ok(parser(result, url));
    } catch (e) { return fail(e && e.message || e); }
  }
  function comicLinks(doc, base) {
    var out = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/comics/"]'), function (a) {
      var href = absolute(a.getAttribute("href"), base);
      if (!/^https:\/\/violetmanga\.com\/comics\/[^/?#]+\/?$/.test(href) || /\/comics\/list-mode\/?$/.test(href) || seen[href]) return;
      var title = text(a);
      if (!title) return;
      seen[href] = true;
      var img = a.querySelector("img");
      out.push({ title: title, url: href, image: img ? absolute(img.getAttribute("src") || img.getAttribute("data-src"), base) : "" });
    });
    return out;
  }
  function getHomeSections() {
    return HOME_SECTIONS.map(function (section) {
      return { id: section.id, label: section.label, options: { section: section.options.section } };
    });
  }
  function scrapeHome(options) {
    options = options || {};
    var url = BASE + "/";
    if (options.section) {
      var routes = {
        "popular": "/comics/?order=popular",
        "latest": "/comics/?status&type&order=latest",
        "completed": "/comics/?status=completed&type&order=latest",
        "type-manga": "/comics/?type=manga",
        "type-manhwa": "/comics/?type=manhwa",
        "type-novel": "/comics/?type=novel"
      };
      if (!routes[options.section]) return fail("Unknown home section: " + options.section);
      url = BASE + routes[options.section];
      if (options.page && Number(options.page) > 1) url += "&page=" + encodeURIComponent(Math.floor(Number(options.page)));
    }
    return perform(url, function (doc, finalUrl) { return { contentType: "comic", url: finalUrl, items: comicLinks(doc, finalUrl) }; });
  }
  function scrapeSearch(query, page) {
    var q = encodeURIComponent(query || "");
    var url = BASE + "/?s=" + q + "&post_type=comic";
    if (page && Number(page) > 1) url += "&paged=" + encodeURIComponent(Number(page));
    return perform(url, function (doc, finalUrl) { return { contentType: "comic", query: query || "", url: finalUrl, items: comicLinks(doc, finalUrl) }; });
  }
  function scrapeDetails(url) {
    return perform(absolute(url), function (doc, finalUrl) {
      var titleNode = doc.querySelector("h1.entry-title");
      var title = text(titleNode);
      if (!title) throw new Error("No series title found");
      var chapters = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="chapter-"]'), function (a) {
        var href = absolute(a.getAttribute("href"), finalUrl), label = text(a);
        if (href.indexOf("violetmanga.com/") < 0 || !label || chapters.some(function (c) { return c.url === href; })) return;
        chapters.push({ title: label, url: href });
      });
      var synopsis = "";
      var headings = Array.prototype.slice.call(doc.querySelectorAll("h2"));
      headings.some(function (h) {
        if (/^Synopsis$/i.test(text(h))) { synopsis = text(h.nextElementSibling); return true; }
        return false;
      });
      var cover = doc.querySelector(".thumb img, .summary_image img");
      return { contentType: "comic", title: title, url: finalUrl, synopsis: synopsis, image: cover ? absolute(cover.getAttribute("src") || cover.getAttribute("data-src"), finalUrl) : "", chapters: chapters };
    });
  }
  function scrapeChapters(url) {
    return perform(absolute(url), function (doc, finalUrl) {
      var items = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="chapter-"]'), function (a) {
        var href = absolute(a.getAttribute("href"), finalUrl), label = text(a);
        if (href.indexOf("violetmanga.com/") < 0 || !label || items.some(function (c) { return c.url === href; })) return;
        items.push({ title: label, url: href });
      });
      return { contentType: "comic", seriesUrl: finalUrl, chapters: items };
    });
  }
  function scrapePages(url) {
    return perform(absolute(url), function (doc, finalUrl) {
      var root = doc.querySelector(".readerarea") || doc.querySelector(".chapterbody");
      var pages = [];
      if (root) Array.prototype.forEach.call(root.querySelectorAll("img"), function (img) {
        var src = img.getAttribute("data-src") || img.getAttribute("src") || img.getAttribute("data-lazy-src");
        if (!src || /readerarea\.svg|\.svg(?:[?#]|$)/i.test(src)) return;
        pages.push({ url: absolute(src, finalUrl) });
      });
      return { contentType: "comic", chapterUrl: finalUrl, pages: pages };
    });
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
