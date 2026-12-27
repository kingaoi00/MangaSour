var Scraper = (function () {
  var BASE = "https://novelping.com";
  var HEADERS = "{}";
  var HOME_SECTIONS = [{"id":"hot","label":"Trending","options":{"section":"hot"}},{"id":"updates","label":"Latest updates","options":{"section":"updates"}},{"id":"popular","label":"Popular","options":{"section":"popular"}},{"id":"complete","label":"Completed","options":{"section":"complete"}},{"id":"genre-action","label":"Action","options":{"section":"genre/action"}},{"id":"genre-adult","label":"Adult","options":{"section":"genre/adult"}},{"id":"genre-adventure","label":"Adventure","options":{"section":"genre/adventure"}},{"id":"genre-comedy","label":"Comedy","options":{"section":"genre/comedy"}},{"id":"genre-drama","label":"Drama","options":{"section":"genre/drama"}},{"id":"genre-eastern","label":"Eastern","options":{"section":"genre/eastern"}},{"id":"genre-ecchi","label":"Ecchi","options":{"section":"genre/ecchi"}},{"id":"genre-fan-fiction","label":"Fan-fiction","options":{"section":"genre/fan-fiction"}},{"id":"genre-fantasy","label":"Fantasy","options":{"section":"genre/fantasy"}},{"id":"genre-game","label":"Game","options":{"section":"genre/game"}},{"id":"genre-gender-bender","label":"Gender bender","options":{"section":"genre/gender-bender"}},{"id":"genre-general","label":"General","options":{"section":"genre/general"}},{"id":"genre-harem","label":"Harem","options":{"section":"genre/harem"}},{"id":"genre-historical","label":"Historical","options":{"section":"genre/historical"}},{"id":"genre-horror","label":"Horror","options":{"section":"genre/horror"}},{"id":"genre-isekai","label":"Isekai","options":{"section":"genre/isekai"}},{"id":"genre-josei","label":"Josei","options":{"section":"genre/josei"}},{"id":"genre-lgbt+","label":"Lgbt+","options":{"section":"genre/lgbt+"}},{"id":"genre-litrpg","label":"Litrpg","options":{"section":"genre/litrpg"}},{"id":"genre-magic","label":"Magic","options":{"section":"genre/magic"}},{"id":"genre-magical-realism","label":"Magical realism","options":{"section":"genre/magical-realism"}},{"id":"genre-martial-arts","label":"Martial arts","options":{"section":"genre/martial-arts"}},{"id":"genre-mature","label":"Mature","options":{"section":"genre/mature"}},{"id":"genre-mecha","label":"Mecha","options":{"section":"genre/mecha"}},{"id":"genre-military","label":"Military","options":{"section":"genre/military"}},{"id":"genre-movies","label":"Movies","options":{"section":"genre/movies"}},{"id":"genre-mystery","label":"Mystery","options":{"section":"genre/mystery"}},{"id":"genre-psychological","label":"Psychological","options":{"section":"genre/psychological"}},{"id":"genre-realistic","label":"Realistic","options":{"section":"genre/realistic"}},{"id":"genre-reincarnation","label":"Reincarnation","options":{"section":"genre/reincarnation"}},{"id":"genre-romance","label":"Romance","options":{"section":"genre/romance"}},{"id":"genre-school-life","label":"School life","options":{"section":"genre/school-life"}},{"id":"genre-sci-fi","label":"Sci-fi","options":{"section":"genre/sci-fi"}},{"id":"genre-seinen","label":"Seinen","options":{"section":"genre/seinen"}},{"id":"genre-shoujo","label":"Shoujo","options":{"section":"genre/shoujo"}},{"id":"genre-shoujo-ai","label":"Shoujo ai","options":{"section":"genre/shoujo-ai"}},{"id":"genre-shounen","label":"Shounen","options":{"section":"genre/shounen"}},{"id":"genre-shounen-ai","label":"Shounen ai","options":{"section":"genre/shounen-ai"}},{"id":"genre-slice-of-life","label":"Slice of life","options":{"section":"genre/slice-of-life"}},{"id":"genre-smut","label":"Smut","options":{"section":"genre/smut"}},{"id":"genre-sports","label":"Sports","options":{"section":"genre/sports"}},{"id":"genre-supernatural","label":"Supernatural","options":{"section":"genre/supernatural"}},{"id":"genre-system","label":"System","options":{"section":"genre/system"}},{"id":"genre-thriller","label":"Thriller","options":{"section":"genre/thriller"}},{"id":"genre-tragedy","label":"Tragedy","options":{"section":"genre/tragedy"}},{"id":"genre-urban","label":"Urban","options":{"section":"genre/urban"}},{"id":"genre-wuxia","label":"Wuxia","options":{"section":"genre/wuxia"}},{"id":"genre-xianxia","label":"Xianxia","options":{"section":"genre/xianxia"}},{"id":"genre-xuanhuan","label":"Xuanhuan","options":{"section":"genre/xuanhuan"}},{"id":"genre-yaoi","label":"Yaoi","options":{"section":"genre/yaoi"}},{"id":"genre-yuri","label":"Yuri","options":{"section":"genre/yuri"}}];
  var SECTION_PATHS = { hot: "/sort/hot", updates: "/sort/updates", popular: "/sort/popular", complete: "/sort/complete" };

  function fail(message) { return { success: false, error: message }; }
  function ok(data) { return { success: true, data: data }; }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, HEADERS).then(function (response) {
      var html = typeof response === "string" ? response : (response && (response.body || response.data || response.responseText));
      if (typeof html !== "string") throw new Error("HTTP response did not contain HTML text");
      return new DOMParser().parseFromString(html, "text/html");
    });
  }
  function text(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function abs(href) { try { return new URL(href, BASE).href; } catch (_) { return ""; } }
  function anchors(doc, predicate) {
    return Array.prototype.slice.call(doc.querySelectorAll("a[href]")).filter(function (a) { return predicate(abs(a.getAttribute("href"))); });
  }
  function bookEntries(doc) {
    var seen = {};
    return anchors(doc, function (u) { return /^https:\/\/novelping\.com\/book\/[^/]+\/?$/.test(u); }).map(function (a) {
      var url = abs(a.getAttribute("href"));
      if (seen[url]) return null;
      seen[url] = true;
      return { title: text(a), url: url, contentType: "novel" };
    }).filter(function (x) { return x && x.title; });
  }
  function chapterEntries(doc) {
    var seen = {};
    return anchors(doc, function (u) { return /^https:\/\/novelping\.com\/book\/[^/]+\/chapter-[^/]+\/?$/.test(u); }).map(function (a) {
      var url = abs(a.getAttribute("href"));
      if (seen[url]) return null;
      seen[url] = true;
      return { title: text(a), url: url, contentType: "novel" };
    }).filter(function (x) { return x && x.title; });
  }
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section;
    var url = BASE + "/";
    if (section) {
      if (SECTION_PATHS[section]) url = BASE + SECTION_PATHS[section];
      else if (/^genre\/[a-z0-9+\-]+$/.test(section)) {
        var genre = section.slice(6);
        if (!HOME_SECTIONS.some(function (item) { return item.options.section === section; })) return fail("Unknown verified home section: " + section);
        url = BASE + "/novelping-genres/" + encodeURIComponent(genre).replace(/%2B/gi, "+");
      } else return fail("Unknown verified home section: " + section);
    }
    if (options.page !== undefined && options.page !== null && options.page !== "") {
      var page = Number(options.page);
      if (!Number.isInteger(page) || page < 1) return fail("Page must be a positive integer");
      if (section) url += (url.indexOf("?") >= 0 ? "&" : "?") + "page=" + page;
    }
    return get(url).then(function (doc) { return ok(bookEntries(doc)); }).catch(function (e) { return fail(String(e)); });
  }
  function scrapeSearch(query) {
    if (!query || !String(query).trim()) return fail("A non-empty search query is required");
    return fail("Search URL and form parameters were not independently verified from public page markup; no speculative search endpoint is used.");
  }
  function scrapeDetails(url) {
    if (!url) return fail("Novel detail URL is required");
    return get(abs(url)).then(function (doc) {
      var title = text(doc.querySelector("h1")) || text(doc.querySelector("title"));
      var chapters = chapterEntries(doc);
      var result = { title: title, url: abs(url), contentType: "novel", chapters: chapters };
      var read = anchors(doc, function (u) { return /^https:\/\/novelping\.com\/book\/[^/]+\/chapter-[^/]+\/?$/.test(u); })[0];
      if (read) result.readUrl = abs(read.getAttribute("href"));
      return ok(result);
    }).catch(function (e) { return fail(String(e)); });
  }
  function scrapeChapters(url) {
    if (!url) return fail("Novel detail URL is required");
    return get(abs(url)).then(function (doc) {
      var chapters = chapterEntries(doc);
      if (!chapters.length) return fail("No public chapter links could be extracted from the fetched detail HTML");
      return ok(chapters);
    }).catch(function (e) { return fail(String(e)); });
  }
  function scrapePages(url) {
    if (!url) return fail("Chapter URL is required");
    return get(abs(url)).then(function (doc) {
      var title = text(doc.querySelector("h1")) || text(doc.querySelector("title"));
      var body = doc.querySelector("article") || doc.querySelector("main");
      if (!body) return fail("Could not identify a semantic article/main container for chapter text in fetched HTML");
      var content = text(body);
      if (!content) return fail("Chapter text was empty");
      return ok({ url: abs(url), title: title, contentType: "novel", content: content });
    }).catch(function (e) { return fail(String(e)); });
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
