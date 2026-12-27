var Scraper = (function(){
  var BASE = "https://kingofshojo.com";
  function fail(e){ return {success:false,error:String(e && e.message ? e.message : e)}; }
  function get(url){
    var raw = window.HikariBridge.nativeHttpGet(url, "{}");
    if (raw && typeof raw.then === "function") return raw.then(readResponse);
    return readResponse(raw);
  }
  function readResponse(raw){
    if (raw && typeof raw === "object") {
      if (raw.status && raw.status >= 400) throw new Error("HTTP " + raw.status);
      raw = raw.body !== undefined ? raw.body : (raw.data !== undefined ? raw.data : raw.text);
    }
    if (typeof raw !== "string") throw new Error("Unexpected HTTP response");
    return raw;
  }
  function parse(html){ return new DOMParser().parseFromString(html, "text/html"); }
  function text(el){ return el ? (el.textContent || "").replace(/\\s+/g," ").trim() : ""; }
  function abs(href, base){ try { return new URL(href, base || BASE).href; } catch(e) { return href || ""; } }
  function cards(doc){
    return Array.prototype.map.call(doc.querySelectorAll(".bsx > a"), function(a){
      var box=a.closest(".bsx"), img=a.querySelector("img"), title=text(box && box.querySelector(".tt")) || (a.getAttribute("title")||"");
      return {title:title,url:abs(a.getAttribute("href")),cover:img ? abs(img.getAttribute("src")) : "",latestChapter:text(box && box.querySelector(".epxs")),rating:text(box && box.querySelector(".numscore"))};
    }).filter(function(x){return x.url && x.title;});
  }
  var HOME_SECTIONS = [
    {id:"all",label:"All manga (default)",options:{section:"all"}},
    {id:"status-ongoing",label:"Ongoing",options:{section:"status-ongoing"}},
    {id:"status-completed",label:"Completed",options:{section:"status-completed"}},
    {id:"status-hiatus",label:"Hiatus",options:{section:"status-hiatus"}},
    {id:"type-manga",label:"Manga",options:{section:"type-manga"}},
    {id:"type-manhwa",label:"Manhwa",options:{section:"type-manhwa"}},
    {id:"type-manhua",label:"Manhua",options:{section:"type-manhua"}},
    {id:"type-comic",label:"Comic",options:{section:"type-comic"}},
    {id:"type-novel",label:"Novel",options:{section:"type-novel"}},
    {id:"order-title",label:"A–Z",options:{section:"order-title"}},
    {id:"order-titlereverse",label:"Z–A",options:{section:"order-titlereverse"}},
    {id:"order-update",label:"Recently updated",options:{section:"order-update"}},
    {id:"order-latest",label:"Recently added",options:{section:"order-latest"}},
    {id:"order-popular",label:"Popular",options:{section:"order-popular"}},
    {id:"genre-manga",label:"Genre: Manga",options:{section:"genre-manga"}}
  ];
  function getHomeSections(){ return HOME_SECTIONS; }
  function scrapeHome(options){
    try {
      if (typeof options === "number" || typeof options === "string") options={page:options};
      options=options||{};
      var section=options.section||"all", page=Number(options.page)||1, params=[];
      if(section.indexOf("status-")===0) params.push("status="+encodeURIComponent(section.slice(7)));
      else if(section.indexOf("type-")===0) params.push("type="+encodeURIComponent(section.slice(5)));
      else if(section.indexOf("order-")===0) params.push("order="+encodeURIComponent(section.slice(6)));
      else if(section==="genre-manga") return mapGet(BASE+"/genres/manga/"+(page>1?"page/"+encodeURIComponent(page)+"/":""),function(h){var d=parse(h),n=d.querySelector("a.next.page-numbers")||d.querySelector("a.next");return {contentType:"manga",items:cards(d),nextPage:n?n.getAttribute("href"):""};});
      else if(section!=="all") return fail(new Error("Unknown home section: "+section));
      var u=BASE+"/manga/"+(page>1?"page/"+encodeURIComponent(page)+"/":"")+(params.length?"?"+params.join("&"):"");
      return mapGet(u,function(h){var d=parse(h),n=d.querySelector("a.next.page-numbers")||d.querySelector("a.next");return {contentType:"manga",items:cards(d),nextPage:n?n.getAttribute("href"):""};});
    } catch(e){return fail(e);}
  }
  function mapGet(url,fn){ var r=get(url); return r && typeof r.then==="function" ? r.then(function(h){try{return {success:true,data:fn(h)};}catch(e){return fail(e);}}) : {success:true,data:fn(r)}; }
  function scrapeSearch(query,page){
    try { var u=BASE+"/?s="+encodeURIComponent(query||"")+"&post_type=manga"+(page && Number(page)>1?"&paged="+encodeURIComponent(page):""); return mapGet(u,function(h){var d=parse(h);return {contentType:"manga",items:cards(d),query:query||"",nextPage:(d.querySelector("a.next.page-numbers")||{}).href||""};}); } catch(e){return fail(e);}
  }
  function scrapeDetails(url){
    try { return mapGet(abs(url),function(h){var d=parse(h), title=text(d.querySelector("h1.entry-title")),desc=text(d.querySelector(".entry-content")), chapters=Array.prototype.map.call(d.querySelectorAll("#chapterlist li"),function(li){var a=li.querySelector(".eph-num a");return a?{title:text(a.querySelector(".chapternum"))||text(a),url:abs(a.href),date:text(a.querySelector(".chapterdate"))}:null;}).filter(Boolean), cover=d.querySelector(".seriestu img, .seriesthumb img, .thumb img"); return {contentType:"manga",title:title,url:abs(url),description:desc,cover:cover?abs(cover.getAttribute("src")):"",chapters:chapters};}); } catch(e){return fail(e);}
  }
  function scrapeChapters(url){
    try { return mapGet(abs(url),function(h){var d=parse(h);return {contentType:"manga",chapters:Array.prototype.map.call(d.querySelectorAll("#chapterlist li"),function(li){var a=li.querySelector(".eph-num a");return a?{title:text(a.querySelector(".chapternum"))||text(a),url:abs(a.href),date:text(a.querySelector(".chapterdate"))}:null;}).filter(Boolean)};}); } catch(e){return fail(e);}
  }
  function scrapePages(url){
    try { return mapGet(abs(url),function(h){var d=parse(h), imgs=Array.prototype.map.call(d.querySelectorAll("img[src*='king-bucket/']"),function(im){return abs(im.getAttribute("src"));}).filter(Boolean); return {contentType:"manga",pages:imgs,chapterTitle:text(d.querySelector("h1.entry-title"))};}); } catch(e){return fail(e);}
  }
  return {scrapeHome:scrapeHome,getHomeSections:getHomeSections,scrapeSearch:scrapeSearch,scrapeDetails:scrapeDetails,scrapeChapters:scrapeChapters,scrapePages:scrapePages};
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
