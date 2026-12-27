var Scraper = (function () {
  var BASE = "https://lavascans.com";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });
  var HOME_SECTIONS = [
    { id: "latest", label: "الأحدث إضافة", options: { section: "latest" } },
    { id: "popular", label: "الأكثر مشاهدة", options: { section: "popular" } }
  ];

  function getDocument(url) {
    return window.HikariBridge.nativeHttpGet(url, HEADERS).then(function (response) {
      var body = typeof response === "string" ? response : (response && (response.body || response.data || response.text));
      if (!body) throw new Error("Empty HTTP response");
      try { return JSON.parse(body); } catch (_) {}
      return new DOMParser().parseFromString(body, "text/html");
    });
  }
  function fail(error) { return { success: false, error: String(error && error.message || error) }; }
  function abs(doc, value) { try { return new URL(value, doc.baseURI || BASE).href; } catch (_) { return value || ""; } }
  function titleFrom(card, link) {
    var el = card && card.querySelector(".legend-title a, h2 a, h3 a, .m-title");
    return (el && el.textContent || link && link.textContent || "").trim();
  }
  function cards(doc) {
    var links = Array.prototype.slice.call(doc.querySelectorAll('a[href*="/manga/"]'));
    var seen = {};
    return links.map(function (link) {
      var url = abs(doc, link.getAttribute("href"));
      if (seen[url]) return null;
      seen[url] = true;
      var card = link.closest(".legend-card, article, .manga-item, .bs, .page-item-detail");
      var title = titleFrom(card, link);
      if (!title) return null;
      var img = card && card.querySelector("img");
      var chapters = card ? Array.prototype.slice.call(card.querySelectorAll(".legend-ch-link, .ch-item a.ch-main-anchor")).map(function (a) {
        return { title: a.textContent.trim(), url: abs(doc, a.getAttribute("href")) };
      }) : [];
      return { title: title, url: url, cover: img ? abs(doc, img.getAttribute("src")) : "", chapters: chapters };
    }).filter(Boolean);
  }
  function getHomeSections() { return HOME_SECTIONS.slice(); }
  function scrapeHome(options) {
    options = options && typeof options === "object" ? options : {};
    var page = options.page == null ? 1 : Number(options.page);
    if (!isFinite(page) || page < 1 || Math.floor(page) !== page) return Promise.resolve(fail("Page must be a positive integer."));
    if (page !== 1) return Promise.resolve(fail("Pagination URL could not be verified on the public site; only page 1 is supported."));
    var section = options.section;
    var order = { latest: "new", popular: "popular" };
    var url = BASE + "/";
    if (section) {
      if (!Object.prototype.hasOwnProperty.call(order, section)) return Promise.resolve(fail("Unknown home section: " + section));
      url = BASE + "/browse-manga/?order=" + order[section];
    }
    return getDocument(url).then(function (doc) {
      if (!(doc instanceof Document)) throw new Error("Unexpected JSON response for HTML homepage");
      return { success: true, data: { contentType: "image", items: cards(doc) } };
    }).catch(fail);
  }
  function scrapeSearch(query) {
    var value = typeof query === "string" ? query : query && (query.query || query.keyword) || "";
    return getDocument(BASE + "/?s=" + encodeURIComponent(value)).then(function (doc) {
      if (!(doc instanceof Document)) throw new Error("Unexpected JSON response for HTML search");
      return { success: true, data: { contentType: "image", items: cards(doc) } };
    }).catch(fail);
  }
  function scrapeDetails(url) {
    var target = typeof url === "string" ? url : url && (url.url || url.link) || "";
    if (!target) return Promise.resolve(fail("A manga URL is required"));
    return getDocument(target).then(function (doc) {
      if (!(doc instanceof Document)) throw new Error("Unexpected JSON response for HTML details");
      var title = doc.querySelector(".m-title");
      var desc = doc.querySelector(".m-desc");
      var cover = doc.querySelector(".manga-cover-wrap img");
      var chapterEls = Array.prototype.slice.call(doc.querySelectorAll(".ch-item a.ch-main-anchor"));
      return { success: true, data: { contentType: "image", title: title ? title.textContent.trim() : doc.title, url: target,
        description: desc ? desc.textContent.trim() : "", cover: cover ? abs(doc, cover.getAttribute("src")) : "",
        chapters: chapterEls.map(function (a) { var item = a.closest(".ch-item"); return { title: a.textContent.trim(), url: abs(doc, a.getAttribute("href")), locked: !!(item && item.classList.contains("locked")) }; }) } };
    }).catch(fail);
  }
  function scrapeChapters(url) {
    return scrapeDetails(url).then(function (result) {
      if (!result.success) return result;
      return { success: true, data: { contentType: "image", chapters: result.data.chapters } };
    });
  }
  function scrapePages(url) {
    var target = typeof url === "string" ? url : url && (url.url || url.link) || "";
    if (!target) return Promise.resolve(fail("A chapter URL is required"));
    return getDocument(target).then(function (doc) {
      if (!(doc instanceof Document)) throw new Error("Unexpected JSON response for HTML chapter");
      var locked = /This chapter is locked/i.test(doc.body.textContent || "");
      if (locked) return { success: false, error: "Chapter is locked by the site; no reader pages are publicly available." };
      var images = Array.prototype.slice.call(doc.querySelectorAll("#readerarea img.ts-image-minimal")).map(function (img) { return abs(doc, img.getAttribute("src")); }).filter(Boolean);
      if (!images.length) return { success: false, error: "No public reader images found on chapter page." };
      return { success: true, data: { contentType: "image", pages: images.map(function (image, index) { return { index: index + 1, url: image }; }) } };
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
