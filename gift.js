const sb = supabase.createClient("https://ixwaskiuamqphcxeokmk.supabase.co", "sb_publishable_6FTrHqaoI_-F4Rw2ZaKquQ_4UjXF_Bv");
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

/* زراير اختيار الصور من الموبايل */
function fileInput(id, label, many){
  const el = $(id);
  if(!el) return;
  el.type = "file"; el.accept = "image/*"; el.multiple = many;
  el.previousElementSibling.textContent = label;
}
fileInput("photofile", "صورة الشخص (هتبقى الخلفية)", false);
fileInput("img", "صور تانية (لحد 6، اختارهم مع بعض)", true);

make = async function(){
  const msg = $("msg").value, theme = $("theme").value;
  const res = $("result"), btn = $("go"), copy = $("copy");
  const stop = m => { res.textContent = m; res.scrollIntoView({block:"center"}); };
  if(!theme) return stop("اختار المناسبة من أول خانة فوق");
  if(!msg) return stop("اكتب الرسالة");
  if($("img").files.length > 6) return stop("اختار 6 صور بس");
  const spUrl = $("spot").value.trim(), sp = spotifyUri(spUrl);
  if(spUrl && !sp) return stop("لينك سبوتيفاي مش مظبوط");
  const ttUrl = $("tt").value.trim(), tt = tiktokId(ttUrl);
  if(ttUrl && !tt) return stop("لينك تيك توك مش مظبوط");
  btn.disabled = true; copy.style.display = "none";
  if($("linkbox")) $("linkbox").remove();
  try{
    res.textContent = "برفع الصور...";
    const person = $("photofile").files[0];
    const ph = person ? await upload(person) : "";
    const caps = $("caps").value.split("|").map(x=>x.trim());
    const im = [];
    for(const f of $("img").files) im.push({d: await upload(f), c: caps[im.length]||""});
    const data = {
      pn: $("person").value.trim(), ph, t: $("title").value, m: msg, im, s: sp,
      st: Number($("start").value)||0, tt, dt: $("date").value, sp: $("surp").value,
      sm: $("surpmsg").value, u: $("unlock").value
    };
    const id = newId();
    const { error } = await sb.from("gifts").insert({id, data});
    if(error) throw new Error("الهدية ماتحفظتش: " + error.message);
    const link = location.href.split("#")[0] + "#" + theme + "~" + id;
    res.textContent = "اللينك جاهز";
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

/* فتح اللينك القصير. اللينكات القديمة بتشتغل زي ما هي */
const openOld = openIt;
openIt = async function(){
  if(BLOB.length === 12){
    unlockVoice();
    const { data, error } = await sb.rpc("get_gift", {gid: BLOB});
    if(error || !data){ $("err").textContent = "مش قادر أجيب الهدية، جرب تاني"; return; }
    BLOB = b64(await pipe(new CompressionStream("gzip"), enc.encode(JSON.stringify(data))));
  }
  return openOld();
};
