export { AgentQueue } from './agentQueue';

interface Env {
  ASSETS: Fetcher;
  AI?: Ai;
  AGENT_QUEUE?: DurableObjectNamespace;
  AGENT_AI_ENABLED?: string;
  AGENT_PREVIEW_VERIFY_TOKEN?: string;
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
    about: "A read-only preview of the original MAP132 DIGITALS public portfolio.",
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
.agent-proof{margin:0 0 17px;padding:15px 17px;border:1px solid #69d6a455;border-radius:13px;background:linear-gradient(120deg,#10241f,#101827 70%);box-shadow:0 10px 30px #0003}
.agent-proof-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
.agent-proof h2{margin:0;color:#eaf7ef;font-size:14px;letter-spacing:.01em}.agent-proof small{display:block;margin-top:4px;color:#aab6c8;font-size:10px}
.agent-proof button{border:1px solid #69d6a477;background:#132b24;color:#bdf5d5;padding:8px 11px;border-radius:8px;font-size:10px;font-weight:800;cursor:pointer}
.agent-proof-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.agent-proof-cell{padding:10px 11px;border:1px solid #ffffff18;border-radius:9px;background:#08120f88;min-width:0}
.agent-proof-cell span{display:block;color:#8fa99b;font-size:9px;letter-spacing:.1em;text-transform:uppercase}
.agent-proof-cell b{display:block;margin-top:5px;color:#d8f7e5;font-size:12px;overflow-wrap:anywhere}
.agent-proof-result{margin:10px 0 0;padding:10px 12px;border-radius:8px;background:#08120f88;color:#bde9cf;font-size:11px;line-height:1.5;overflow-wrap:anywhere}
.agent-proof-meta{margin-top:8px;color:#90a99b;font-size:9px;line-height:1.5}
@media(max-width:700px){.agent-proof{padding:12px}.agent-proof-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.agent-proof h2{font-size:12px}.agent-proof-head{align-items:flex-start}}

@media(max-width:700px){.head{padding:12px 14px}.brand img{width:38px;height:38px}.brand b{font-size:11px}.brand small{font-size:9px}.status{font-size:9px;padding:7px 9px}main{padding:18px 12px}.intro{display:block}.controls{margin-top:14px}.frame-wrap{height:calc(100vh - 255px);min-height:460px;padding:7px;border-radius:12px}.foot{display:block}.foot span{display:block;margin-top:4px}}

/* Preview annotation workspace */
.annotation-tools{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:start;margin:0 0 14px;padding:13px;border:1px solid #ffffff24;border-radius:12px;background:#101827}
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
</style>
</head>
<body>
<header class="top">
  <div class="notice">MAP132 DIGITALS · DEVELOPMENT PREVIEW · NOT THE LIVE WEBSITE</div>
  <div class="head">
    <div class="brand"><img src="/resources/Logo.webp" alt="MAP132 DIGITALS"><div><b>MAP132 DIGITALS</b><small>YOUR CREATIVITY. OUR IDENTITY.</small></div></div>
    <div class="status"><i class="dot"></i> Isolated · Original public data · Read-only</div>
  </div>
</header>
<main>
  <section class="agent-proof" aria-label="Live AI agents verification">
    <div class="agent-proof-head">
      <div><h2>MAP132 AGENTS · RUNTIME STATUS</h2><small>Workers AI binding + isolated Durable Object queue · read-only · no inference triggered</small></div>
      <button type="button" id="agent-refresh">↻ Refresh status</button>
    </div>
    <div class="agent-proof-grid">
      <div class="agent-proof-cell"><span>Runtime</span><b id="agent-runtime">Checking…</b></div>
      <div class="agent-proof-cell"><span>AI model</span><b id="agent-model">—</b></div>
      <div class="agent-proof-cell"><span>Last task</span><b id="agent-task-status">Checking…</b></div>
      <div class="agent-proof-cell"><span>Tasks completed</span><b id="agent-task-count">—</b></div>
    </div>
    <p class="agent-proof-result" id="agent-task-output" aria-live="polite">Checking the isolated agent queue…</p>
    <div class="agent-proof-meta" id="agent-proof-meta">This panel does not connect to production data or allow public task submission.</div>
  </section>
  <section class="intro">
    <div><div class="eyebrow">Latest approved preview build · Isolated from production</div><h1>Cinematic Video Editing Portfolio</h1><p>Review the website at desktop, tablet and mobile sizes before any production change.</p></div>
    <div class="controls" role="group" aria-label="Preview viewport size"><span>VIEW AS</span><button type="button" data-mode="desktop" aria-pressed="true">Desktop</button><button type="button" data-mode="tablet" aria-pressed="false">Tablet</button><button type="button" data-mode="mobile" aria-pressed="false">Mobile</button></div>
  </section>

  <section class="annotation-tools" aria-label="Preview bug annotation tools">
    <div><h2>BUG MARKING · REVIEW MODE</h2><p>Choose a marker shape, enter a note, then tap the exact element inside the preview. Markers stay visible while you review.</p></div>
    <div class="annotation-actions">
      <select id="annotation-shape" aria-label="Marker shape"><option value="pin">Number marker</option><option value="circle">Circle</option><option value="arrow">Arrow</option><option value="highlight">Highlight area</option></select>
      <input id="annotation-note" class="annotation-note" maxlength="240" placeholder="What is wrong here?" aria-label="Bug comment">
      <button type="button" id="annotation-start" class="primary" aria-pressed="false">＋ Mark area</button>
      <button type="button" id="annotation-clear">Clear all</button>
      <button type="button" id="annotation-report" class="primary">Create bug report ↗</button>
    </div>
    <div id="annotation-list" class="annotation-list" aria-live="polite"></div>
    <div id="annotation-status" class="annotation-status" role="status">No markers yet. Mark the exact page element that needs fixing.</div>
  </section>
  <section class="frame-wrap" aria-label="Website preview"><iframe class="frame" id="site-preview" title="MAP132 DIGITALS website preview" src="/__map132_site_preview__/" allow="autoplay; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></section>
  <div class="foot"><span><strong>ORIGINAL PUBLIC DATA:</strong> published portfolio items and media are read from the live public website. Admin, private Drive management and all write actions remain disabled.</span><span>Changes here do not publish to the live website.</span></div>
</main>
<script>
const frame=document.getElementById('site-preview');
const agentRefresh=document.getElementById('agent-refresh');
let agentStatusRetryCount=0;
async function refreshAgentProof(){
  const runtime=document.getElementById('agent-runtime'),model=document.getElementById('agent-model');
  const taskStatus=document.getElementById('agent-task-status'),taskCount=document.getElementById('agent-task-count');
  const output=document.getElementById('agent-task-output'),meta=document.getElementById('agent-proof-meta');
  if(agentRefresh)agentRefresh.disabled=true;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  try{
    const response=await fetch('/api/agents/status?ts='+Date.now(),{cache:'no-store',signal:controller.signal});
    const data=await response.json();
    if(!response.ok)throw new Error(data.reason||'Agent status unavailable (HTTP '+response.status+')');
    agentStatusRetryCount=0;
    const enabled=data.enabled===true,apiAvailable=data.statusApiAvailable===true;
    runtime.textContent=enabled?'CONFIGURED · IDLE':(apiAvailable?'AI PAUSED · QUEUE ONLINE':'STATUS UNAVAILABLE');
    model.textContent=enabled?(data.model||'Cloudflare Workers AI'):'Inference paused';
    const counts=data.counts||{},completed=Number(counts.completed||0);
    taskCount.textContent=String(completed);
    taskStatus.textContent=data.lastTask?.status?.toUpperCase()||(apiAvailable?'NO TASK':'UNAVAILABLE');
    output.textContent=data.lastTask?.output
      ? 'Latest task output: '+data.lastTask.output
      : data.lastTask?.error ? 'Latest task error: '+data.lastTask.error
      : apiAvailable&&!enabled ? 'Queue status and task history are reachable. AI inference is intentionally paused in this isolated preview.'
      : enabled ? 'Runtime configured. No live inference has been run.'
      : (data.reason||'Agent status could not be confirmed.');
    meta.textContent='Queue counts: '+Object.entries(counts).map(([key,value])=>key+' '+value).join(' · ')+' · App-side reserved estimate: '+(data.reservedNeuronsToday??0)+' / '+(data.dailyAgentNeuronCap??2000)+' Neurons. '+(data.budgetBasis||'');
    if(data.lastTask?.status==='failed')runtime.textContent='QUEUE ONLINE · LAST TASK FAILED';
  }catch(error){
    runtime.textContent='STATUS CHECK FAILED';model.textContent='—';taskStatus.textContent='UNAVAILABLE';taskCount.textContent='—';
    output.textContent=error?.name==='AbortError'?'Status request timed out after 8 seconds. Retrying…':(error instanceof Error?error.message:'Could not load agent status.');
    meta.textContent='No AI inference is started by this read-only status panel.';
    if(agentStatusRetryCount<2){agentStatusRetryCount++;setTimeout(refreshAgentProof,3000);}
    else {output.textContent+=' Tap Refresh status to try again.';}
  }finally{clearTimeout(timeout);if(agentRefresh)agentRefresh.disabled=false;}
}
agentRefresh?.addEventListener('click',()=>{agentStatusRetryCount=0;refreshAgentProof();});
refreshAgentProof();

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

async function readAgentStatus(env: Env): Promise<Record<string, unknown>> {
  const unavailable = (reason: string) => ({
    statusApiAvailable: false,
    available: false,
    enabled: false,
    reason,
    provider: "Cloudflare Workers AI",
    model: "@cf/zai-org/glm-4.7-flash",
    dailyAgentNeuronCap: 2000,
    reservedNeuronsToday: 0,
    budgetBasis: "Application-side reservation estimate only; not an account-wide Cloudflare AI usage meter.",
    counts: {},
    lastTask: null,
    preview: true,
    readOnly: true,
  });
  if (!env.AGENT_QUEUE) return unavailable("The isolated preview queue binding is missing.");

  const stub = env.AGENT_QUEUE.get(env.AGENT_QUEUE.idFromName("map132-preview-agent-proof"));
  // Queue health/history are independent of whether inference is enabled.
  // Preview must report a healthy read-only queue while keeping AI execution paused.
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error("Agent queue status timed out after 4 seconds.")), 4000);
    });
    const [statusResponse, tasksResponse] = await Promise.race([
      Promise.all([
        stub.fetch("https://agent-queue/status"),
        stub.fetch("https://agent-queue/tasks?limit=1"),
      ]),
      timeout,
    ]);
    if (!statusResponse.ok || !tasksResponse.ok) {
      return unavailable("The isolated queue responded with an error. Use Refresh status to retry.");
    }
    const status = await statusResponse.json() as Record<string, unknown>;
    const taskPayload = await tasksResponse.json() as { tasks?: Array<Record<string, unknown>> };
    const task = taskPayload.tasks?.[0];
    const available = Boolean(env.AI) && env.AGENT_AI_ENABLED === "true" && status.available === true;
    return {
      statusApiAvailable: true,
      available,
      enabled: available,
      reason: available ? "" : "AI execution is intentionally disabled in this isolated preview; read-only queue status and history are available.",
      provider: status.provider || "Cloudflare Workers AI",
      model: status.primaryModel || "@cf/zai-org/glm-4.7-flash",
      dailyAgentNeuronCap: status.dailyAgentNeuronCap || 2000,
      reservedNeuronsToday: status.reservedNeuronsToday || 0,
      budgetBasis: status.budgetBasis || "Application-side reservation estimate only; not an account-wide Cloudflare AI usage meter.",
      counts: status.counts || {},
      policy: status.policy || "₹0 only; no paid providers, paid fallback, or automatic upgrades",
      lastTask: task ? {
        id: task.id, role: task.role, status: task.status,
        output: task.output, error: task.error,
        createdAt: task.createdAt, updatedAt: task.updatedAt,
      } : null,
      preview: true,
      readOnly: true,
    };
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : "Agent queue status could not be loaded.");
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] || char);
}

function renderAgentProof(source: string, status: Record<string, unknown>): string {
  const task = status.lastTask as Record<string, unknown> | null;
  const counts = (status.counts && typeof status.counts === "object" ? status.counts : {}) as Record<string, unknown>;
  const enabled = status.enabled === true;
  const statusApiAvailable = status.statusApiAvailable === true;
  const completed = Number(counts.completed || 0);
  const runtime = !statusApiAvailable
    ? "STATUS UNAVAILABLE"
    : enabled ? "CONFIGURED · IDLE" : "AI PAUSED · QUEUE ONLINE";
  const taskState = task?.status ? String(task.status).toUpperCase() : "NO TASK";
  const output = task?.output
    ? "Verified agent response: " + String(task.output)
    : task?.error ? "Latest task error: " + String(task.error)
    : statusApiAvailable && !enabled
      ? "Queue status and task history are reachable. AI inference is intentionally paused in this isolated preview."
      : enabled ? "Runtime configured. No live inference has been run to protect the free quota."
      : String(status.reason || "Could not read agent runtime status.");
  const countText = Object.entries(counts).map(([key, value]) => key + " " + String(value)).join(" · ") || "No queue counts";
  const meta = statusApiAvailable
    ? "Queue counts: " + countText + " · App-side reserved estimate: " + String(status.reservedNeuronsToday ?? 0) + " / " + String(status.dailyAgentNeuronCap ?? 2000) + " Neurons. " + String(status.budgetBasis || "")
    : "Live status could not be loaded on the server. Use Refresh status to retry.";
  return source
    .replace('id="agent-runtime">Checking…</b>', 'id="agent-runtime">' + escapeHtml(runtime) + '</b>')
    .replace('id="agent-model">—</b>', 'id="agent-model">' + escapeHtml(status.model || "—") + '</b>')
    .replace('id="agent-task-status">Checking…</b>', 'id="agent-task-status">' + escapeHtml(taskState) + '</b>')
    .replace('id="agent-task-count">—</b>', 'id="agent-task-count">' + escapeHtml(completed) + '</b>')
    .replace('id="agent-task-output" aria-live="polite">Checking the isolated agent queue…</p>', 'id="agent-task-output" aria-live="polite">' + escapeHtml(output) + '</p>')
    .replace('id="agent-proof-meta">This panel does not connect to production data or allow public task submission.</div>', 'id="agent-proof-meta">' + escapeHtml(meta) + ' This panel does not connect to production data or allow public task submission.</div>');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Read-only Agent Health endpoints for the isolated preview. These read only
    // this preview's Durable Object; POST, retry and production task routes remain blocked.
    // Keep preview diagnostics and all queue mutations private. Only the two
    // explicitly read-only GET endpoints below are intentionally public.
    if (url.pathname === "/api/agent-diagnostics") {
      return Response.json({ error: "Admin session required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname.startsWith("/api/agent-queue/") && request.method !== "GET") {
      return Response.json({ error: "Admin session required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    if (url.pathname === "/api/agent-queue/status" && request.method === "GET") {
      const status = await readAgentStatus(env);
      return Response.json(status, {
        status: status.statusApiAvailable === true ? 200 : 503,
        headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "isolated-agent-health-readonly" },
      });
    }
    if (url.pathname === "/api/agent-queue/tasks" && request.method === "GET") {
      if (!env.AGENT_QUEUE) return Response.json({ error: "Isolated preview queue is unavailable." }, { status: 503 });
      const stub = env.AGENT_QUEUE.get(env.AGENT_QUEUE.idFromName("map132-preview-agent-proof"));
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error("Agent task history timed out after 4 seconds.")), 4000);
        });
        const response = await Promise.race([stub.fetch("https://agent-queue/tasks?limit=12"), timeout]);
        if (!response.ok) return Response.json({ error: "Isolated preview task history is unavailable." }, { status: 503 });
        const payload = await response.json() as { tasks?: Array<Record<string, unknown>> };
        const tasks = (payload.tasks || []).map(task => ({
          id: task.id, role: task.role, status: task.status,
          output: task.output, error: task.error,
          createdAt: task.createdAt, updatedAt: task.updatedAt,
        }));
        return Response.json({ tasks }, {
          headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "isolated-agent-tasks-readonly" },
        });
      } catch (error) {
        return Response.json({ error: error instanceof Error ? error.message : "Could not read isolated preview task history." }, { status: 503 });
      } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
      }
    }

    // Public read-only proof panel: expose only the bounded agent status and the
    // fixed one-time verification result. No prompts from users or private task data.
    if (url.pathname === "/api/agents/status" && request.method === "GET") {
      const status = await readAgentStatus(env);
      return Response.json(status, {
        status: status.statusApiAvailable === true ? 200 : 503,
        headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "agent-status-readonly" },
      });
    }
    // CI holds the one-time token. The only accepted task is a fixed, bounded
    // website-QA smoke test; repeat calls return the existing task, never enqueue again.
    if (url.pathname === "/api/agents/verify" && request.method === "POST") {
      const supplied = request.headers.get("Authorization") || "";
      if (!env.AGENT_PREVIEW_VERIFY_TOKEN || supplied !== "Bearer " + env.AGENT_PREVIEW_VERIFY_TOKEN) {
        return Response.json({ error: "Unauthorized." }, { status: 401, headers: { "Cache-Control": "no-store" } });
      }
      if (!env.AGENT_QUEUE || !env.AI || env.AGENT_AI_ENABLED !== "true") {
        return Response.json({ error: "Isolated agent runtime is unavailable." }, { status: 503 });
      }
      const stub = env.AGENT_QUEUE.get(env.AGENT_QUEUE.idFromName("map132-preview-agent-proof"));
      const existing = await stub.fetch("https://agent-queue/tasks?limit=1");
      if (!existing.ok) return Response.json({ error: "Could not read isolated agent queue." }, { status: 503 });
      const prior = await existing.json() as { tasks?: Array<Record<string, unknown>> };
      if (prior.tasks?.length) {
        return Response.json({ accepted: false, alreadyRun: true, task: prior.tasks[0] }, {
          status: 200, headers: { "Cache-Control": "no-store" },
        });
      }
      const result = await stub.fetch("https://agent-queue/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "website_qa",
          prompt: "This is the one-time MAP132 DIGITALS isolated preview verification. Reply in one short sentence confirming the website QA agent received and processed this task. Do not access external data, use tools, or change any website.",
        }),
      });
      return new Response(result.body, { status: result.status, headers: result.headers });
    }

    // Read-only proxy to the live site's public portfolio API. This exposes only
    // content already published publicly; no admin, KV, Drive OAuth, or write routes
    // are forwarded into the isolated preview.
    const publicOrigin = "https://map132-digitals.anji-gongadi.workers.dev";
    if (
      request.method === "GET" &&
      (url.pathname === "/api/portfolio" ||
        url.pathname.startsWith("/api/portfolio/video/") ||
        url.pathname.startsWith("/media/"))
    ) {
      try {
        const upstreamUrl = new URL(url.pathname + url.search, publicOrigin);
        const upstreamHeaders = new Headers({ Accept: request.headers.get("Accept") || "*/*" });
        const range = request.headers.get("Range");
        if (range && url.pathname.startsWith("/api/portfolio/video/")) upstreamHeaders.set("Range", range);
        const upstream = await fetch(upstreamUrl, { method: "GET", headers: upstreamHeaders });
        const headers = new Headers(upstream.headers);
        headers.set("Cache-Control", "no-store");
        headers.set("X-MAP132-Preview", "original-public-data-readonly");
        headers.delete("Set-Cookie");
        return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
      } catch {
        return Response.json(
          { error: "The live public portfolio data is temporarily unavailable.", preview: true },
          { status: 502, headers: { "Cache-Control": "no-store", "X-MAP132-Preview": "original-data-unavailable" } },
        );
      }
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
      const agentStatus = await readAgentStatus(env).catch(() => ({
        enabled: false, reason: "Could not read agent runtime status.",
      }));
      return new Response(renderAgentProof(shell, agentStatus), {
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
