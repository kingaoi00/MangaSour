var Scraper = (function () {
  var base = "https://www.mangahere.cc";
  var headers = JSON.stringify({ "User-Agent": "Mozilla/5.0" });

  function text(el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function abs(url, docUrl) { try { return new URL(url, docUrl || base).href; } catch (_) { return url || ""; } }
  function doc(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, headers).then(function (r) {
      if (typeof r === "string") return r;
      if (r && typeof r.body === "string") return r.body;
      if (r && typeof r.data === "string") return r.data;
      throw new Error("تعذر قراءة استجابة HTML العامة");
    });
  }
  function result(promise) {
    return promise.then(function (data) { return { success: true, data: data }; })
      .catch(function (e) { return { success: false, error: String(e && e.message || e) }; });
  }
  function cards(d, url) {
    var out = [], seen = {};
    Array.prototype.forEach.call(d.querySelectorAll('a[href*="/manga/"]'), function (a) {
      var href = abs(a.getAttribute("href"), url);
      if (!/\/manga\/[^/]+\/$/.test(new URL(href).pathname) || seen[href]) return;
      var title = text(a) || a.getAttribute("title") || "";
      if (!title) return;
      seen[href] = true;
      out.push({ title: title, url: href, cover: "" });
    });
    return out;
  }
  function parseChapterLinks(d, url) {
    var out = [], seen = {};
    Array.prototype.forEach.call(d.querySelectorAll('a[href*="/manga/"][href*="/c"][href$="/1.html"]'), function (a) {
      var href = abs(a.getAttribute("href"), url);
      if (seen[href]) return;
      seen[href] = true;
      out.push({ title: text(a) || a.getAttribute("title") || "", url: href });
    });
    return out;
  }
  var homeSections = [
    { id: "home", label: "الرئيسية", options: { section: "home" } },
    { id: "latest", label: "أحدث التحديثات", options: { section: "latest" } },
    { id: "ranking", label: "الأكثر شعبية / الترتيب", options: { section: "ranking" } },
    { id: "genre_adventure", label: "Adventure", options: { section: "genre_adventure" } },
    { id: "genre_comedy", label: "Comedy", options: { section: "genre_comedy" } },
    { id: "genre_fantasy", label: "Fantasy", options: { section: "genre_fantasy" } },
    { id: "genre_romance", label: "Romance", options: { section: "genre_romance" } },
    { id: "genre_action", label: "Action", options: { section: "genre_action" } },
    { id: "genre_shounen", label: "Shounen", options: { section: "genre_shounen" } },
    { id: "genre_school_life", label: "School Life", options: { section: "genre_school_life" } },
    { id: "genre_seinen", label: "Seinen", options: { section: "genre_seinen" } },
    { id: "genre_slice_of_life", label: "Slice of Life", options: { section: "genre_slice_of_life" } }
  ];
  var sectionPaths = {
    home: "/", latest: "/latest/", ranking: "/ranking/",
    genre_adventure: "/directory/adventure/", genre_comedy: "/directory/comedy/",
    genre_fantasy: "/directory/fantasy/", genre_romance: "/directory/romance/",
    genre_action: "/directory/action/", genre_shounen: "/directory/shounen/",
    genre_school_life: "/directory/school-life/", genre_seinen: "/directory/seinen/",
    genre_slice_of_life: "/directory/slice-of-life/"
  };
  function getHomeSections() { return homeSections; }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section || "home", path = sectionPaths[section];
    if (!path) return result(Promise.reject(new Error("قسم الصفحة الرئيسية غير معروف")));
    var page = Number(options.page || 1);
    if (!isFinite(page) || page < 1 || Math.floor(page) !== page) return result(Promise.reject(new Error("رقم الصفحة غير صالح")));
    // The observed main-domain listings expose no verified pagination parameter; page 1 is supported only.
    if (page !== 1) return result(Promise.reject(new Error("لم يتم التحقق من معلمة ترقيم الصفحات لهذا القسم")));
    var url = base + path;
    return result(get(url).then(function (html) {
      var d = doc(html);
      return { contentType: "image", items: cards(d, url) };
    }));
  }
  function scrapeSearch(query) {
    var q = typeof query === "string" ? query : (query && (query.query || query.keyword || query.title)) || "";
    return result(get(base + "/search?title=" + encodeURIComponent(q)).then(function (html) {
      var d = doc(html);
      return { contentType: "image", items: cards(d, base + "/search?title=" + encodeURIComponent(q)) };
    }));
  }
  function scrapeDetails(url) {
    return result(get(abs(url)).then(function (html) {
      var d = doc(html), canonical = d.querySelector('link[rel="canonical"]');
      var h = d.querySelector("h1") || d.querySelector(".detail-info-title") || d.querySelector("title");
      var ch = parseChapterLinks(d, abs(url));
      return { contentType: "image", title: text(h).replace(/\s+-\s+Read.*$/, ""), url: canonical ? abs(canonical.href) : abs(url), description: text(d.querySelector('meta[name="description"]')) || (d.querySelector('meta[name="description"]') || {}).content || "", chapters: ch };
    }));
  }
  function scrapeChapters(url) {
    return result(get(abs(url)).then(function (html) {
      var d = doc(html);
      return { contentType: "image", chapters: parseChapterLinks(d, abs(url)) };
    }));
  }
  function scrapePages(url) {
    return result(get(abs(url)).then(function (html) {
      var d = doc(html), images = [];
      Array.prototype.forEach.call(d.querySelectorAll("img.reader-main-img"), function (img) {
        var src = img.getAttribute("src") || "";
        if (src && !/loading\.gif(?:$|\?)/i.test(src)) images.push(abs(src, abs(url)));
      });
      var pageLinks = [];
      Array.prototype.forEach.call(d.querySelectorAll('a[data-page][href]'), function (a) {
        pageLinks.push({ page: text(a), url: abs(a.getAttribute("href"), abs(url)) });
      });
      return { contentType: "image", pages: images, pageLinks: pageLinks };
    }));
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
