const sb = supabase.createClient("https://ixwaskiuamqphcxeokmk.supabase.co", "sb_publishable_6FTrHqaoI_-F4Rw2ZaKquQ_4UjXF_Bv");
const SONG_SECONDS = 65;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");

/* تصغير الصورة ورفعها */
async function upload(file){
  const src = URL.createObjectURL(file);
  const im = new Image();
  await new Promise((ok, no)=>{ im.onload = ok; im.onerror = () => no(new Error("مش قادر أفتح الصورة " + file.name)); im.src = src; });
  const k = Math.min(1, 1400 / Math.max(im.width, im.height));
  const c = document.createElement("canvas");
  c.width = Math.round(im.width*k); c.height = Math.round(im.height*k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  URL.revokeObjectURL(src);
  const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", .82));
  const path = newId() + ".jpg";
  const { error } = await sb.storage.from("photos").upload(path, blob, {contentType:"image/jpeg"});
  if(error) throw new Error("الصورة ماترفعتش: " + error.message);
  return sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
}

function ytId(url){
  const m = (url||"").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}

/* زراير اختيار الصور */
function fileInput(id, label, many){
  const el = $(id);
  if(!el) return;
  el.type = "file"; el.accept = "image/*"; el.multiple = many;
  el.previousElementSibling.textContent = label;
}
fileInput("photofile", "صورة الشخص (هتبقى الخلفية)", false);
fileInput("img", "صور تانية (لحد 6، اختارهم مع بعض)", true);
if($("spot")){
  $("spot").previousElementSibling.textContent = "لينك أغنية (يوتيوب أحسن، بتشتغل دقيقة تقريباً)";
}

make = async function(){
  const msg = $("msg").value, theme = $("theme").value;
  const res = $("result"), btn = $("go"), copy = $("copy");
  const stop = m => { res.textContent = m; res.scrollIntoView({block:"center"}); };
  if(!theme) return stop("اختار المناسبة من أول خانة فوق");
  if(!msg) return stop("اكتب الرسالة");
  if($("img").files.length > 6) return stop("اختار 6 صور بس");
  const spUrl = $("spot").value.trim();
  const yt = ytId(spUrl), sp = yt ? "" : spotifyUri(spUrl);
  if(spUrl && !yt && !sp) return stop("لينك الأغنية مش مظبوط");
  const ttUrl = $("tt").value.trim(), tt = tiktokId(ttUrl);
  if(ttUrl && !tt) return stop("لينك تيك توك مش مظبوط");
  btn.disabled = true; copy.style.display = "none";
  if($("linkbox")) $("linkbox").remove();
  try{
    res.textContent = "برفع الصور...";
    const person = theme === "private" ? $("photofile").files[0] : null;
    const ph = person ? await upload(person) : "";
    const caps = $("caps").value.split("|").map(x=>x.trim());
    const im = [];
    for(const f of $("img").files) im.push({d: await upload(f), c: caps[im.length]||""});
    syncDates();
    const tl = $("tl").value.split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(a=>a[0]||a[1]).map(a=>({d:a[0], t:a[1]||""}));
    let data = {
      pn: $("person").value.trim(), ph, t: $("title").value, m: msg, im, s: sp, yt,
      st: Number($("start").value)||0, tt, dt: $("date").value, sp: $("surp").value,
      sm: $("surpmsg").value, u: $("unlock").value, tl
    };
    const pass = $("pass").value.trim();
    if(pass){
      const packed = await pipe(new CompressionStream("gzip"), enc.encode(JSON.stringify(data)));
      data = {z: b64(await lock(packed, pass))};
    }
    const id = newId();
    const { error } = await sb.from("gifts").insert({id, data});
    if(error) throw new Error("الهدية ماتحفظتش: " + error.message);
    const link = location.href.split("#")[0] + "#" + theme + "~" + id;
    res.textContent = pass ? "اللينك جاهز، وعليه باسورد" : "اللينك جاهز";
    const out = document.createElement("textarea");
    out.id = "linkbox"; out.className = "fi"; out.dir = "ltr"; out.rows = 3; out.readOnly = true; out.value = link;
    copy.after(out);
    copy.style.display = "block"; copy.textContent = "انسخ اللينك";
    copy.onclick = async () => {
      out.select();
      try{ await navigator.clipboard.writeText(link); }catch(e){ document.execCommand("copy"); }
      copy.textContent = "اتنسخ ✓";
    };
  }catch(e){
    res.textContent = "حصلت مشكلة: " + e.message;
  }
  btn.disabled = false;
};

/* فتح اللينك القصير، واللينكات القديمة لسه شغالة */
let giftLoad = null;
function loadGift(){
  if(BLOB.length !== 12) return Promise.resolve(true);
  if(!giftLoad) giftLoad = (async () => {
    try{
      const { data, error } = await sb.rpc("get_gift", {gid: BLOB});
      if(error || !data) throw new Error("no gift");
      BLOB = data.z || b64(await pipe(new CompressionStream("gzip"), enc.encode(JSON.stringify(data))));
      if(data.z && !$("pw")){
        const pw = document.createElement("input");
        pw.id = "pw"; pw.className = "fi"; pw.type = "password"; pw.placeholder = "اكتب الباسورد"; pw.style.textAlign = "center";
        pw.onkeydown = e => { if(e.key === "Enter") openIt(); };
        cover.querySelector(".front .fb").before(pw);
      }
      return true;
    }catch(e){
      giftLoad = null;
      $("err").textContent = "مش قادر أجيب الهدية، جرب تاني";
      return false;
    }
  })();
  return giftLoad;
}
const openOld = openIt;
openIt = async function(){
  unlockVoice();
  if(await loadGift()) return openOld();
};
if(location.hash.length > 1) loadGift();

/* أغنية يوتيوب: من الثانية اللي اخترتها */
const buildOld = build;
build = function(d){
  buildOld(d);
  if(!d.yt || !/^[A-Za-z0-9_-]{11}$/.test(d.yt)) return;
  const start = Math.max(0, d.st || 0);
  const box = mk("div", "embed");
  const f = document.createElement("iframe");
  f.src = "https://www.youtube.com/embed/" + d.yt + "?start=" + start + "&end=" + (start + SONG_SECONDS) + "&autoplay=1&playsinline=1&rel=0&modestbranding=1";
  f.allow = "autoplay; encrypted-media; fullscreen";
  f.style.height = "220px";
  box.append(f);
  const ref = (page.querySelector(".embed.tt") || {}).previousSibling || page.querySelector("button.fb");
  page.insertBefore(box, ref || null);
};

/* صوت أنثوي أبطأ وأنضف */
function pickBest(voices, lang){
  const tag = v => v.lang.toLowerCase().replace("_","-");
  const score = v => {
    const n = v.name.toLowerCase();
    let p = 0;
    if(/natural|neural|online/.test(n)) p += 6;
    if(/premium|enhanced/.test(n)) p += 5;
    if(/google/.test(n)) p += 3;
    if(tag(v) === lang.toLowerCase()) p += 2;
    if(/laila|hoda|salma|zariyah|samantha|ava|allison|serena|zira|aria|jenny|female|woman/.test(n)) p += 10;
    if(/majed|maged|shakir|hamed|tarik|david|mark|daniel|alex|\bmale\b|\bman\b/.test(n)) p -= 10;
    if(/compact|espeak|eloquence/.test(n)) p -= 6;
    return p;
  };
  return voices.filter(v => tag(v).startsWith(lang.slice(0,2))).sort((a,b) => score(b) - score(a))[0] || null;
}
sayName = async function(name){
  if(!name || !window.speechSynthesis) return;
  const ar = /[\u0600-\u06FF]/.test(name);
  const lang = ar ? "ar-EG" : "en-US";
  const v = pickBest(await loadVoices(), lang);
  const u = new SpeechSynthesisUtterance((ar ? "هالو، " : "Hello, ") + name);
  if(v){ u.voice = v; u.lang = v.lang; } else u.lang = lang;
  u.rate = .65; u.pitch = 1; u.volume = 1;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
};
