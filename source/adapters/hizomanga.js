var Scraper = (function () {
  var BASE = "https://hizomanga.net";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });

  function fail(message) { return { success: false, error: message }; }
  function text(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function absolute(value, base) {
    if (!value) return "";
    try { return new URL(value.trim(), base || BASE).href; } catch (_) { return value.trim(); }
  }
  function request(url) {
    return Promise.resolve(window.HikariBridge.nativeHttpGet(url, HEADERS)).then(function (response) {
      if (response && typeof response === "object") {
        if (response.success === false) throw new Error(response.error || "HTTP request failed");
        if (typeof response.body === "string") return response.body;
        if (typeof response.data === "string") return response.data;
      }
      if (typeof response !== "string") throw new Error("HTTP response was not HTML text");
      return response;
    });
  }
  function documentFor(html) {
    return new DOMParser().parseFromString(html, "text/html");
  }
  function get(url) {
    return request(url).then(function (html) {
      var doc = documentFor(html);
      if (!doc || !doc.documentElement) throw new Error("Unable to parse HTML");
      return { doc: doc, url: url };
    });
  }
  function cards(doc) {
    return Array.prototype.map.call(doc.querySelectorAll(".c-tabs-item__content, .page-item-detail"), function (card) {
      var link = card.querySelector('a[href*="/content/"]');
      var image = card.querySelector("img");
      var chapterLinks = card.querySelectorAll('a[href*="/content/"]');
      var chapters = [];
      Array.prototype.forEach.call(chapterLinks, function (a) {
        var href = absolute(a.getAttribute("href"));
        if (/\/content\/[^/]+\/[^/]+\/?$/.test(href)) chapters.push({ title: text(a), url: href });
      });
      if (!link) return null;
      return {
        title: text(card.querySelector(".post-title a")) || text(link),
        url: absolute(link.getAttribute("href")),
        cover: image ? absolute(image.getAttribute("src") || image.getAttribute("data-src")) : "",
        chapters: chapters
      };
    }).filter(Boolean);
  }
  var HOME_SECTIONS = [
    { id: "latest", label: "أحدث الفصول", options: { section: "latest" } },
    { id: "trending", label: "المحتوى الرائج", options: { section: "trending" } },
    { id: "complete", label: "القصص المكتملة", options: { section: "complete" } }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section || "latest";
    var pageNumber = Math.max(1, parseInt(options.page || 1, 10) || 1);
    var paths = { latest: "/", trending: "/trending/", complete: "/complete/" };
    if (!paths[section]) return Promise.resolve(fail("Unknown home section: " + section));
    if (pageNumber > 1) return Promise.resolve(fail("Pagination beyond page 1 was not verified on public section pages"));
    return get(BASE + paths[section]).then(function (page) {
      var items = cards(page.doc);
      return { success: true, data: { contentType: "image", items: items, section: section, page: pageNumber } };
    }).catch(function (e) { return fail(String(e.message || e)); });
  }
  function scrapeSearch(query, pageNumber) {
    var q = typeof query === "string" ? query : (query && (query.query || query.keyword)) || "";
    var page = Math.max(1, parseInt(pageNumber || (query && query.page) || 1, 10) || 1);
    var url = BASE + "/?s=" + encodeURIComponent(q) + "&post_type=wp-manga&m_orderby=trending" + (page > 1 ? "&paged=" + page : "");
    return get(url).then(function (result) {
      return { success: true, data: { contentType: "image", items: cards(result.doc), page: page, query: q } };
    }).catch(function (e) { return fail(String(e.message || e)); });
  }
  function scrapeDetails(url) {
    var target = absolute(url);
    return get(target).then(function (result) {
      var doc = result.doc;
      var root = doc.querySelector(".wp-manga");
      if (!root) throw new Error("Manga details container .wp-manga not found");
      var title = text(root.querySelector(".post-title h1, h1")) || text(doc.querySelector("h1"));
      var cover = root.querySelector(".summary_image img");
      var synopsis = root.querySelector(".summary__content");
      var genres = Array.prototype.map.call(root.querySelectorAll('a[href*="/manga-genre/"]'), text).filter(Boolean);
      return { success: true, data: {
        contentType: "image", title: title, url: target,
        cover: cover ? absolute(cover.getAttribute("src"), target) : "",
        synopsis: text(synopsis), genres: genres,
        chapters: Array.prototype.map.call(doc.querySelectorAll(".listing-chapters_wrap .wp-manga-chapter"), function (item) {
          var a = item.querySelector('a[href*="/content/"]');
          var date = item.querySelector("i");
          return a ? { title: text(a), url: absolute(a.getAttribute("href"), target), date: text(date) } : null;
        }).filter(Boolean)
      } };
    }).catch(function (e) { return fail(String(e.message || e)); });
  }
  function scrapeChapters(url) {
    return scrapeDetails(url).then(function (result) {
      if (!result.success) return result;
      return { success: true, data: { contentType: "image", chapters: result.data.chapters || [] } };
    });
  }
  function scrapePages(url) {
    var target = absolute(url);
    return get(target).then(function (result) {
      var doc = result.doc;
      var images = Array.prototype.map.call(doc.querySelectorAll(".reading-content img.wp-manga-chapter-img"), function (img) {
        return absolute(img.getAttribute("src") || img.getAttribute("data-src"), target);
      }).filter(Boolean);
      if (!images.length) throw new Error("No chapter images found in .reading-content");
      return { success: true, data: { contentType: "image", pages: images } };
    }).catch(function (e) { return fail(String(e.message || e)); });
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
