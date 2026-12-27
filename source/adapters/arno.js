var Scraper = (function () {
  var BASE = "https://ar-no.com";
  var HEADERS = JSON.stringify({
    "User-Agent": "Mozilla/5.0",
    "Accept": "text/html,application/xhtml+xml"
  });

  function ok(data) { return { success: true, data: data }; }
  function fail(error) {
    return { success: false, error: String(error && error.message || error || "Request failed") };
  }
  function clean(value) { return String(value || "").replace(/\s+/g, " ").trim(); }
  function text(node) { return node ? clean(node.textContent) : ""; }
  function absolute(href, from) {
    try { return new URL(href, from || BASE).href; } catch (_) { return ""; }
  }
  function request(url) {
    return Promise.resolve(window.HikariBridge.nativeHttpGet(url, HEADERS)).then(function (response) {
      var html = typeof response === "string" ? response : response && (response.body || response.data || response.responseText || response.text);
      if (typeof html !== "string" || !html) throw new Error("لم تصل استجابة HTML قابلة للقراءة");
      return { html: html, url: response && response.url || url };
    });
  }
  function parse(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function pageNumber(value, fallback) {
    var candidate = value && typeof value === "object" ? (value.page || value.pageNumber || value.pageNo) : value;
    var number = Number(candidate || fallback || 1);
    return isFinite(number) && number > 0 ? Math.floor(number) : 1;
  }
  function inputUrl(input) {
    if (typeof input === "string") return input;
    return input && (input.url || input.link || input.slug || input.id) || "";
  }
  function novelPath(url) {
    try {
      var parsed = new URL(url, BASE);
      if (parsed.hostname !== "ar-no.com" && parsed.hostname !== "www.ar-no.com") return null;
      var parts = parsed.pathname.split("/").filter(Boolean);
      if (parts.length < 2 || parts[0] !== "novel") return null;
      return { url: parsed.href, parts: parts };
    } catch (_) { return null; }
  }
  function isSeriesUrl(url) {
    var info = novelPath(url);
    return !!info && info.parts.length === 2;
  }
  function uniqueByUrl(items) {
    var seen = Object.create(null);
    return items.filter(function (item) {
      if (!item || !item.url || seen[item.url]) return false;
      seen[item.url] = true;
      return true;
    });
  }
  function imageUrl(node, from) {
    if (!node) return "";
    var value = node.getAttribute("data-src") || node.getAttribute("data-lazy-src") || node.getAttribute("data-original") || node.getAttribute("src") || "";
    if (!value && node.getAttribute("srcset")) value = node.getAttribute("srcset").split(",")[0].trim().split(/\s+/)[0];
    return absolute(value, from);
  }
  function chapterRecord(anchor, from) {
    var url = absolute(anchor.getAttribute("href"), from);
    if (!url || !novelPath(url)) return null;
    var info = novelPath(url);
    var title = text(anchor) || anchor.getAttribute("title") || "";
    if (!title) return null;
    return {
      id: info.parts.slice(2).join("/"),
      number: (title.match(/\d+(?:\.\d+)?/) || [""])[0],
      title: clean(title),
      slug: info.parts.slice(2).join("/"),
      url: url,
      contentType: "novel"
    };
  }
  function cards(doc, currentUrl) {
    var roots = Array.prototype.slice.call(doc.querySelectorAll(".page-listing-item, .c-tabs-item__content"));
    var out = [];
    roots.forEach(function (root) {
      var titleAnchor = root.querySelector('.post-title a[href*="/novel/"], h3 a[href*="/novel/"], h4 a[href*="/novel/"]');
      if (!titleAnchor) {
        var anchors = root.querySelectorAll('a[href*="/novel/"]');
        for (var i = 0; i < anchors.length; i++) {
          if (isSeriesUrl(absolute(anchors[i].getAttribute("href"), currentUrl))) { titleAnchor = anchors[i]; break; }
        }
      }
      if (!titleAnchor) return;
      var url = absolute(titleAnchor.getAttribute("href"), currentUrl);
      if (!isSeriesUrl(url)) return;
      var title = text(titleAnchor) || titleAnchor.getAttribute("title") || "";
      var cover = imageUrl(root.querySelector(".item-thumb img, .tab-thumb img, img"), currentUrl);
      var recent = [];
      Array.prototype.forEach.call(root.querySelectorAll(".list-chapter a[href*='/novel/'], .chapter-item a[href*='/novel/']"), function (anchor) {
        var record = chapterRecord(anchor, currentUrl);
        if (record && record.slug) recent.push(record);
      });
      recent = uniqueByUrl(recent);
      out.push({
        id: novelPath(url).parts[1],
        slug: novelPath(url).parts[1],
        title: clean(title),
        url: url,
        cover: cover,
        lastChapter: recent[0] || null,
        contentType: "novel"
      });
    });
    return uniqueByUrl(out);
  }
  function listingUrl(page) {
    return page > 1 ? BASE + "/novels/page/" + page + "/" : BASE + "/novels/";
  }
  function searchArguments(query, explicitPage) {
    var term = typeof query === "string" ? query : query && (query.query || query.keyword || query.searchTerm || query.title) || "";
    var page = pageNumber(explicitPage || query, 1);
    return { term: String(term || ""), page: page };
  }
  function searchUrl(term, page) {
    var url = BASE + "/?s=" + encodeURIComponent(term) + "&post_type=wp-manga";
    if (page > 1) url += "&paged=" + encodeURIComponent(page);
    return url;
  }
  function metadata(doc, selector) {
    var node = doc.querySelector(selector);
    return text(node);
  }
  function extractSeriesChapters(doc, seriesUrl) {
    var rootInfo = novelPath(seriesUrl);
    if (!rootInfo) return [];
    var candidates = [];
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel/"]'), function (anchor) {
      var url = absolute(anchor.getAttribute("href"), seriesUrl);
      var info = novelPath(url);
      if (!info || info.parts.length <= 2 || info.parts[1] !== rootInfo.parts[1]) return;
      var record = chapterRecord(anchor, seriesUrl);
      if (record) candidates.push(record);
    });
    var all = uniqueByUrl(candidates);
    var first = null;
    var last = null;
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel/"]'), function (anchor) {
      var label = clean(text(anchor) + " " + (anchor.getAttribute("title") || ""));
      var url = absolute(anchor.getAttribute("href"), seriesUrl);
      var info = novelPath(url);
      if (!info || info.parts.length <= 2 || info.parts[1] !== rootInfo.parts[1]) return;
      if (!first && /اقرأ الفصل الأول|first chapter/i.test(label)) first = chapterRecord(anchor, seriesUrl);
      if (!last && /اقرأ الفصل الأخير|last chapter|latest chapter/i.test(label)) last = chapterRecord(anchor, seriesUrl);
    });
    if (first) candidates.unshift(first);
    if (last) candidates.push(last);
    var endpoints = uniqueByUrl(candidates.filter(function (item) {
      return (first && item.url === first.url) || (last && item.url === last.url);
    }));
    if (endpoints.length) return endpoints;
    return all;
  }
  var HOME_SECTIONS = [
    { id: "trending", label: "الشائع", options: { section: "trending", page: 1 } }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    var page = pageNumber(options, 1);
    var section = options && typeof options === "object" ? options.section : "";
    var url;
    if (!section) {
      url = listingUrl(page);
    } else if (section === "trending") {
      url = BASE + "/?s=&post_type=wp-manga&m_orderby=trending";
      if (page > 1) url += "&paged=" + encodeURIComponent(page);
    } else {
      return Promise.resolve(fail("قسم الصفحة الرئيسية غير معروف"));
    }
    return request(url).then(function (response) {
      return ok({ contentType: "novel", section: section || "", page: page, url: response.url, novels: cards(parse(response.html), response.url) });
    }).catch(fail);
  }
  function scrapeSearch(query, cookies, userAgent, page) {
    var args = searchArguments(query, page);
    var url = searchUrl(args.term, args.page);
    return request(url).then(function (response) {
      return ok({ contentType: "novel", query: args.term, page: args.page, url: response.url, novels: cards(parse(response.html), response.url) });
    }).catch(fail);
  }
  function scrapeDetails(input) {
    var target = inputUrl(input);
    if (!target) return Promise.resolve(fail("رابط الرواية مطلوب"));
    target = absolute(target);
    if (!isSeriesUrl(target)) return Promise.resolve(fail("الرابط ليس صفحة رواية ar-no متحققة"));
    return request(target).then(function (response) {
      var doc = parse(response.html);
      var title = text(doc.querySelector("h1")) || text(doc.querySelector(".post-title"));
      if (!title) throw new Error("لم يظهر عنوان الرواية في صفحة التفاصيل العامة");
      var cover = imageUrl(doc.querySelector(".summary_image img, .summary_image source, .tab-thumb img"), response.url);
      var authors = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel-author/"]'), function (a) {
        var name = text(a), url = absolute(a.getAttribute("href"), response.url);
        if (name && url) authors.push({ name: name, url: url });
      });
      var genres = [];
      Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/novel-genre/"]'), function (a) {
        var name = text(a);
        if (name && genres.indexOf(name) < 0) genres.push(name);
      });
      var statusText = metadata(doc, ".post-status");
      var statusMatch = statusText.match(/\b(ongoing|completed|canceled|on hold|upcoming)\b/i);
      var yearMatch = statusText.match(/\b(19|20)\d{2}\b/);
      var chapters = extractSeriesChapters(doc, response.url);
      return ok({
        contentType: "novel",
        id: novelPath(response.url).parts[1],
        slug: novelPath(response.url).parts[1],
        title: clean(title),
        url: response.url,
        cover: cover,
        description: metadata(doc, ".summary__content, .description-summary"),
        authors: uniqueByUrl(authors),
        genres: genres,
        status: statusMatch ? statusMatch[1] : statusText,
        year: yearMatch ? yearMatch[0] : "",
        chapters: chapters,
        chapterListComplete: false,
        chapterListNote: "صفحة الرواية العامة تعرض رابط الفصل الأول والأخير فقط؛ لم يُعرض فهرس كامل في HTML المفحوص."
      });
    }).catch(fail);
  }
  function scrapeChapters(input) {
    return scrapeDetails(input).then(function (result) {
      if (!result.success) return result;
      return ok({
        contentType: "novel",
        series: result.data,
        chapters: result.data.chapters,
        complete: false,
        note: result.data.chapterListNote
      });
    });
  }
  function scrapePages(input) {
    var target = inputUrl(input);
    if (!target) return Promise.resolve(fail("رابط الفصل مطلوب"));
    target = absolute(target);
    if (!novelPath(target)) return Promise.resolve(fail("الرابط ليس صفحة رواية ar-no متحققة"));
    return request(target).then(function (response) {
      var doc = parse(response.html);
      var contentNode = doc.querySelector(".reading-content .entry-content, .reading-content .text-left, .reading-content, .entry-content");
      var content = text(contentNode);
      if (!content) throw new Error("لم يُعثر على نص الفصل في حاوية القراءة العامة");
      var nav = [];
      Array.prototype.forEach.call(doc.querySelectorAll(".wp-manga-nav a[href]"), function (a) {
        var label = clean(text(a));
        var url = absolute(a.getAttribute("href"), response.url);
        if (url && label) nav.push({ title: label, url: url });
      });
      var previous = nav.find(function (item) { return /^(prev|previous|السابق)$/i.test(item.title); }) || null;
      var next = nav.find(function (item) { return /^(next|التالي)$/i.test(item.title); }) || null;
      return ok({
        contentType: "novel",
        title: text(doc.querySelector("h1")) || clean(doc.title),
        url: response.url,
        pages: [{ page_num: 1, text: content }],
        previousUrl: previous ? previous.url : "",
        nextUrl: next ? next.url : ""
      });
    }).catch(fail);
  }
  return {
    getHomeSections: getHomeSections,
    scrapeHome: scrapeHome,
    scrapeSearch: scrapeSearch,
    scrapeDetails: scrapeDetails,
    scrapeChapters: scrapeChapters,
    scrapePages: scrapePages
  };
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
