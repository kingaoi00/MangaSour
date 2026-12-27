/*
 * ArabManhwa scraper for Hikari Manga.
 * Plain JavaScript only; this file intentionally contains no encrypted payload.
 */
var Scraper = (function () {
  "use strict";

  var BASE = "https://arabmanhwa.com";
  var DEFAULT_UA = "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

  function cleanText(node) {
    if (!node) return "";
    return String(node.innerText || node.textContent || "").replace(/\s+/g, " ").trim();
  }

  function absoluteUrl(value, base) {
    if (!value) return "";
    try { return new URL(value, base || BASE + "/").href; }
    catch (e) { return String(value); }
  }

  function pageNumber(value) {
    var n = parseInt(value, 10);
    return isFinite(n) && n > 0 ? n : 1;
  }

  function digitsToLatin(value) {
    return String(value || "").replace(/[٠-٩۰-۹]/g, function (ch) {
      var ar = "٠١٢٣٤٥٦٧٨٩";
      var fa = "۰۱۲۳۴۵۶۷۸۹";
      var index = ar.indexOf(ch);
      if (index < 0) index = fa.indexOf(ch);
      return String(index < 0 ? ch : index);
    });
  }

  function numberFromText(value) {
    var text = digitsToLatin(value);
    var match = text.match(/\d+(?:[.,-]\d+)?/);
    if (!match) return null;
    var number = Number(match[0].replace(",", ".").replace("-", "."));
    return isFinite(number) ? number : null;
  }

  function makeHeaders(cookies, userAgent, referer) {
    var headers = {
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "User-Agent": userAgent || DEFAULT_UA,
      "Referer": referer || BASE + "/"
    };
    if (cookies) headers.Cookie = cookies;
    return headers;
  }

  function getDocument(url, cookies, userAgent, referer) {
    if (!window.HikariBridge || !window.HikariBridge.nativeHttpGet) {
      throw new Error("Hikari nativeHttpGet bridge is unavailable");
    }
    var html = window.HikariBridge.nativeHttpGet(
      url,
      JSON.stringify(makeHeaders(cookies, userAgent, referer))
    );
    if (!html) throw new Error("Could not load " + url);
    return new DOMParser().parseFromString(String(html), "text/html");
  }

  function normalizePath(value) {
    var url = absoluteUrl(value, BASE + "/");
    try { return new URL(url).pathname || "/"; }
    catch (e) { return url; }
  }

  function mangaUrl(value) {
    var text = String(value || "").trim();
    if (!text) throw new Error("Manga URL or slug is empty");
    if (/^https?:\/\//i.test(text)) return absoluteUrl(text);
    if (text.charAt(0) === "/") return absoluteUrl(text);
    if (text.indexOf("manga/") === 0) return absoluteUrl("/" + text);
    return absoluteUrl("/manga/" + text.replace(/^\/+|\/+$/g, "") + "/");
  }

  function chapterUrl(value) {
    var text = String(value || "").trim();
    if (!text) throw new Error("Chapter URL or slug is empty");
    if (/^https?:\/\//i.test(text)) return absoluteUrl(text);
    if (text.charAt(0) === "/") return absoluteUrl(text);
    if (text.indexOf("manga/") === 0) return absoluteUrl("/" + text);
    return absoluteUrl("/manga/" + text.replace(/^\/+|\/+$/g, "") + "/");
  }

  function statusFromNode(node) {
    if (!node) return "Unknown";
    var classes = String(node.className || "").toLowerCase();
    var label = cleanText(node);
    if (classes.indexOf("ongoing") >= 0 || label.indexOf("مستمرة") >= 0) return "Ongoing";
    if (classes.indexOf("completed") >= 0 || label.indexOf("مكتملة") >= 0) return "Completed";
    if (label.indexOf("متوقفة") >= 0) return "Hiatus";
    if (label.indexOf("ملغية") >= 0) return "Cancelled";
    return label || "Unknown";
  }

  function contentTypeFromBadges(badges) {
    for (var i = 0; i < badges.length; i++) {
      var label = cleanText(badges[i]);
      if (/مانهوا|manhwa/i.test(label)) return "Manhwa";
      if (/مانجا|manga/i.test(label)) return "Manga";
      if (/مانها|manhua/i.test(label)) return "Manhua";
    }
    return "Manga";
  }

  function parseCard(card) {
    var titleLink = card.querySelector(".card__title a");
    var cover = card.querySelector(".card__cover img");
    if (!titleLink) return null;
    var url = absoluteUrl(titleLink.getAttribute("href"));
    var title = cleanText(titleLink);
    var badges = Array.prototype.slice.call(card.querySelectorAll(".card__badges .badge"));
    var statusNode = null;
    for (var i = 0; i < badges.length; i++) {
      if (/ongoing|completed|hiatus|cancel/i.test(String(badges[i].className || "")) || /مستمرة|مكتملة|متوقفة|ملغية/.test(cleanText(badges[i]))) {
        statusNode = badges[i];
        break;
      }
    }
    var lastChapterNode = card.querySelector(".card__chapters .chap-pill");
    var chapterLabel = lastChapterNode && lastChapterNode.querySelector(".chap-pill__l");
    var chapterDate = lastChapterNode && lastChapterNode.querySelector(".chap-pill__t");
    var chapterCountText = cleanText(card.querySelector(".card__chapter-count"));
    return {
      id: normalizePath(url),
      slug: normalizePath(url),
      title: title,
      image: absoluteUrl(cover && (cover.getAttribute("data-src") || cover.getAttribute("src") || cover.getAttribute("data-lazy-src"))),
      url: url,
      author: null,
      genres: [],
      status: statusFromNode(statusNode),
      type: "Manhwa",
      lastChapter: cleanText(chapterLabel) || null,
      lastChapterAt: cleanText(chapterDate) || null,
      chapterCount: numberFromText(chapterCountText),
      isHot: !!card.querySelector(".badge--hot"),
      isNew: !!card.querySelector(".badge--new"),
      isPinned: false,
      referer: BASE + "/",
      contentType: "image"
    };
  }

  function parseCards(doc) {
    var nodes = doc.querySelectorAll("article.card");
    var data = [];
    for (var i = 0; i < nodes.length; i++) {
      var item = parseCard(nodes[i]);
      if (item) data.push(item);
    }
    return data;
  }

  function nextPageExists(doc, currentPage) {
    if (doc.querySelector('a[rel="next"], .pagination__next, .nav-links .next')) return true;
    var expected = "/page/" + (currentPage + 1) + "/";
    var links = doc.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      if ((links[i].getAttribute("href") || "").indexOf(expected) >= 0) return true;
    }
    return false;
  }

  var HOME_SECTIONS = [{"id":"all","label":"كل الأعمال","options":{"section":"all"}},{"id":"new","label":"الأحدث إضافة","options":{"section":"new"}},{"id":"popular","label":"الأكثر مشاهدة","options":{"section":"popular"}},{"id":"trending","label":"الرائج","options":{"section":"trending"}},{"id":"rating","label":"الأعلى تقييمًا","options":{"section":"rating"}},{"id":"alphabet","label":"أبجديًا","options":{"section":"alphabet"}},{"id":"ongoing","label":"مستمرة","options":{"section":"ongoing"}},{"id":"completed","label":"مكتملة","options":{"section":"completed"}},{"id":"genre:%d8%a8%d8%af%d9%88%d9%86-%d8%ad%d8%ac%d8%a8","label":"بدون حجب","options":{"section":"genre:%d8%a8%d8%af%d9%88%d9%86-%d8%ad%d8%ac%d8%a8"}},{"id":"genre:%d9%85%d9%8a%d9%84%d9%81","label":"ميلف","options":{"section":"genre:%d9%85%d9%8a%d9%84%d9%81"}},{"id":"genre:%d9%85%d8%ad%d8%a7%d8%b1%d9%85","label":"محارم","options":{"section":"genre:%d9%85%d8%ad%d8%a7%d8%b1%d9%85"}},{"id":"genre:%d9%85%d9%84%d9%88%d9%86","label":"ملون","options":{"section":"genre:%d9%85%d9%84%d9%88%d9%86"}},{"id":"genre:%d8%af%d8%b1%d8%a7%d9%85%d8%a7","label":"دراما","options":{"section":"genre:%d8%af%d8%b1%d8%a7%d9%85%d8%a7"}},{"id":"genre:%d8%ac%d9%86%d8%b3-%d8%b4%d8%b1%d8%ac%d9%8a","label":"جنس شرجي","options":{"section":"genre:%d8%ac%d9%86%d8%b3-%d8%b4%d8%b1%d8%ac%d9%8a"}},{"id":"genre:%d8%b1%d9%88%d9%85%d8%a7%d9%86%d8%b3%d9%8a","label":"رومانسي","options":{"section":"genre:%d8%b1%d9%88%d9%85%d8%a7%d9%86%d8%b3%d9%8a"}},{"id":"genre:%d8%a7%d8%ba%d8%aa%d8%b5%d8%a7%d8%a8","label":"اغتصاب","options":{"section":"genre:%d8%a7%d8%ba%d8%aa%d8%b5%d8%a7%d8%a8"}},{"id":"genre:%d8%ac%d9%86%d8%b3-%d8%ac%d9%85%d8%a7%d8%b9%d9%8a","label":"جنس جماعي","options":{"section":"genre:%d8%ac%d9%86%d8%b3-%d8%ac%d9%85%d8%a7%d8%b9%d9%8a"}},{"id":"genre:%d8%ae%d9%8a%d8%a7%d9%86%d8%a9","label":"خيانة","options":{"section":"genre:%d8%ae%d9%8a%d8%a7%d9%86%d8%a9"}},{"id":"genre:%d8%a5%d8%b0%d9%84%d8%a7%d9%84","label":"إذلال","options":{"section":"genre:%d8%a5%d8%b0%d9%84%d8%a7%d9%84"}},{"id":"genre:%d8%a7%d8%a8%d8%aa%d8%b2%d8%a7%d8%b2","label":"ابتزاز","options":{"section":"genre:%d8%a7%d8%a8%d8%aa%d8%b2%d8%a7%d8%b2"}},{"id":"genre:%d8%ad%d8%b1%d9%8a%d9%85","label":"حريم","options":{"section":"genre:%d8%ad%d8%b1%d9%8a%d9%85"}},{"id":"genre:%d9%85%d9%83%d8%a7%d9%86-%d8%b9%d8%a7%d9%85","label":"مكان عام","options":{"section":"genre:%d9%85%d9%83%d8%a7%d9%86-%d8%b9%d8%a7%d9%85"}},{"id":"genre:%d8%b7%d8%a7%d9%84%d8%a8%d8%a9-%d9%85%d8%af%d8%b1%d8%b3%d8%a9","label":"طالبة مدرسة","options":{"section":"genre:%d8%b7%d8%a7%d9%84%d8%a8%d8%a9-%d9%85%d8%af%d8%b1%d8%b3%d8%a9"}},{"id":"genre:%d8%ad%d9%85%d9%84","label":"حمل","options":{"section":"genre:%d8%ad%d9%85%d9%84"}},{"id":"genre:%d8%aa%d8%ad%d9%83%d9%85-%d8%a8%d8%a7%d9%84%d8%b9%d9%82%d9%84","label":"تحكم بالعقل","options":{"section":"genre:%d8%aa%d8%ad%d9%83%d9%85-%d8%a8%d8%a7%d9%84%d8%b9%d9%82%d9%84"}},{"id":"genre:%d9%81%d9%88%d8%aa%d8%a7","label":"فوتا","options":{"section":"genre:%d9%81%d9%88%d8%aa%d8%a7"}},{"id":"genre:%d8%a3%d9%84%d8%b9%d8%a7%d8%a8-%d8%ac%d9%86%d8%b3%d9%8a%d8%a9","label":"ألعاب جنسية","options":{"section":"genre:%d8%a3%d9%84%d8%b9%d8%a7%d8%a8-%d8%ac%d9%86%d8%b3%d9%8a%d8%a9"}},{"id":"genre:%d8%a8%d8%b4%d8%b1%d8%a9-%d8%b3%d9%85%d8%b1%d8%a7%d8%a1","label":"بشرة سمراء","options":{"section":"genre:%d8%a8%d8%b4%d8%b1%d8%a9-%d8%b3%d9%85%d8%b1%d8%a7%d8%a1"}},{"id":"genre:%d9%85%d8%af%d8%b1%d8%b3%d9%8a","label":"مدرسي","options":{"section":"genre:%d9%85%d8%af%d8%b1%d8%b3%d9%8a"}},{"id":"genre:%d9%8a%d8%a7%d9%88%d9%8a","label":"ياوي","options":{"section":"genre:%d9%8a%d8%a7%d9%88%d9%8a"}},{"id":"genre:%d8%a7%d8%ab%d8%af%d8%a7%d8%a1-%d9%83%d8%a8%d9%8a%d8%b1%d8%a9","label":"اثداء كبيرة","options":{"section":"genre:%d8%a7%d8%ab%d8%af%d8%a7%d8%a1-%d9%83%d8%a8%d9%8a%d8%b1%d8%a9"}},{"id":"genre:%d8%ae%d9%8a%d8%a7%d9%84","label":"خيال","options":{"section":"genre:%d8%ae%d9%8a%d8%a7%d9%84"}},{"id":"genre:%d8%b4%d9%88%d8%aa%d8%a7","label":"شوتا","options":{"section":"genre:%d8%b4%d9%88%d8%aa%d8%a7"}},{"id":"genre:%d8%a7%d8%b3%d8%aa%d8%b9%d8%a8%d8%a7%d8%af","label":"استعباد","options":{"section":"genre:%d8%a7%d8%b3%d8%aa%d8%b9%d8%a8%d8%a7%d8%af"}},{"id":"genre:%d8%ac%d9%86%d8%b3-%d8%a8%d8%a7%d9%84%d9%82%d8%af%d9%85","label":"جنس بالقدم","options":{"section":"genre:%d8%ac%d9%86%d8%b3-%d8%a8%d8%a7%d9%84%d9%82%d8%af%d9%85"}},{"id":"genre:%d8%ac%d9%86%d8%b3-%d9%81%d9%85%d9%88%d9%8a","label":"جنس فموي","options":{"section":"genre:%d8%ac%d9%86%d8%b3-%d9%81%d9%85%d9%88%d9%8a"}},{"id":"genre:%d8%aa%d8%b5%d9%88%d9%8a%d8%b1","label":"تصوير","options":{"section":"genre:%d8%aa%d8%b5%d9%88%d9%8a%d8%b1"}},{"id":"genre:%d8%a7%d8%b3%d8%aa%d9%85%d9%86%d8%a7%d8%a1","label":"استمناء","options":{"section":"genre:%d8%a7%d8%b3%d8%aa%d9%85%d9%86%d8%a7%d8%a1"}},{"id":"genre:%d9%84%d9%88%d9%84%d9%8a","label":"لولي","options":{"section":"genre:%d9%84%d9%88%d9%84%d9%8a"}},{"id":"genre:%d8%aa%d8%b9%d8%a7%d8%a8%d9%8a%d8%b1-%d9%85%d9%86%d8%ad%d8%b1%d9%81%d8%a9","label":"تعابير منحرفة","options":{"section":"genre:%d8%aa%d8%b9%d8%a7%d8%a8%d9%8a%d8%b1-%d9%85%d9%86%d8%ad%d8%b1%d9%81%d8%a9"}},{"id":"genre:%d9%8a%d9%88%d8%b1%d9%8a","label":"يوري","options":{"section":"genre:%d9%8a%d9%88%d8%b1%d9%8a"}},{"id":"genre:%d8%ac%d9%86%d8%b3-%d8%a8%d8%a7%d9%84%d8%ab%d8%af%d9%8a","label":"جنس بالثدي","options":{"section":"genre:%d8%ac%d9%86%d8%b3-%d8%a8%d8%a7%d9%84%d8%ab%d8%af%d9%8a"}},{"id":"genre:%d9%88%d9%86-%d8%a8%d9%8a%d8%b3","label":"ون بيس","options":{"section":"genre:%d9%88%d9%86-%d8%a8%d9%8a%d8%b3"}},{"id":"genre:%d9%85%d8%a7%d9%86%d9%87%d9%88%d8%a7","label":"مانهوا","options":{"section":"genre:%d9%85%d8%a7%d9%86%d9%87%d9%88%d8%a7"}},{"id":"genre:%d8%b7%d8%a7%d9%84%d8%a8-%7c-%d8%b7%d8%a7%d9%84%d8%a8%d8%a9","label":"طالب | طالبة","options":{"section":"genre:%d8%b7%d8%a7%d9%84%d8%a8-%7c-%d8%b7%d8%a7%d9%84%d8%a8%d8%a9"}},{"id":"genre:%d9%86%d8%a7%d8%b1%d9%88%d8%aa%d9%88","label":"ناروتو","options":{"section":"genre:%d9%86%d8%a7%d8%b1%d9%88%d8%aa%d9%88"}},{"id":"genre:%d8%ae%d8%a7%d8%af%d9%85%d8%a9","label":"خادمة","options":{"section":"genre:%d8%ae%d8%a7%d8%af%d9%85%d8%a9"}},{"id":"genre:%d8%aa%d8%b1%d8%a7%d8%a8","label":"تراب","options":{"section":"genre:%d8%aa%d8%b1%d8%a7%d8%a8"}}];

  function getHomeSections() {
    return HOME_SECTIONS.map(function (item) {
      return { id: item.id, label: item.label, options: { section: item.options.section } };
    });
  }

  function listingUrl(page, filter) {
    var key = String(filter || "x-all").trim().toLowerCase();
    if (key.indexOf("x-") === 0) key = key.substring(2);
    var url = new URL(BASE + "/manga/");
    if (key.indexOf("genre:") === 0) {
      var slug = key.substring(6);
      if (!slug) throw new Error("Unknown home section: " + filter);
      url = new URL(BASE + "/manga-genre/" + slug.replace(/^\/+|\/+$/g, "") + "/");
      if (page > 1) url.pathname = url.pathname.replace(/\/$/, "") + "/page/" + page + "/";
      return url.href;
    }
    if (key === "new" || key === "popular" || key === "trending" || key === "rating" || key === "alphabet") {
      url.searchParams.set("sort", key);
    } else if (key === "ongoing" || key === "completed") {
      url.searchParams.set("status[0]", key);
    } else if (key !== "all" && key !== "") {
      throw new Error("Unknown home section: " + filter);
    }
    if (page > 1) url.pathname = "/manga/page/" + page + "/";
    return url.href;
  }

  function optionsFrom(opt, arg2, arg3, arg4) {
    if (opt && typeof opt === "object") {
      return {
        query: opt.query || "",
        section: opt.section || "",
        page: pageNumber(opt.page),
        cookies: arg2 || opt.cookies || "",
        userAgent: arg3 || opt.userAgent || ""
      };
    }
    var pageFirst = typeof arg2 === "number" || /^\d+$/.test(String(arg2 || ""));
    if (pageFirst) {
      return { query: String(opt || ""), page: pageNumber(arg2), cookies: arg3 || "", userAgent: arg4 || "" };
    }
    return { query: String(opt || ""), page: pageNumber(arg4), cookies: arg2 || "", userAgent: arg3 || "" };
  }

  function scrapeHome(opt, cookies, userAgent) {
    try {
      var args = optionsFrom(opt, cookies, userAgent);
      var url = listingUrl(args.page, args.section || args.query || "x-all");
      var doc = getDocument(url, args.cookies, args.userAgent);
      return { success: true, data: parseCards(doc), hasNextPage: nextPageExists(doc, args.page), page: args.page };
    } catch (e) {
      return { success: false, error: String(e && e.message ? e.message : e) };
    }
  }

  function scrapeSearch(opt, cookies, userAgent, pageOrCookies, maybeUserAgent) {
    try {
      var args;
      if (opt && typeof opt === "object") {
        args = optionsFrom(opt, cookies, userAgent);
      } else if (typeof cookies === "number" || /^\d+$/.test(String(cookies || ""))) {
        args = { query: String(opt || ""), page: pageNumber(cookies), cookies: userAgent || "", userAgent: pageOrCookies || "" };
      } else {
        args = { query: String(opt || ""), page: pageNumber(pageOrCookies), cookies: cookies || "", userAgent: userAgent || maybeUserAgent || "" };
      }
      var query = String(args.query || "").trim();
      if (!query) return { success: true, data: [], hasNextPage: false, page: args.page };
      var url = new URL(BASE + (args.page > 1 ? "/page/" + args.page + "/" : "/"));
      url.searchParams.set("s", query);
      var doc = getDocument(url.href, args.cookies, args.userAgent);
      return { success: true, data: parseCards(doc), hasNextPage: nextPageExists(doc, args.page), page: args.page };
    } catch (e) {
      return { success: false, error: String(e && e.message ? e.message : e) };
    }
  }

  function storyText(doc) {
    var headings = doc.querySelectorAll("h2");
    for (var i = 0; i < headings.length; i++) {
      if (/القصة|القصة/.test(cleanText(headings[i]))) {
        var section = headings[i].closest ? headings[i].closest("section") : headings[i].parentElement;
        var paragraph = section && section.querySelector("p");
        if (paragraph) return cleanText(paragraph);
      }
    }
    var fallback = doc.querySelector("[data-synopsis], .synopsis, .story__text, .description");
    return cleanText(fallback);
  }

  function scrapeDetails(slug, cookies, userAgent) {
    try {
      var url = mangaUrl(slug);
      var doc = getDocument(url, cookies || "", userAgent || "");
      var titleNode = doc.querySelector(".thead__title, h1");
      if (!titleNode) throw new Error("Manga details not found at " + url);
      var title = cleanText(titleNode);
      var cover = doc.querySelector(".thead__cover img");
      var badges = Array.prototype.slice.call(doc.querySelectorAll(".thead__badges .badge"));
      var statusNode = null;
      for (var i = 0; i < badges.length; i++) {
        if (/ongoing|completed|hiatus|cancel/i.test(String(badges[i].className || "")) || /مستمرة|مكتملة|متوقفة|ملغية/.test(cleanText(badges[i]))) {
          statusNode = badges[i];
          break;
        }
      }
      var genres = [];
      var genreLinks = doc.querySelectorAll('.tgenres a[href*="/manga-genre/"]');
      for (var g = 0; g < genreLinks.length; g++) {
        var genre = cleanText(genreLinks[g]);
        if (genre && genres.indexOf(genre) < 0) genres.push(genre);
      }
      var chapterRows = doc.querySelectorAll("[data-chapter-list] .chapter-row");
      var lastRow = chapterRows.length ? chapterRows[0] : null;
      var lastLabel = lastRow && lastRow.querySelector(".chapter-row__l");
      var lastDate = lastRow && lastRow.querySelector(".chapter-row__d");
      var countText = cleanText(doc.querySelector(".chapters__count"));
      var manga = {
        id: normalizePath(url),
        slug: normalizePath(url),
        title: title,
        image: absoluteUrl(cover && (cover.getAttribute("data-src") || cover.getAttribute("src"))),
        url: url,
        author: null,
        genres: genres,
        status: statusFromNode(statusNode),
        type: contentTypeFromBadges(badges),
        lastChapter: cleanText(lastLabel) || null,
        lastChapterAt: cleanText(lastDate) || null,
        chapterCount: numberFromText(countText) || chapterRows.length || null,
        referer: BASE + "/",
        contentType: "image",
        description: storyText(doc),
        altTitle: cleanText(doc.querySelector(".thead__alt")) || null
      };
      return { success: true, data: manga };
    } catch (e) {
      return { success: false, error: String(e && e.message ? e.message : e) };
    }
  }

  function scrapeChapters(opt, cookies, userAgent, legacyPage) {
    try {
      var slug = opt && typeof opt === "object" ? opt.slug : opt;
      var cookieValue = opt && typeof opt === "object" ? (cookies || opt.cookies || "") : (cookies || "");
      var uaValue = opt && typeof opt === "object" ? (userAgent || opt.userAgent || "") : (userAgent || "");
      var url = mangaUrl(slug);
      var doc = getDocument(url, cookieValue, uaValue);
      var nodes = doc.querySelectorAll("[data-chapter-list] .chapter-row");
      var data = [];
      for (var i = 0; i < nodes.length; i++) {
        var link = nodes[i];
        var href = absoluteUrl(link.getAttribute("href"), url);
        var label = cleanText(link.querySelector(".chapter-row__l")) || cleanText(link);
        var date = cleanText(link.querySelector(".chapter-row__d"));
        var number = numberFromText(label);
        var path = normalizePath(href);
        data.push({
          id: href,
          number: number,
          slug: path,
          addedAt: date || null,
          title: label,
          view: null,
          volume: null,
          url: href
        });
      }
      if (!data.length) throw new Error("No chapter links found at " + url);
      return { success: true, data: data, hasNextPage: false };
    } catch (e) {
      return { success: false, error: String(e && e.message ? e.message : e) };
    }
  }

  function scrapePages(chapterUrlOrSlug, cookies, userAgent) {
    try {
      var url = chapterUrl(chapterUrlOrSlug);
      var doc = getDocument(url, cookies || "", userAgent || "", url);
      var figures = doc.querySelectorAll("figure.pg");
      var data = [];
      for (var i = 0; i < figures.length; i++) {
        var image = figures[i].querySelector("img[data-src], img[src], noscript img");
        var imageUrl = image && (image.getAttribute("data-src") || image.getAttribute("src"));
        if (!imageUrl && image && image.getAttribute("srcset")) imageUrl = image.getAttribute("srcset").split(",")[0].trim().split(/\s+/)[0];
        if (!imageUrl) continue;
        var pageNumberText = figures[i].getAttribute("data-pg") || (image && image.getAttribute("alt")) || String(i + 1);
        data.push({ page_num: numberFromText(pageNumberText) || i + 1, img_url: absoluteUrl(imageUrl, url) });
      }
      if (!data.length) throw new Error("No chapter page images found at " + url);
      return { success: true, data: data };
    } catch (e) {
      return { success: false, error: String(e && e.message ? e.message : e) };
    }
  }

  return {
    scrapeHome: scrapeHome,
    getHomeSections: getHomeSections,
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
