var Scraper = (function(){
  var BASE = "https://manganow.to";
  var HOME_SECTIONS = [
    {id:"trending",label:"Trending",options:{section:"trending"}},
    {id:"recommended",label:"Recommended",options:{section:"recommended"}},
    {id:"latest_updates_home",label:"Latest Updates",options:{section:"latest_updates_home"}},
    {id:"most_viewed_home",label:"Most Viewed",options:{section:"most_viewed_home"}},
    {id:"completed_home",label:"Completed",options:{section:"completed_home"}},
    {id:"latest_updated",label:"Latest Updated",options:{section:"latest_updated",page:1}},
    {id:"new_release",label:"New Release",options:{section:"new_release",page:1}},
    {id:"most_viewed",label:"Most Viewed list",options:{section:"most_viewed"}},
    {id:"completed",label:"Completed list",options:{section:"completed"}},
    {id:"type_manga",label:"Manga",options:{section:"type_manga"}},
    {id:"type_manhua",label:"Manhua",options:{section:"type_manhua"}},
    {id:"type_manhwa",label:"Manhwa",options:{section:"type_manhwa"}},
    {id:"type_oel",label:"Oel",options:{section:"type_oel"}},
    {id:"type_web_comic",label:"Web-comic",options:{section:"type_web_comic"}},
    {id:"type_webtoon",label:"Webtoon",options:{section:"type_webtoon"}}
  ];
  var SECTION_URLS = {
    latest_updated:"/latest-updated", new_release:"/new-release", most_viewed:"/most-viewed", completed:"/status/completed",
    type_manga:"/type/manga", type_manhua:"/type/manhua", type_manhwa:"/type/manhwa", type_oel:"/type/oel", type_web_comic:"/type/web-comic", type_webtoon:"/type/webtoon"
  };
  var HOME_LABELS = {
    trending:"Trending", recommended:"Recommended", latest_updates_home:"Latest Updates", most_viewed_home:"Most Viewed", completed_home:"Completed"
  };
  var PAGINATED_SECTIONS = {latest_updated:1,new_release:1,most_viewed:1,completed:1,type_manga:1,type_manhua:1,type_manhwa:1};
  function ok(data){ return {success:true,data:data}; }
  function fail(error){ return {success:false,error:String(error)}; }
  function val(o, keys, fallback){
    for (var i=0;i<keys.length;i++) if (o && o[keys[i]] != null) return o[keys[i]];
    return fallback;
  }
  function abs(url, base){
    if (!url) return "";
    try { return new URL(url, base || BASE).href; } catch(e){ return url; }
  }
  function get(url){
    return window.HikariBridge.nativeHttpGet(abs(url), JSON.stringify({"User-Agent":"Mozilla/5.0"}));
  }
  function html(response){
    if (typeof response === "string") return response;
    if (response && typeof response.body === "string") return response.body;
    if (response && typeof response.data === "string") return response.data;
    if (response && typeof response.response === "string") return response.response;
    throw new Error("لم تُرجع nativeHttpGet نص HTML");
  }
  function doc(url){ return new DOMParser().parseFromString(html(get(url)), "text/html"); }
  function text(el){ return el ? (el.textContent || "").replace(/\\s+/g," ").trim() : ""; }
  function image(el){ return el ? (el.getAttribute("src") || el.getAttribute("data-src") || el.getAttribute("data-original") || "") : ""; }
  function itemFromCard(card){
    var a=card.matches("a[href]") ? card : card.querySelector("a[href*='/manga/']");
    if (!a) return null;
    var img=card.querySelector("img");
    var title=(img && img.getAttribute("alt")) || text(a) || a.getAttribute("title") || "";
    var latest=card.querySelector("a[href*='/chapter-']");
    return {title:title,url:abs(a.getAttribute("href")),cover:abs(image(img)),latestChapter:latest?text(latest):"",latestChapterUrl:latest?abs(latest.getAttribute("href")):"",contentType:"manga"};
  }
  function collectCards(d, root){
    var out=[], seen={}; root=root || d;
    Array.prototype.forEach.call(root.querySelectorAll("a.manga-poster[href], .manga-poster a[href*='/manga/']"),function(el){
      var card=el.matches("a")?el:el.closest(".manga-poster");
      var it=itemFromCard(card || el); if(it && it.url && !seen[it.url]){seen[it.url]=1;out.push(it);}
    });
    return out;
  }
  function sectionRoot(d, label){
    var headings=d.querySelectorAll("h2.cat-heading"), found=null;
    Array.prototype.some.call(headings,function(h){if(text(h).toLowerCase()===label.toLowerCase()){found=h;return true;}return false;});
    if(!found) throw new Error("لم يُعثر على قسم الصفحة الرئيسية: "+label);
    var node=found;
    while(node && String(node.tagName).toLowerCase()!=="section") node=node.parentElement;
    if(!node) throw new Error("تعذّر تحديد حاوية القسم: "+label);
    return node;
  }
  function homeUrlForSection(section, page){
    if(HOME_LABELS[section]) return BASE+"/home";
    var path=SECTION_URLS[section]; if(!path) throw new Error("قسم غير معروف");
    var url=BASE+path;
    if(page!=null && PAGINATED_SECTIONS[section]){
      var n=parseInt(page,10); if(!isFinite(n) || n<1) throw new Error("رقم الصفحة يجب أن يكون عددًا موجبًا");
      if(n>1) url += "?page="+n;
    } else if(page!=null && parseInt(page,10)!==1) {
      throw new Error("ترقيم الصفحات لم يُتحقق لهذا القسم");
    }
    return url;
  }
  function scrapeHome(input){
    try {
      var section=val(input,["section"],"");
      var url=val(input,["url","pageUrl"],section?homeUrlForSection(section,val(input,["page"],null)):BASE);
      var d=doc(url), root=null;
      if(HOME_LABELS[section]) root=sectionRoot(d,HOME_LABELS[section]);
      var data=collectCards(d,root);
      return ok({items:data,contentType:"manga",url:url,section:section||"home",page:val(input,["page"],1)});
    } catch(e){ return fail(e.message); }
  }
  function getHomeSections(){
    return HOME_SECTIONS.map(function(s){return {id:s.id,label:s.label,options:{section:s.options.section,page:s.options.page}};});
  }
  function scrapeSearch(input){
    try {
      var q=val(input,["query","keyword","search"],"");
      var url=val(input,["url","pageUrl"],BASE+"/search?keyword="+encodeURIComponent(q));
      var d=doc(url); return ok({items:collectCards(d),contentType:"manga",query:q,url:url});
    } catch(e){ return fail(e.message); }
  }
  function scrapeDetails(input){
    try {
      var url=val(input,["url","mangaUrl","seriesUrl"],""); if(!url) throw new Error("مطلوب رابط العمل");
      var d=doc(url), poster=d.querySelector(".anisc-poster .manga-poster-img"), title=text(d.querySelector(".manga-name-or")) || text(d.querySelector("h1"));
      var info=[]; Array.prototype.forEach.call(d.querySelectorAll(".anisc-info .item"),function(x){if(text(x))info.push(text(x));});
      var description=text(d.querySelector(".description"));
      var start=d.querySelector(".manga-buttons a[href*='/chapter-']");
      var chapters=[]; Array.prototype.forEach.call(d.querySelectorAll(".chapters-list-ul a.item-link[href*='/chapter-']"),function(a){chapters.push({title:text(a),url:abs(a.getAttribute("href"))});});
      return ok({title:title,url:abs(url),cover:abs(image(poster)),description:description,info:info,firstChapterUrl:start?abs(start.getAttribute("href")):"",chapters:chapters,contentType:"manga"});
    } catch(e){ return fail(e.message); }
  }
  function scrapeChapters(input){
    try {
      var url=val(input,["url","mangaUrl","seriesUrl"],""); if(!url) throw new Error("مطلوب رابط صفحة العمل");
      var d=doc(url), out=[];
      Array.prototype.forEach.call(d.querySelectorAll(".chapters-list-ul a.item-link[href*='/chapter-']"),function(a){out.push({title:text(a),url:abs(a.getAttribute("href"))});});
      return ok({chapters:out,contentType:"manga",seriesUrl:abs(url)});
    } catch(e){ return fail(e.message); }
  }
  function scrapePages(input){
    try {
      var url=val(input,["url","chapterUrl","pageUrl"],""); if(!url) throw new Error("مطلوب رابط الفصل");
      var d=doc(url), root=d.querySelector("#images-content"), imgs=root?root.querySelectorAll("img"):[];
      var pages=[]; Array.prototype.forEach.call(imgs,function(img){var src=image(img); if(src)pages.push({url:abs(src),contentType:"image"});});
      if(!pages.length) throw new Error("لم توجد صور صفحات في HTML العام؛ يبدو أن قارئ الفصل يُحمّل محتواه ديناميكيًا");
      return ok({pages:pages,contentType:"manga",chapterUrl:abs(url)});
    } catch(e){ return fail(e.message); }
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
