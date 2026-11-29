export { AgentQueue } from './agentQueue';

interface Env {
  ASSETS: Fetcher;
}

const previewAssets = [
  { id: "demo-font-1", name: "Demo-Cinematic-Font.ttf", kind: "other", category: "Fonts", size: 184320, contentType: "font/ttf", licenseStatus: "demo-only" },
  { id: "demo-font-2", name: "Demo-Telugu-Font.otf", kind: "other", category: "Fonts", size: 204800, contentType: "font/otf", licenseStatus: "demo-only" },
  { id: "demo-sfx-1", name: "Demo-Cinematic-Whoosh.wav", kind: "other", category: "Sound Effects", size: 512000, contentType: "audio/wav", licenseStatus: "demo-only" },
  { id: "demo-sfx-2", name: "Demo-Impact-Hit.wav", kind: "other", category: "Sound Effects", size: 384000, contentType: "audio/wav", licenseStatus: "demo-only" },
  { id: "demo-wedding-1", name: "Demo-Wedding-Project.zip", kind: "other", category: "Wedding", size: 1048576, contentType: "application/zip", licenseStatus: "demo-only" },
  { id: "demo-birthday-1", name: "Demo-Birthday-Frame.zip", kind: "other", category: "Birthday", size: 768000, contentType: "application/zip", licenseStatus: "demo-only" },
  { id: "demo-bgm-1", name: "Demo-Trailer-BGM.wav", kind: "other", category: "Trailer BGMs", size: 2097152, contentType: "audio/wav", licenseStatus: "demo-only" },
  { id: "demo-plugin-1", name: "Demo-Editing-Plugin.zip", kind: "other", category: "Plugins", size: 1572864, contentType: "application/zip", licenseStatus: "demo-only" },
  { id: "demo-image-1", name: "Demo-Poster-Image.png", kind: "other", category: "Images", size: 256000, contentType: "image/png", licenseStatus: "demo-only" },
  { id: "demo-video-1", name: "Demo-Trailer-Clip.mp4", kind: "other", category: "Videos", size: 3145728, contentType: "video/mp4", licenseStatus: "demo-only" },
];

function hasPreviewSession(request: Request): boolean {
  return request.headers.get("Cookie")?.split(";").some(part => part.trim() === "map132_preview_session=demo") ?? false;
}

const demoContent = {
  profile: {
    name: "MAP132 DIGITALS",
    headline: "Your Creativity. Our Identity.",
    intro: "Cinematic Video Editing Portfolio · Stories shaped with rhythm, colour, motion and sound.",
    about: "A demo preview of the MAP132 DIGITALS creative portfolio. All projects shown here are sample visual placeholders, not client work.",
    location: "India",
    seasonalEffect: "none",
    whatsapp: "",
    instagram: "",
    youtube: "https://youtube.com/@map132digitals",
    email: "",
    facebook: "",
    telegram: "",
    linkedin: "",
  },
  skills: ["Cinematic Editing", "Colour Grading", "Motion Graphics", "Sound Design", "Storytelling"],
  logoPath: "",
  logoUrl: "/resources/Logo.webp",
  resources: [],
  items: [
    {
      id: "preview-cinematic",
      title: "The Final Frame",
      category: "Cinematic Trailers",
      description: "A cinematic mood study for trailers, teasers and dramatic storytelling.",
      kind: "image",
      mediaUrl: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=80",
      source: "other",
    },
    {
      id: "preview-wedding",
      title: "Forever in Frame",
      category: "Wedding / B’Day",
      description: "An elegant sample direction for wedding highlights and birthday films.",
      kind: "image",
      mediaUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80",
      source: "other",
    },
    {
      id: "preview-advertising",
      title: "Built to Be Seen",
      category: "Advertisements",
      description: "A polished commercial moodboard for product showcases and brand campaigns.",
      kind: "image",
      mediaUrl: "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1000&q=80",
      source: "other",
    },
    {
      id: "preview-ai",
      title: "Future in Motion",
      category: "AI Services",
      description: "A futuristic visual direction for AI-assisted scenes and experimental edits.",
      kind: "image",
      mediaUrl: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1000&q=80",
      source: "other",
    },
    {
      id: "preview-reels",
      title: "Make It Move",
      category: "Insta Reels",
      description: "A punchy short-form direction for vertical social videos and quick hooks.",
      kind: "image",
      mediaUrl: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=80",
      source: "other",
    },
    {
      id: "preview-youtube",
      title: "Beyond the Cut",
      category: "YouTube Related",
      description: "A creator-focused sample concept for videos, podcasts and channel edits.",
      kind: "image",
      mediaUrl: "https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1000&q=80",
      source: "other",
    },
  ],
};

const shell = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#080b12">
<title>MAP132 DIGITALS · Development Preview</title>
<style>
:root{color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;background:#080b12;color:#f5f2eb}
*{box-sizing:border-box}body{margin:0;min-width:320px;background:radial-gradient(ellipse at 12% 0%,#1b2940 0,transparent 42%),#080b12}
.top{position:sticky;top:0;z-index:5;border-bottom:1px solid #ffffff18;background:#0b101beF;backdrop-filter:blur(18px)}
.notice{padding:8px 16px;text-align:center;background:#ffcb78;color:#17120a;font-size:11px;font-weight:850;letter-spacing:.11em}
.head{max-width:1500px;margin:auto;padding:15px 24px;display:flex;align-items:center;justify-content:space-between;gap:18px}
.brand{display:flex;align-items:center;gap:12px;min-width:0}.brand img{width:46px;height:46px;object-fit:contain}.brand b{display:block;font-size:14px;letter-spacing:.16em}.brand small{display:block;margin-top:4px;color:#aebbd0;font-size:10px;letter-spacing:.08em}
.status{display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid #ffffff24;border-radius:999px;color:#c9d5e7;font-size:11px;white-space:nowrap}.dot{width:7px;height:7px;border-radius:50%;background:#69d6a4;box-shadow:0 0 12px #69d6a4}
main{max-width:1500px;margin:auto;padding:22px 24px 26px}.intro{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:17px}.eyebrow{color:#ffcb78;font-size:10px;font-weight:800;letter-spacing:.18em;text-transform:uppercase}.intro h1{margin:7px 0 5px;font-size:clamp(22px,3vw,32px);letter-spacing:-.04em}.intro p{margin:0;color:#aab6c8;font-size:13px;line-height:1.5}.controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.controls span{margin-right:5px;color:#91a0b6;font-size:11px}.controls button{border:1px solid #ffffff25;background:#111a29;color:#dce5f2;padding:9px 13px;border-radius:9px;font-size:11px;font-weight:750;cursor:pointer}.controls button[aria-pressed=true]{background:#ffcb78;border-color:#ffcb78;color:#17120a}.frame-wrap{min-height:520px;height:calc(100vh - 225px);max-height:1000px;overflow:hidden;border:1px solid #ffffff26;border-radius:16px;background:#151b25;box-shadow:0 24px 80px #0008;padding:12px;display:flex;justify-content:center;align-items:stretch}.frame{width:100%;height:100%;border:1px solid #ffffff2a;border-radius:8px;background:#101113;transition:width .25s ease;flex:0 0 auto}.frame.mobile{width:390px;max-width:100%;border-radius:28px;border:7px solid #222c3b}.frame.tablet{width:768px;max-width:100%;border-radius:18px;border:6px solid #222c3b}.foot{display:flex;justify-content:space-between;gap:12px;margin-top:11px;color:#8190a5;font-size:10px;line-height:1.5}.foot strong{color:#ffcb78;font-weight:700}
@media(max-width:700px){.head{padding:12px 14px}.brand img{width:38px;height:38px}.brand b{font-size:11px}.brand small{font-size:9px}.status{font-size:9px;padding:7px 9px}main{padding:18px 12px}.intro{display:block}.controls{margin-top:14px}.frame-wrap{height:calc(100vh - 255px);min-height:460px;padding:7px;border-radius:12px}.foot{display:block}.foot span{display:block;margin-top:4px}}

/* Preview annotation workspace */
.annotation-tools{position:sticky;top:0;z-index:20;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:start;margin:0 0 14px;padding:15px;border:1px solid #ffcb7880;border-radius:12px;background:#101827f5;box-shadow:0 8px 28px #0009;backdrop-filter:blur(14px)}
.annotation-tools h2{margin:0 0 5px;font-size:13px;color:#ffcb78}.annotation-tools p{margin:0;color:#aab6c8;font-size:11px;line-height:1.5}
.annotation-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.annotation-actions button,.annotation-tools select,.annotation-tools input{border:1px solid #ffffff2a;background:#0b101b;color:#edf2fa;padding:9px 11px;border-radius:8px;font-size:11px;min-height:36px}
.annotation-actions button.primary{background:#ffcb78;color:#17120a;border-color:#ffcb78;font-weight:800}
.annotation-actions button[aria-pressed=true]{border-color:#ffcb78;color:#ffcb78;box-shadow:0 0 0 1px #ffcb7833}
.annotation-note{width:min(100%,330px)}.annotation-list{grid-column:1/-1;display:flex;gap:7px;flex-wrap:wrap}
.annotation-item{display:flex;gap:8px;align-items:center;max-width:100%;padding:7px 9px;border:1px solid #ffffff1d;border-radius:8px;background:#0b101b;color:#dbe4f2;font-size:10px}
.annotation-item span{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.annotation-item button{border:0;background:transparent;color:#ffcb78;padding:2px 4px;cursor:pointer}
.annotation-status{grid-column:1/-1;color:#ffcb78;font-size:10px;min-height:13px}
@media(max-width:700px){.annotation-tools{grid-template-columns:1fr;padding:11px}.annotation-actions{gap:6px}.annotation-actions button,.annotation-tools select,.annotation-tools input{font-size:10px;padding:8px}.annotation-list{gap:5px}}
#map132-preview-bug-launcher{position:fixed;right:20px;bottom:20px;z-index:2147483647!important;display:flex!important;visibility:visible!important;opacity:1!important;align-items:center;gap:8px;padding:12px 16px;border:2px solid #ffcb78;border-radius:999px;background:#111827;color:#ffcb78;box-shadow:0 8px 30px #000d,0 0 0 4px #ffcb7833;font:900 13px/1.2 Arial,sans-serif;cursor:pointer}
#map132-preview-bug-launcher:before{content:'🐞';font-size:15px}
#map132-preview-bug-launcher:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media(max-width:600px){#map132-preview-bug-launcher{right:14px;bottom:16px;padding:11px 14px;font-size:12px}}
</style>
</head>
<body>
<header class="top">
  <div class="notice">MAP132 DIGITALS · DEVELOPMENT PREVIEW · NOT THE LIVE WEBSITE</div>
  <div class="head">
    <div class="brand"><img src="/resources/Logo.webp" alt="MAP132 DIGITALS"><div><b>MAP132 DIGITALS</b><small>YOUR CREATIVITY. OUR IDENTITY.</small></div></div>
    <div class="status"><i class="dot"></i> Isolated · Demo data · Read-only</div>
  </div>
</header>
<main>
  <section class="intro">
    <div><div class="eyebrow">Latest approved preview build · Isolated from production</div><h1>Cinematic Video Editing Portfolio</h1><p>Review the website at desktop, tablet and mobile sizes before any production change.</p></div>
    <div class="controls" role="group" aria-label="Preview viewport size"><span>VIEW AS</span><button type="button" data-mode="desktop" aria-pressed="true">Desktop</button><button type="button" data-mode="tablet" aria-pressed="false">Tablet</button><button type="button" data-mode="mobile" aria-pressed="false">Mobile</button></div>
  </section>

  <section class="annotation-tools" aria-label="Preview bug annotation tools">
    <div><h2>🛠 MARK A BUG · CLICK THE PREVIEW</h2><p>1. Choose Circle / Arrow / Highlight / Number. 2. Enter a short note. 3. Press <b>＋ START MARKING</b>, then click the problem inside the website below. 4. Press <b>CREATE BUG REPORT</b> to prepare your report.</p></div>
    <div class="annotation-actions">
      <select id="annotation-shape" aria-label="Marker shape"><option value="pin">Number marker</option><option value="circle">Circle</option><option value="arrow">Arrow</option><option value="highlight">Highlight area</option></select>
      <input id="annotation-note" class="annotation-note" maxlength="240" placeholder="What is wrong here?" aria-label="Bug comment">
      <button type="button" id="annotation-start" class="primary" aria-pressed="false">＋ START MARKING</button>
      <button type="button" id="annotation-clear">Clear all</button>
      <button type="button" id="annotation-report" class="primary">Create bug report ↗</button>
    </div>
    <div id="annotation-list" class="annotation-list" aria-live="polite"></div>
    <div id="annotation-status" class="annotation-status" role="status">No markers yet. Mark the exact page element that needs fixing.</div>
  </section>
  <section class="frame-wrap" aria-label="Website preview"><iframe class="frame" id="site-preview" title="MAP132 DIGITALS website preview" src="/__map132_site_preview__/" allow="autoplay; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></section>
  <div class="foot"><span><strong>DEMO ONLY:</strong> sample projects and placeholder visuals are used. Your actual Drive files and private portfolio data are not loaded.</span><span>Changes here do not publish to the live website.</span></div>
</main>
<button type="button" id="map132-preview-bug-launcher" aria-label="Mark a bug in this preview">Mark a bug</button>
<script>
const frame=document.getElementById('site-preview');
document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
  const mode=button.dataset.mode;
  frame.className='frame'+(mode==='desktop'?'':' '+mode);
  document.querySelectorAll('[data-mode]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
}));
(()=>{
  const start=document.getElementById('annotation-start'),shape=document.getElementById('annotation-shape');
  const note=document.getElementById('annotation-note'),list=document.getElementById('annotation-list');
  const status=document.getElementById('annotation-status'),clear=document.getElementById('annotation-clear');
  const report=document.getElementById('annotation-report');
  const launcher=document.getElementById('map132-preview-bug-launcher');
  const storageKey='map132-preview-annotations-v1:'+location.pathname;
  let annotations=[];let active=false;let frameDoc=null;
  try{annotations=JSON.parse(localStorage.getItem(storageKey)||'[]');if(!Array.isArray(annotations))annotations=[];}catch{annotations=[];}
  const say=value=>{status.textContent=value;};
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(annotations));}catch{say('Browser storage is full; create the report before closing this preview.');}};
  const selectorFor=el=>{
    if(!el||el.nodeType!==1)return 'unknown';
    const tag=el.tagName.toLowerCase();
    if(el.id)return tag+'#'+el.id;
    const classes=typeof el.className==='string'?el.className.trim().split(/\s+/).filter(Boolean).slice(0,2):[];
    return tag+(classes.length?'.'+classes.join('.'):'');
  };
  const removeVisuals=()=>{
    if(!frameDoc)return;
    frameDoc.querySelectorAll('[data-map132-annotation]').forEach(el=>el.remove());
  };
  const renderVisuals=()=>{
    if(!frameDoc||!frameDoc.body)return;
    removeVisuals();
    annotations.forEach((item,index)=>{
      const el=frameDoc.createElement('div');el.dataset.map132Annotation='true';
      const x=item.x*frameDoc.documentElement.scrollWidth,y=item.y*frameDoc.documentElement.scrollHeight;
      el.style.cssText='position:absolute;z-index:2147483646;pointer-events:none;box-sizing:border-box;';
      if(item.shape==='highlight'){
        el.style.left=(item.left*frameDoc.documentElement.scrollWidth)+'px';
        el.style.top=(item.top*frameDoc.documentElement.scrollHeight)+'px';
        el.style.width=Math.max(22,item.width*frameDoc.documentElement.scrollWidth)+'px';
        el.style.height=Math.max(22,item.height*frameDoc.documentElement.scrollHeight)+'px';
        el.style.border='3px solid #ffcb78';el.style.background='#ffcb7822';el.style.borderRadius='6px';
      }else if(item.shape==='circle'){
        el.style.left=(x-18)+'px';el.style.top=(y-18)+'px';el.style.width='36px';el.style.height='36px';
        el.style.border='3px solid #ff4f67';el.style.borderRadius='50%';el.style.boxShadow='0 0 0 3px #080b12';
      }else{
        el.textContent=item.shape==='arrow'?'➤':String(index+1);
        el.style.left=(x-15)+'px';el.style.top=(y-15)+'px';el.style.width='30px';el.style.height='30px';
        el.style.display='grid';el.style.placeItems='center';el.style.borderRadius='50%';
        el.style.background=item.shape==='arrow'?'#ff4f67':'#ffcb78';el.style.color='#111';
        el.style.font='900 15px Arial';el.style.boxShadow='0 2px 9px #0009';
        if(item.shape==='arrow')el.style.transform='rotate(-35deg)';
      }
      frameDoc.body.appendChild(el);
      if(item.shape==='highlight'){
        const tag=frameDoc.createElement('span');tag.dataset.map132Annotation='true';tag.textContent=String(index+1);
        tag.style.cssText='position:absolute;z-index:2147483647;left:'+(item.left*frameDoc.documentElement.scrollWidth)+'px;top:'+(item.top*frameDoc.documentElement.scrollHeight-20)+'px;background:#ffcb78;color:#111;border-radius:50%;width:20px;height:20px;display:grid;place-items:center;font:800 11px Arial;pointer-events:none';
        frameDoc.body.appendChild(tag);
      }
    });
  };
  const renderList=()=>{
    list.replaceChildren();
    annotations.forEach((item,index)=>{
      const row=document.createElement('div');row.className='annotation-item';
      const label=document.createElement('span');label.textContent=(index+1)+'. '+item.note;
      const del=document.createElement('button');del.type='button';del.textContent='×';del.setAttribute('aria-label','Remove marker '+(index+1));
      del.addEventListener('click',()=>{annotations.splice(index,1);save();renderList();renderVisuals();say('Marker removed.');});
      row.append(label,del);list.appendChild(row);
    });
    if(!annotations.length)list.textContent='No bug markers added yet.';
  };
  const connectFrame=()=>{
    try{
      frameDoc=frame.contentDocument;
      if(!frameDoc||!frameDoc.body)throw new Error('Preview document not ready');
      frameDoc.addEventListener('map132-preview-start-marking',()=>{
        active=true;start.setAttribute('aria-pressed','true');start.textContent='Tap an element…';
        frameDoc.body.style.cursor='crosshair';say('Bug marking is ON. Tap the exact problem area in the website.');
      });
      frameDoc.addEventListener('click',event=>{
        if(!active)return;
        const target=event.target instanceof frameDoc.defaultView.Element?event.target:null;
        if(!target)return;
        event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
        const rect=target.getBoundingClientRect(),doc=frameDoc.documentElement;
        const x=event.clientX+frameDoc.defaultView.scrollX,y=event.clientY+frameDoc.defaultView.scrollY;
        const item={shape:shape.value,note:note.value.trim()||'Please inspect this element',selector:selectorFor(target),
          page:frameDoc.location.pathname,viewport:frameDoc.defaultView.innerWidth+'×'+frameDoc.defaultView.innerHeight,
          x:x/Math.max(1,doc.scrollWidth),y:y/Math.max(1,doc.scrollHeight),
          left:(rect.left+frameDoc.defaultView.scrollX)/Math.max(1,doc.scrollWidth),
          top:(rect.top+frameDoc.defaultView.scrollY)/Math.max(1,doc.scrollHeight),
          width:rect.width/Math.max(1,doc.scrollWidth),height:rect.height/Math.max(1,doc.scrollHeight)};
        annotations.push(item);save();renderList();renderVisuals();note.value='';
        active=false;start.setAttribute('aria-pressed','false');start.textContent='＋ Mark area';
        frameDoc.body.style.cursor='';say('Marker '+annotations.length+' saved. Add another marker or create the report.');
      },true);
      renderVisuals();say(annotations.length+' saved marker(s) restored for this preview.');
    }catch{say('Preview is still loading. Wait for the website to appear, then try again.');}
  };
  frame.addEventListener('load',connectFrame);
  launcher.addEventListener('click',()=>{start.click();document.querySelector('.annotation-tools').scrollIntoView({behavior:'smooth',block:'center'});});
  start.addEventListener('click',()=>{
    if(!frameDoc){connectFrame();if(!frameDoc)return;}
    active=!active;start.setAttribute('aria-pressed',String(active));
    start.textContent=active?'Tap an element…':'＋ Mark area';
    frameDoc.body.style.cursor=active?'crosshair':'';
    say(active?'Tap the exact problem area inside the website preview.':'Marking paused.');
  });
  clear.addEventListener('click',()=>{
    if(!annotations.length)return;
    if(!confirm('Remove all bug markers for this preview?'))return;
    annotations=[];save();renderList();renderVisuals();say('All markers cleared.');
  });
  report.addEventListener('click',()=>{
    if(!annotations.length){say('Add at least one marker before creating a report.');return;}
    const body=[
      'MAP132 DIGITALS — Isolated Preview Bug Report','',
      'Preview URL: '+frame.src,'Viewport mode: '+(frame.classList.contains('mobile')?'Mobile':frame.classList.contains('tablet')?'Tablet':'Desktop'),
      'Reported at: '+new Date().toISOString(),'',
      ...annotations.map((item,index)=>[
        'BUG '+(index+1)+' — '+item.shape.toUpperCase(),
        'Comment: '+item.note,'Page: '+item.page,'Element: '+item.selector,
        'Viewport: '+item.viewport,'Position: '+Math.round(item.x*100)+'% × '+Math.round(item.y*100)+'%',
        ''
      ].join('\n'))
    ].join('\n');
    const title='MAP132 preview bug report ('+annotations.length+' marker'+(annotations.length===1?'':'s')+')';
    const url='https://github.com/GongadiAnjiprasad/MAP132-DIGITALS/issues/new?title='+encodeURIComponent(title)+'&body='+encodeURIComponent(body);
    if(url.length>7500){say('Report is too large. Remove a few markers and try again.');return;}
    window.open(url,'_blank','noopener');
    say('GitHub issue form opened with all marker comments. Review it and press Submit on GitHub to send the report.');
  });
  renderList();
})();
</script>
</body>
</html>`;

const previewBanner = `
  <div role="status" aria-label="Preview environment"
    style="position:sticky;top:0;z-index:2147483000;padding:8px 12px;text-align:center;
    background:#ffcb78;color:#17120a;font:800 11px/1.4 Arial,sans-serif;
    letter-spacing:.08em;box-shadow:0 2px 12px #0003">
    MAP132 DIGITALS · DEMO PREVIEW · NOT THE LIVE WEBSITE
  </div>`;

function blockedResponse(): Response {
  return Response.json(
    { error: "Preview mode: this action is disabled.", mode: "demo-only", readOnly: true },
    { status: 503, headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "isolated" } },
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/portfolio" && request.method === "GET") {
      return Response.json(
        { content: demoContent },
        { headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "demo-data" } },
      );
    }
    if (url.pathname === "/api/reviews" && request.method === "GET") {
      // Only read the production endpoint's already-public, consent-approved reviews.
      // The preview has no KV binding and cannot read private feedback or mutate records.
      try {
        const upstream = await fetch("https://map132-digitals.anji-gongadi.workers.dev/api/reviews", {
          method: "GET",
          headers: { "Accept": "application/json" },
        });
        if (!upstream.ok) throw new Error("Public reviews endpoint unavailable");
        const payload = await upstream.json() as { reviews?: unknown };
        return Response.json(
          { reviews: Array.isArray(payload.reviews) ? payload.reviews : [] },
          { headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "public-reviews-readonly" } },
        );
      } catch {
        return Response.json(
          { reviews: [], previewReviewsUnavailable: true },
          { headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "public-reviews-unavailable" } },
        );
      }
    }
    // Demo-only workspace authentication and sample assets. This never reads
    // production sessions, Google Drive, KV, or private portfolio data.
    if (url.pathname === "/api/admin/session" && request.method === "GET") {
      return Response.json({ authenticated: hasPreviewSession(request), preview: true, demo: true }, { headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname === "/api/admin/login" && request.method === "POST") {
      const body = await request.json().catch(() => ({})) as { password?: string };
      if (body.password !== "preview") return Response.json({ error: "Demo preview password is incorrect. Use the demo password shown above." }, { status: 401 });
      return Response.json({ authenticated: true, preview: true, demo: true }, {
        headers: { "Set-Cookie": "map132_preview_session=demo; Path=/; HttpOnly; Secure; SameSite=Lax", "Cache-Control": "no-store" },
      });
    }
    if (url.pathname === "/api/admin/logout" && request.method === "POST") {
      return Response.json({ ok: true, preview: true }, {
        headers: { "Set-Cookie": "map132_preview_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0", "Cache-Control": "no-store" },
      });
    }
    if (url.pathname === "/api/my-drive/session" && request.method === "GET") {
      if (!hasPreviewSession(request)) return Response.json({ error: "Demo login required." }, { status: 401 });
      return Response.json({ connected: true, demo: true, readOnly: true }, { headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname === "/api/my-drive/assets" && request.method === "GET") {
      if (!hasPreviewSession(request)) return Response.json({ error: "Demo login required." }, { status: 401 });
      const category = url.searchParams.get("category");
      const allowed = ["Sound Effects", "Wedding", "Birthday", "Trailer BGMs", "Plugins", "Fonts", "Images", "Videos", "Other"];
      if (!category || !allowed.includes(category)) return Response.json({ error: "Choose a valid demo category." }, { status: 400 });
      const assets = previewAssets.filter(asset => asset.category === category);
      return Response.json({ assets, cursor: null, preview: true, demo: true }, { headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname.startsWith("/api/my-drive/assets/") && request.method === "GET") {
      if (!hasPreviewSession(request)) return Response.json({ error: "Demo login required." }, { status: 401 });
      const match = url.pathname.match(/^\/api\/my-drive\/assets\/([^/]+)\/(preview|download)$/);
      const asset = match ? previewAssets.find(item => item.id === decodeURIComponent(match[1])) : null;
      if (!asset) return Response.json({ error: "Demo resource not found." }, { status: 404 });
      return new Response("MAP132 DIGITALS demo resource. This is sample content only.", {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": 'attachment; filename="' + asset.name + '"', "Cache-Control": "no-store" },
      });
    }
    if (url.pathname === "/api/_workspace-preview" && request.method === "GET") {
      // UI-only access marker for the isolated preview. No production session or data is exposed.
      return Response.json(
        { preview: true, authenticated: false, readOnly: true },
        { headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "isolated-ui-only" } },
      );
    }

    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/media/")) {
      return blockedResponse();
    }

    if (url.pathname === "/" && request.method === "GET") {
      return new Response(shell, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-MAP132-Preview": "isolated",
        },
      });
    }

    const assetUrl = new URL(url);
    const isEmbeddedSite = url.pathname === "/__map132_site_preview__/" || url.pathname === "/__map132_site_preview__";
    if (isEmbeddedSite) assetUrl.pathname = "/index.html";
    const assetRequest = new Request(assetUrl.toString(), request);
    const response = await env.ASSETS.fetch(assetRequest);
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) return response;

    const rewriter = new HTMLRewriter();
    if (isEmbeddedSite) {
      rewriter.on("head", {
        element(element) {
          element.append(`<style>
            /* Preview-only bug marker launcher: keep it visible beside the site's floating F control. */
            #map132-preview-bug-launcher{position:fixed!important;right:20px!important;bottom:20px!important;z-index:2147483647!important;display:flex!important;visibility:visible!important;opacity:1!important;align-items:center!important;gap:8px!important;padding:12px 16px!important;border:2px solid #ffcb78!important;border-radius:999px!important;background:#111827!important;color:#ffcb78!important;box-shadow:0 8px 30px #000d,0 0 0 4px #ffcb7833!important;font:900 13px/1.2 Arial,sans-serif!important;letter-spacing:.02em!important;cursor:pointer!important}
            #map132-preview-bug-launcher:before{content:"🐞";font-size:15px}
            #map132-preview-bug-launcher:focus-visible{outline:3px solid #fff!important;outline-offset:3px!important}
            @media(max-width:600px){#map132-preview-bug-launcher{right:14px!important;bottom:16px!important;padding:11px 14px!important;font-size:12px!important}}
            /* Preview-only normal document flow: avoid layers covering text while scrolling. */
            html { scroll-behavior: auto !important; scroll-padding-top: 12px !important; }
            html, body { overflow-x: hidden !important; overflow-y: auto !important; height: auto !important; }
            #root, .site { height: auto !important; min-height: 0 !important; overflow: visible !important; }
            .nav { position: relative !important; top: auto !important; z-index: 2 !important; }
            .website-intro, .royal-intro { display: none !important; pointer-events: none !important; }
            /* Keep the site's own hash-based page routing intact. The previous
               preview override forced every section visible, stacking page views
               and making the selected Work content appear to overlap on scroll. */
            .site { overflow: visible !important; }
            .site main > section:target { animation: none !important; transform: none !important; }
            [id], section { scroll-margin-top: 12px !important; }
          </style>`, { html: true });
        },
      });
      rewriter.on("body", {
        element(element) {
          element.append(`<button id="map132-preview-bug-launcher" type="button" aria-label="Mark a bug in this preview">Mark a bug</button>
            <script>
              (function(){
                var button=document.getElementById('map132-preview-bug-launcher');
                if(button)button.addEventListener('click',function(){
                  document.dispatchEvent(new CustomEvent('map132-preview-start-marking'));
                });
              })();
            </script>`, { html: true });
        },
      });
    } else {
      rewriter.on("body", {
        element(element) {
          element.prepend(previewBanner, { html: true });
        },
      });
    }
    return rewriter.transform(response);
  },
};
