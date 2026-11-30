import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import DemoShowcase from './DemoShowcase';
import HomeSlider from './HomeSlider';
import IndianFestivalAtmosphere from './modules/seasonal/IndianFestivalAtmosphere';
import MyDriveFolderImport from './modules/my-drive-resource-manager/MyDriveFolderImport';
import DrivePortfolioSync from './modules/drive-portfolio/DrivePortfolioSync';
import { classifyResource } from './modules/my-drive-resource-manager/driveClient';
import { importZip } from './modules/my-drive-resource-manager/zipImporter';
import {
  ArrowDownRight, ArrowRight, Check, ChevronRight, Film, LayoutDashboard, Clapperboard, MonitorSmartphone,
  Facebook, Instagram, Linkedin, Mail, MessageCircle, Play, Plus, Save, Send, ShieldCheck, Sparkles,
  Trash2, Upload, Video, X, Youtube, Camera, WandSparkles, ExternalLink, Eye, EyeOff
} from 'lucide-react';
import { MonitorPlay } from 'lucide-react';
import { landscapeDemoVideo, portraitDemoVideo } from './videoFitDemoAssets';


type Enquiry = { id:string; name:string; email:string; phone:string; service:string; details:string; createdAt:string; status:string; };
type FeedbackEntry = { id:string; kind:string; service?:string; countryCode?:string; rating:number; message:string; email:string; createdAt:string; status:string; publicConsent?:boolean; consentSource?:'client'|'admin-confirmed'; published?:boolean; publishedAt?:string; response?:string; responseType?:string; responseLanguage?:string; };
import { formatFeedbackTimestamp } from './modules/feedback/feedbackTimestamp';
import { getFeedbackHighlights } from './modules/feedback/feedbackHighlights';
import FeedbackTranslation from './modules/feedback/FeedbackTranslation';
type Item = {
  id: string; title: string; category: string; description: string;
  kind: 'video' | 'image' | 'link'; url?: string; path?: string;
  mediaUrl?: string; source?: 'upload' | 'youtube' | 'drive' | 'other'; driveFileId?: string; driveFolderId?: string;
};
const DEFAULT_BRAND_LOGO = '/resources/Logo.webp';
const LEGACY_BRAND_LOGO = '/resources/Logo.png';
type Content = {
  logoPath?: string;
  logoUrl?: string;
  logoHidden?: boolean;
  profile: {
    name: string; headline: string; intro: string; about: string; location: string;
    seasonalEffect: 'gold' | 'snow' | 'petals' | 'diya' | 'none';
    whatsapp: string; instagram: string; youtube: string; email: string; facebook: string; telegram: string; linkedin: string;
  };
  skills: string[];
  items: Item[];
  resources?: WorkspaceEntry[];
};
type WorkspaceEntry = { id:string; title:string; category:string; detail:string; href:string; provider?:string; licence:string; tags:string[]; compatibility?:string; kind:'audio'|'video'|'image'|'template'|'font'|'other'; previewUrl?:string; downloadUrl?:string; };
const defaults: Content = {
  profile: {
    name: 'MAP132 DIGITALS', headline: 'Every frame has a story.',
    intro: 'Cinematic edits. Powerful stories. Visuals that stay with you.',
    about: 'I turn raw footage into purposeful visual stories through thoughtful editing, rhythm, colour, motion and sound.',
    location: 'India', seasonalEffect: 'none', whatsapp: '', instagram: '', youtube: 'https://youtube.com/@map132digitals?si=4tSF4nERwaC-mf7k', email: '', facebook: '', telegram: '', linkedin: ''
  },
  skills: ['Adobe Premiere Pro', 'After Effects', 'DaVinci Resolve', 'Cinematic Editing', 'Colour Grading', 'Motion Graphics', 'Sound Design', 'Storytelling'],
  items: [],
  logoPath: '',
  logoUrl: DEFAULT_BRAND_LOGO,
  logoHidden: false
};
const categories = ['Cinematic Films','Wedding & Events','Birthday Films','Reels & Shorts','YouTube Videos','Brand Promotions','AI Video Creation','Other Projects'];
function safeLink(value: string) {
  if (!value) return '';
  try { const url = new URL(value); return ['https:','http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}
function embedUrl(item: Item) {
  const url = item.url || item.mediaUrl || '';
  if (item.source === 'youtube') {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
    return match ? 'https://www.youtube-nocookie.com/embed/' + match[1] : '';
  }
  if (item.source === 'drive' && !item.driveFileId) {
    const match = url.match(/\/file\/d\/([\w-]+)/) || url.match(/[?&]id=([\w-]+)/);
    return match ? 'https://drive.google.com/file/d/' + match[1] + '/preview' : '';
  }
  return '';
}
type Atmosphere = 'action' | 'romance' | 'thriller' | 'scifi' | 'emotional' | 'premium';
function getAtmosphere(item: Item): Atmosphere {
  const text = (item.category + ' ' + item.title + ' ' + item.description).toLowerCase();
  if (/(horror|thriller|suspense|crime|mystery)/.test(text)) return 'thriller';
  if (/(sci.?fi|futur|technology|tech|ai)/.test(text)) return 'scifi';
  if (/(wedding|romance|love|birthday|celebration|event)/.test(text)) return 'romance';
  if (/(emotional|drama|memorial|tribute|family)/.test(text)) return 'emotional';
  if (/(action|mass|trailer|fight|sports|adventure)/.test(text)) return 'action';
  return 'premium';
}
function PortfolioMedia({ item, onAtmosphereChange }: { item: Item; onAtmosphereChange: (value: Atmosphere | null) => void }) {
  const [runtime,setRuntime] = useState('');
  const src = item.driveFileId ? '/api/portfolio/video/' + encodeURIComponent(item.driveFileId) : item.mediaUrl || safeLink(item.url || '');
  const embed = embedUrl(item);
  const atmosphere = getAtmosphere(item);
  const handlePlay = (current: HTMLVideoElement) => {
    document.querySelectorAll('video').forEach(video=>{if(video!==current)video.pause();});
    onAtmosphereChange(atmosphere);
  };
  if (embed) return <iframe className="work-media" src={embed} title={item.title} loading="lazy" tabIndex={0} onFocus={()=>onAtmosphereChange(atmosphere)} onPointerDownCapture={()=>onAtmosphereChange(atmosphere)} onBlur={()=>onAtmosphereChange(null)} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
  if (item.kind === 'video' && src) return <div className="work-video-runtime"><video className="work-media" src={src} controls playsInline preload="metadata" onLoadedMetadata={e=>{const media=e.currentTarget;if(!media)return;const seconds=media.duration;setRuntime(Number.isFinite(seconds)?String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0'):'');}} onPlay={e=>handlePlay(e.currentTarget)} onPause={()=>onAtmosphereChange(null)} onEnded={()=>onAtmosphereChange(null)} />{runtime&&<span className="work-runtime-badge">RUNTIME {runtime}</span>}</div>;
  if (item.kind === 'image' && src) return <img className="work-media" src={src} alt={item.title} loading="lazy" />;
  return <div className="work-placeholder"><Play size={25} /><span>PROJECT PREVIEW</span></div>;
}
function BrandLogo({ compact = false, src = DEFAULT_BRAND_LOGO }: { compact?: boolean; src?: string }) {
  if (!src) return null;
  return <span className={compact ? 'brand-logo compact' : 'brand-logo'} aria-label='MAP132 DIGITALS'>
    <img src={src} alt='MAP132 DIGITALS logo' onError={event => { if (src === DEFAULT_BRAND_LOGO) event.currentTarget.src = LEGACY_BRAND_LOGO; }} />
  </span>;
}
function downloadBrandLogo() {
  const link = document.createElement('a');
  link.href = '/resources/Logo.png';
  link.download = 'MAP132-DIGITALS-logo.png';
  link.click();
}
function TitleMotionStudio(){
 const [style,setStyle]=useState('Premium Golden'),[ratio,setRatio]=useState('16:9'),[quality,setQuality]=useState('1080p'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const styles=['Premium Golden','Epic Cinematic','Dark / Mysterious','Futuristic','Elegant / Emotional','Minimal / Modern'];
 async function render(){
  if(busy)return;if(!('MediaRecorder' in window)||!HTMLCanvasElement.prototype.captureStream){setMessage('Use current Chrome or Edge to render.');return;}
  setBusy(true);setMessage('Rendering 5.5-second MAP132 intro…');let audio:AudioContext|null=null,raf=0;
  try{
   const h=quality==='720p'?720:quality==='1080p'?1080:2160,dims:Record<string,[number,number]>={'16:9':[Math.round(h*16/9),h],'9:16':[h,Math.round(h*16/9)],'1:1':[h,h]},[w,hh]=dims[ratio];
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=hh;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable.');
   const logo=new Image();logo.src='/resources/Logo.png';await new Promise<void>((ok,no)=>{logo.onload=()=>ok();logo.onerror=()=>no(new Error('Transparent logo upload is still pending.'));});
   audio=new AudioContext();await audio.resume();const out=audio.createMediaStreamDestination(),stream=new MediaStream([...canvas.captureStream(30).getVideoTracks(),...out.stream.getAudioTracks()]);
   const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm',rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:quality==='4K'?18000000:9000000}),chunks:BlobPart[]=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   const palettes=[['#D7A45F','#FFE8B7','#17100A'],['#D45A39','#FFD18C','#090D16'],['#66517E','#D7C5F2','#08070D'],['#397DB0','#C7ECFF','#071522'],['#B78090','#FFE3D5','#21161D'],['#A7A7A7','#FFFFFF','#111318']],pal=palettes[styles.indexOf(style)],start=performance.now(),duration=5500;
   function draw(now:number){const t=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-t,3),bg=ctx!.createLinearGradient(0,0,w,hh);bg.addColorStop(0,pal[2]);bg.addColorStop(.5,pal[0]+'33');bg.addColorStop(1,pal[2]);ctx!.fillStyle=bg;ctx!.fillRect(0,0,w,hh);ctx!.save();ctx!.globalAlpha=Math.min(1,ease*1.3);ctx!.translate(w/2,hh/2);ctx!.scale(.8+.2*ease,.8+.2*ease);const sc=Math.min(w*.76/logo.width,hh*.66/logo.height),lw=logo.width*sc,lh=logo.height*sc;ctx!.shadowColor=pal[0];ctx!.shadowBlur=w*.018;ctx!.drawImage(logo,-lw/2,-lh/2,lw,lh);ctx!.restore();ctx!.globalAlpha=.5;ctx!.strokeStyle=pal[1];ctx!.lineWidth=Math.max(1,w*.001);ctx!.beginPath();ctx!.moveTo(w*.12,hh*.82);ctx!.lineTo(w*(.12+.76*ease),hh*.82);ctx!.stroke();ctx!.globalAlpha=1;if(t<1)raf=requestAnimationFrame(draw)}
   draw(start);const buf=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.4;
   const noise=audio.createBufferSource();noise.buffer=buf;const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.setValueAtTime(160,audio.currentTime);filter.frequency.exponentialRampToValueAtTime(style==='Futuristic'?4800:2800,audio.currentTime+1);
   const gain=audio.createGain();gain.gain.setValueAtTime(.001,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.18,audio.currentTime+.3);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+1.8);noise.connect(filter);filter.connect(gain);gain.connect(out);noise.start();
   const osc=audio.createOscillator(),boom=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(90,audio.currentTime+.3);osc.frequency.exponentialRampToValueAtTime(35,audio.currentTime+1.7);boom.gain.setValueAtTime(.001,audio.currentTime);boom.gain.setValueAtTime(.25,audio.currentTime+.3);boom.gain.exponentialRampToValueAtTime(.001,audio.currentTime+2);osc.connect(boom);boom.connect(out);osc.start();osc.stop(audio.currentTime+2.1);
   rec.start();await new Promise<void>((ok,no)=>{rec.onerror=()=>no(new Error('Render failed. Try 720p.'));rec.onstop=()=>ok();window.setTimeout(()=>{if(rec.state!=='inactive')rec.stop()},duration)});
   cancelAnimationFrame(raf);const blob=new Blob(chunks,{type:rec.mimeType||'video/webm'});if(!blob.size)throw new Error('No video data.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='MAP132-'+style.replace(/[^a-z0-9]+/gi,'-')+'-'+ratio.replace(':','x')+'-'+quality+'.webm';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),4000);setMessage('Downloaded 5.5-second WebM logo intro with original synthesized sound.');
  }catch(e){setMessage(e instanceof Error?e.message:'Could not render intro.')}finally{cancelAnimationFrame(raf);if(audio)await audio.close().catch(()=>{});setBusy(false)}
 }
 return <section className="motion-lab logo-intro-builder"><div className="motion-lab-head"><div><p className="kicker">PRIVATE STUDIO TOOL · 5.5 SECOND EXPORT</p><h2>Logo <em>intro builder.</em></h2><p>Choose a visual treatment and export the original MAP132 logo with original synthesized sound. Rendering happens on this device.</p></div><span className="lab-stamp">MAP132<br/>INTRO / 01</span></div>
 <div className="motion-lab-grid"><div className="title-preview"><small>LIVE LOGO PREVIEW</small><img src="/resources/Logo.png" alt="MAP132 logo preview"/><i>MAP132 / VIDEO EDITING</i><span className="preview-time">00:00:05:15</span></div>
 <div className="motion-controls"><span className="control-label">INTRO STYLE</span><div className="style-choices intro-style-choices">{styles.map((x,i)=><button type="button" key={x} className={style===x?'chosen':''} onClick={()=>setStyle(x)}><b>0{i+1}</b><span>{x}</span></button>)}</div>
 <div className="intro-export-options"><label>ASPECT RATIO<select value={ratio} onChange={e=>setRatio(e.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option></select></label><label>RESOLUTION<select value={quality} onChange={e=>setQuality(e.target.value)}><option>720p</option><option>1080p</option><option>4K</option></select></label></div>
 <button className="gold-button render-title" onClick={render} disabled={busy}><Film size={17}/>{busy?'Rendering…':'Render & download logo intro'} <ArrowDownRight size={17}/></button><p className="render-note">{message||'5.5 seconds · 16:9 / 9:16 / 1:1 · 720p / 1080p / 4K · WebM + original sound'}</p></div></div></section>;
}
function WebsiteIntro(){
  return null;
}
function PublicSite({ content }: { content: Content }) {
  const configuredLogoUrl = content.logoHidden ? '' : (content.logoUrl || DEFAULT_BRAND_LOGO);
  const logoUrl = configuredLogoUrl === LEGACY_BRAND_LOGO ? DEFAULT_BRAND_LOGO : configuredLogoUrl;
  const [activeSkill,setActiveSkill] = useState(0);
  const [activeWorkCategory,setActiveWorkCategory] = useState('All Projects');
  const [activeAtmosphere,setActiveAtmosphere] = useState<Atmosphere | null>(null);
  const p = content.profile;
  const wa = p.whatsapp.replace(/[^\d]/g, '');
  const whatsappUrl = wa ? 'https://wa.me/' + wa : '';
  return <div className="site" data-atmosphere={activeAtmosphere || undefined}>
    <IndianFestivalAtmosphere logoUrl={logoUrl} />
    <WebsiteIntro />
    <header className="nav">
      <a className="wordmark" href="#top"><BrandLogo src={logoUrl}/></a>
      <nav aria-label="Main navigation"><a href="#top">Home</a><a href="#work">Portfolio</a><a href="#services">Services</a><a href="#approach">Our Approach</a><a href="#skills">Creative Lab</a><a href="#about">About</a><a className="nav-workspace" href="/workspace.html"><Film size={14}/> Editor Workspace</a><a className="nav-hire" href="#contact">Start a project <ArrowRight size={15}/></a></nav>
    </header>
    <nav className="mobile-dock" aria-label="Quick navigation"><a href="#top"><span>⌂</span>Home</a><a href="#work"><span>▧</span>Work</a><a href="#services"><span>✳</span>Services</a><a href="#approach"><span>◈</span>Approach</a><a href="#contact"><span>↗</span>Contact</a></nav>
    <main>
      <section className="hero" id="top">
        <div className="hero-noise"></div><div className="hero-copy">
          <p className="kicker"><i/> MAP132 DIGITALS · VIDEO EDITING STUDIO</p>
          <h1>{p.headline.split(' ').slice(0,-2).join(' ')} <em>{p.headline.split(' ').slice(-2).join(' ')}</em></h1>
          <p className="hero-intro">{p.intro}</p><p className="hero-positioning">Independent creative studio · Video editing · Motion · Sound</p>
          <div className="hero-manifesto"><span className="manifesto-mark">MAP132</span><p>We don’t edit just to make footage look different.<br/><b>We shape what the viewer should feel.</b></p><div className="manifesto-pillars"><span>01 STORY</span><span>02 VISUAL RHYTHM</span><span>03 SOUND</span></div></div>
          <div className="hero-actions"><a className="gold-button" href="#work">View selected work <ArrowRight size={16}/></a><a className="quiet-link" href="#contact">Start a project <ArrowDownRight size={16}/></a></div>
          <div className="hero-meta"><span>EDIT WITH PURPOSE</span><span>CRAFTED FRAME BY FRAME</span></div><div className="home-discover"><a href="#work">Explore the work <ArrowRight size={14}/></a><span>SCROLL LESS · DISCOVER MORE</span></div>
        </div>
        <div className="hero-visual" aria-label="Cinematic video editing visual">
          <div className="visual-orbit orbit-a"></div><div className="visual-orbit orbit-b"></div>
          <div className="monitor"><div className="monitor-bar"><span>MAP132 DIGITALS / POST PRODUCTION</span><span className="rec">● CREATIVE STUDIO</span></div><div className="monitor-screen emblem-screen"><div className="emblem-light"></div><div className="hero-emblem" role="img" aria-label="MAP132 DIGITALS official logo"><img src={logoUrl} alt="MAP132 DIGITALS logo" /></div><span className="screen-timecode">STORY · CUT · SOUND</span></div><div className="timeline-editor"><div className="timeline-ruler"><span>00:00</span><span>00:08</span><span>00:16</span><span>00:24</span><span>00:32</span></div><div className="timeline-lane"><i/><i/><i/><i/></div><div className="timeline-lane audio"><i/></div></div><div className="monitor-foot"><span>4K · 24 FPS</span><span>STORY / CUT / SOUND</span></div></div>
          <span className="float-note note-one">STORY FIRST</span><span className="float-note note-two"><Sparkles size={13}/> DETAIL MATTERS</span>
        </div>
        <div className="hero-index">01 <span>—</span> 04</div>
      </section>
      <section className="approach-section" id="approach">
        <div className="approach-top"><p className="kicker">THE THINKING BEHIND THE EDIT</p><span>MAP132 / CREATIVE METHOD</span></div>
        <div className="approach-heading"><h2>Not just an edit.<br/><em>A point of view.</em></h2><p>Every frame has a job. Every sound has a reason. We shape the feeling first — then build the visuals around it.</p></div>
        <div className="approach-grid">
          <article><span>01 / STORY</span><h3>Find the feeling.</h3><p>We look for the moment, message or emotion that should stay with the viewer — and build the cut around it.</p><b>INTENT BEFORE EFFECT</b></article>
          <article><span>02 / VISUAL RHYTHM</span><h3>Make every frame count.</h3><p>Composition, typography, motion and colour work together. Nothing is added just because it looks flashy.</p><b>DESIGN WITH PURPOSE</b></article>
          <article><span>03 / SOUND</span><h3>Let them feel it.</h3><p>Music, ambience, silence and precise sound details give each transition its weight and each story its pulse.</p><b>DETAIL YOU CAN FEEL</b></article>
        </div>
        <div className="approach-footer"><span>01 — DISCOVER</span><i></i><span>02 — DESIGN</span><i></i><span>03 — EDIT</span><i></i><span>04 — REFINE</span><a href="#contact">BUILD SOMETHING WITH US <ArrowRight size={14}/></a></div>
      </section>
      <section className="work-section" id="work"><div className="section-head"><div><p className="kicker">SELECTED PROJECTS</p><h2>Work that <em>speaks.</em></h2></div><p>Choose a category to explore the relevant video work and creative samples.</p></div>
        {content.items.length>0&&<>
          <div className="portfolio-category-filters" aria-label="Filter portfolio by category">
            {['All Projects',...categories].map(category=><button type="button" key={category} className={activeWorkCategory===category?'active':''} aria-pressed={activeWorkCategory===category} onClick={()=>setActiveWorkCategory(category)}>{category}</button>)}
          </div>
          <div className="work-grid">{content.items.filter(item=>activeWorkCategory==='All Projects'||item.category===activeWorkCategory).map(item=><article className="work-card" key={item.id}><div className="media-frame"><PortfolioMedia item={item} onAtmosphereChange={setActiveAtmosphere}/><span className="media-category">{item.category}</span></div><div className="work-caption"><div><h3>{item.title}</h3><p>{item.description}</p></div><ArrowDownRight size={20}/></div></article>)}</div>
          {content.items.filter(item=>activeWorkCategory==='All Projects'||item.category===activeWorkCategory).length===0&&<div className="portfolio-empty-category"><b>{activeWorkCategory}</b><p>No original project has been published in this category yet. Check back soon.</p></div>}
        </>}
        <DemoShowcase onAtmosphereChange={(clip) => setActiveAtmosphere(clip ? getAtmosphere({ id: clip.id, title: clip.title, category: clip.category, description: clip.note, kind: 'video' }) : null)} />
      </section>
      <section className="cinema-interval" aria-label="Cinematic interval">
        <div className="cinema-interval-frame">
          <span className="cinema-interval-kicker">MAP132 DIGITALS · THE STORY CONTINUES</span>
          <span className="cinema-interval-word">INTERVAL</span>
          <span className="cinema-interval-subtitle">A pause between moments. A promise of more.</span>
        </div>
      </section>
      <section className="services-section" id="services">
        <div className="section-head">
          <div><p className="kicker">WHAT I DO · VIDEO EDITING SERVICES</p><h2>From raw footage<br/><em>to a visual story.</em></h2></div>
          <p>I edit videos for creators, brands and special moments — with the right pacing, transitions, colour and sound for every story.</p>
        </div>
        <div className="services-grid">
          <article className="service-card service-card-featured"><span className="service-number">01 / SOCIAL</span><div className="service-icon"><Play size={25}/></div><h3>Social Media Content</h3><p>Reels, Shorts, YouTube edits and platform-ready videos with strong hooks, captions and pacing.</p><span className="service-tags">REELS · SHORTS · YOUTUBE</span></article>
          <article className="service-card"><span className="service-number">02 / AI CREATION</span><div className="service-icon"><Sparkles size={25}/></div><h3>AI Video Production</h3><p>AI-assisted concepts, generated scenes and visual storytelling shaped into polished videos.</p><span className="service-tags">AI VISUALS · CONCEPTS · EDITING</span></article>
          <article className="service-card"><span className="service-number">03 / CINEMATIC</span><div className="service-icon"><Film size={25}/></div><h3>Cinematic Video Editing</h3><p>Trailers, teasers and story-led edits with motion, colour, transitions and layered sound design.</p><span className="service-tags">TRAILERS · TEASERS · FILMS</span></article>
          <article className="service-card"><span className="service-number">04 / CELEBRATIONS</span><div className="service-icon"><Camera size={25}/></div><h3>Wedding & Event Films</h3><p>Emotional highlights, wedding stories, birthdays and event recaps built around memorable moments.</p><span className="service-tags">WEDDINGS · BIRTHDAYS · EVENTS</span></article>
          <article className="service-card"><span className="service-number">05 / BUSINESS</span><div className="service-icon"><MonitorPlay size={25}/></div><h3>Commercial & Brand Videos</h3><p>Product showcases, business promotions and ad-style films that make a message clear and memorable.</p><span className="service-tags">BRANDS · ADS · PRODUCTS</span></article>
          <article className="service-card"><span className="service-number">06 / MUSIC & DESIGN</span><div className="service-icon"><WandSparkles size={25}/></div><h3>Music & Graphic Design</h3><p>Lyric videos, audio visualisers, motion posters, title cards and animated graphic treatments.</p><span className="service-tags">LYRICS · VISUALISERS · GRAPHICS</span></article>
        </div>
        
        <div className="edit-process"><span>MY EDITING WORKFLOW</span><div><b>01</b> Footage <i>→</i> <b>02</b> Story & cuts <i>→</i> <b>03</b> Motion & colour <i>→</i> <b>04</b> Sound & delivery</div></div>
        <a className="services-cta" href="#contact">Have a video idea? Let’s discuss it <ArrowRight size={16}/></a>
      </section>

      <section className="skills-section" id="skills"><div className="section-head"><div><p className="kicker">TOOLS · TECHNIQUE · TASTE</p><h2>Creative <em>craft.</em></h2></div><p>A look at the creative craft behind MAP132 projects — from story pacing and motion design to colour, typography and sound.</p></div><div className="toolkit-stage"><div className="toolkit-stack">{content.skills.map((skill,i)=><button type="button" className={activeSkill===i?'tool-layer active':'tool-layer'} key={skill} onClick={()=>setActiveSkill(i)}><span>{String(i+1).padStart(2,'0')}</span><b>{skill}</b><ChevronRight size={17}/></button>)}</div><div className="toolkit-detail"><p className="kicker">SELECTED CREATIVE LAYER / {String(activeSkill+1).padStart(2,'0')}</p><h3>{content.skills[activeSkill]||'Creative craft'}</h3><p>{['Build a clean edit with intentional pacing, precise cuts and a story-first timeline.','Create titles, transitions, compositing and visual effects that add depth to a scene.','Shape contrast, skin tones and atmosphere so every shot feels part of the same world.','Use movement, typography and visual rhythm to make information feel cinematic.','Design layered sound, impacts and transitions that give every cut a stronger feeling.','Make every edit feel connected through timing, emotion and a clear visual point of view.'][activeSkill%6]}</p><div className="detail-tags"><span>CRAFT</span><span>PRECISION</span><span>STORY</span></div><div className="detail-footer"><span>MAP132 / POST PRODUCTION</span><span>3D LAYER ACTIVE</span></div></div></div><div className="skill-foot"><WandSparkles size={17}/> CONCEPT · EDIT · REFINE · DELIVER</div></section>
      <section className="about-section" id="about"><div className="about-label"><p className="kicker">BEHIND THE FRAMES</p><span>MAP132 / 2026</span></div><div><h2>Made with intent.<br/><em>Finished with feeling.</em></h2><p>{p.about}</p><span className="location-tag"><Camera size={15}/> {p.location}</span></div></section>
      <section className="contact-section" id="contact"><div className="contact-copy"><p className="kicker">MAP132 DIGITALS / LET'S WORK TOGETHER</p><h2>Let’s create<br/><em>something memorable.</em></h2><p>Share your video idea and project details. I’ll get back to you through the contact details you provide.</p><div className="contact-links">{whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={17}/> WhatsApp</a>}{safeLink(p.instagram) && <a href={safeLink(p.instagram)} target="_blank" rel="noreferrer"><Instagram size={17}/> Instagram</a>}{safeLink(p.facebook) && <a href={safeLink(p.facebook)} target="_blank" rel="noreferrer"><Facebook size={17}/> Facebook</a>}{safeLink(p.telegram) && <a href={safeLink(p.telegram)} target="_blank" rel="noreferrer">Telegram</a>}{safeLink(p.linkedin) && <a href={safeLink(p.linkedin)} target="_blank" rel="noreferrer">LinkedIn</a>}{safeLink(p.youtube) && <a href={safeLink(p.youtube)} target="_blank" rel="noreferrer"><Youtube size={17}/> YouTube</a>}{p.email && <a href={'mailto:'+p.email}><Mail size={17}/> Email</a>}</div></div><div className="contact-panel"><span>PROJECT ENQUIRY FORM</span><form className="lead-form" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);const msg='MAP132 DIGITALS — PROJECT ENQUIRY\nName: '+d.get('name')+'\nEmail: '+d.get('email')+'\nPhone: '+d.get('phone')+'\nService: '+d.get('service')+'\nProject: '+d.get('details');if(whatsappUrl)window.open(whatsappUrl+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');else if(p.email)window.location.href='mailto:'+p.email+'?subject=MAP132%20DIGITALS%20Enquiry&body='+encodeURIComponent(msg);else alert('Add WhatsApp or business email in Admin → Social & contact first.')}}><label>Your name<input name="name" required placeholder="Your name"/></label><div className="lead-row"><label>Email<input name="email" type="email" required placeholder="you@example.com"/></label><label>Phone<input name="phone" required placeholder="+91…"/></label></div><label>Service needed<select name="service"><option>YouTube video editing</option><option>Reels & Shorts</option><option>Trailer / Teaser</option><option>Wedding / Event film</option><option>Brand / Promo video</option><option>AI Video Creation</option><option>Motion graphics / Logo reveal</option><option>Other Project</option></select></label><label>Project details<textarea name="details" rows={3} placeholder="Video length, deadline, preferred style…"/></label><button className="gold-button" type="submit">Send project enquiry <ArrowRight size={16}/></button></form><small>Opens WhatsApp or email with your details prefilled. The website does not store form submissions.</small></div></section>
    </main>
<footer className="site-footer">
      <div className="footer-brand-social">
        <a className="wordmark" href="#top" aria-label="MAP132 DIGITALS home"><BrandLogo src={logoUrl}/></a>
        <nav className="footer-socials" aria-label="MAP132 social and contact links">
          {whatsappUrl&&<a href={whatsappUrl+'?text='+encodeURIComponent('Hello MAP132 DIGITALS, I would like to discuss a video editing project.')} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><MessageCircle size={19}/></a>}
          {safeLink(p.instagram)&&<a href={safeLink(p.instagram)} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><Instagram size={19}/></a>}
          {safeLink(p.youtube)&&<a href={safeLink(p.youtube)} target="_blank" rel="noreferrer" aria-label="YouTube" title="YouTube"><Youtube size={19}/></a>}
          {safeLink(p.facebook)&&<a href={safeLink(p.facebook)} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook"><Facebook size={19}/></a>}
          {safeLink(p.telegram)&&<a href={safeLink(p.telegram)} target="_blank" rel="noreferrer" aria-label="Telegram" title="Telegram"><Send size={19}/></a>}
          {safeLink(p.linkedin)&&<a href={safeLink(p.linkedin)} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn"><Linkedin size={19}/></a>}
          {p.email&&<a href={"mailto:"+p.email} aria-label="Email" title="Email"><Mail size={19}/></a>}
        </nav>
      </div>
      <p>Stories crafted frame by frame.</p>
      <div className="footer-navigation"><a href="#services">Services</a><a href="#work">Selected work</a><a href="#contact">Contact</a><a href="#workspace">Editor Workspace <ExternalLink size={12}/></a><span>© {new Date().getFullYear()} MAP132 DIGITALS</span></div>
      <div className="movie-credits" aria-label="Film credits">
        <span>DIRECTED BY <strong>Your Story</strong></span>
        <i aria-hidden="true">✦</i>
        <span>EDITED BY <strong>MAP132 Studio</strong></span>
      </div>
    </footer>
  </div>;
}
const workspaceResources = [
 {section:'Workspace Home',title:'Your complete editing toolkit',description:'All agreed MAP132 editing resources in one place — music and SFX, stock footage, templates, motion graphics, LUTs, fonts, PNG graphics and saved favourites. Open any provider to preview and download under its licence.',cards:[]},
{section:'Brand Kit',title:'MAP132 logo assets',description:'The official MAP132 DIGITALS identity. Use the transparent PNG on dark or light backgrounds; keep its proportions intact.',cards:[{id:'logo-transparent',title:'Official transparent logo',detail:'PNG · Transparent background · High resolution',tags:['Brand','Logo','PNG'],href:'/resources/Logo.png',action:'Download PNG',download:true}]},
{section:'Intro Library',title:'MAP132 logo intro videos',description:'Six agreed intro directions. Final exports are planned in 16:9, 9:16 and 1:1, at 720p, 1080p and 4K where supported. Only uploaded files will show a download action.',cards:[
{id:'intro-golden',title:'Premium Golden',detail:'Commercials · Brand identity · Luxury reveal',tags:['Commercial','Logo intro','Golden'],status:'Intro export not uploaded yet'},
{id:'intro-epic',title:'Epic Cinematic',detail:'Trailers · Teasers · Action edits',tags:['Trailer','Teaser','Cinematic'],status:'Intro export not uploaded yet'},
{id:'intro-dark',title:'Dark / Mysterious',detail:'Horror · Thriller · Suspense',tags:['Horror','Thriller','Dark'],status:'Intro export not uploaded yet'},
{id:'intro-future',title:'Futuristic',detail:'Sci-fi · AI visuals · Technology',tags:['Sci-Fi','AI','Futuristic'],status:'Intro export not uploaded yet'},
{id:'intro-elegant',title:'Elegant / Emotional',detail:'Wedding · Birthday · Events',tags:['Wedding','Birthday','Emotional'],status:'Intro export not uploaded yet'},
{id:'intro-minimal',title:'Minimal / Modern',detail:'Reels · Social · Clean brand graphics',tags:['Reels','Social','Minimal'],status:'Intro export not uploaded yet'}]},
{section:'Audio Library',title:'Music, Telugu BGM & cinematic SFX',description:'A separate audio workspace for trailer and teaser beds, emotional wedding music, suspense, sci-fi textures, commercial tracks and sound effects. Preview and download each item at its original provider; this workspace does not redistribute stock audio.',cards:[
{id:'youtube-audio',title:'YouTube Audio Library',provider:'YouTube Studio',detail:'Music + sound effects · Filter by genre, mood, duration and attribution · Preview and download in Studio',tags:['Trailer','Teaser','Horror','Sci-Fi','Wedding','Commercial','Telugu / Regional','SFX'],licence:'YouTube identifies its own Audio Library tracks as copyright-safe for YouTube; Creative Commons tracks require attribution. Check the track licence and platform scope.',href:'https://www.youtube.com/audiolibrary'},
{id:'mixkit-music',title:'Mixkit Music',provider:'Mixkit',detail:'Free stock music for edits, promos, social videos and creative projects',tags:['Trailer','Teaser','Wedding','Commercial','Cinematic'],licence:'Mixkit music has its own Free Licence and restrictions; it is not interchangeable with the SFX licence. Check the item type and terms.',href:'https://mixkit.co/free-stock-music/'},
{id:'mixkit-sfx',title:'Mixkit Sound Effects',provider:'Mixkit',detail:'Impacts, risers, whooshes, ambience, transitions and cinematic effects',tags:['Trailer','Teaser','Horror','Sci-Fi','SFX'],licence:'Mixkit SFX has a separate Free Licence. Commercial use is allowed within its terms; standalone redistribution is not.',href:'https://mixkit.co/free-sound-effects/'},
{id:'pixabay-music',title:'Pixabay Music',provider:'Pixabay',detail:'Search music by mood, genre and use case; preview and download on the source page',tags:['Trailer','Teaser','Wedding','Commercial','Telugu / Regional'],licence:'Pixabay permits many commercial uses under its Content License, subject to prohibited uses and third-party rights. Check each asset page.',href:'https://pixabay.com/music/'},
{id:'pixabay-sfx',title:'Pixabay Sound Effects',provider:'Pixabay',detail:'Browse ambience, cinematic hits, foley and transition sounds',tags:['Horror','Sci-Fi','Trailer','SFX'],licence:'Pixabay Content License applies; do not redistribute assets as standalone files and check third-party rights.',href:'https://pixabay.com/sound-effects/'},{id:'mixkit-cinematic-picks',title:'Cinematic SFX — Editor Picks',provider:'Mixkit · Curated',detail:'109 cinematic effects. Start here for whooshes, deep impacts, heartbeat transitions, risers, suspense swells, logo hits and trailer accents.',tags:['Trailer','Teaser','Action','Thriller','Cinematic','Logo Reveal','SFX'],licence:'Mixkit Sound Effects Free License permits commercial projects and client videos; do not redistribute the sound as a standalone asset. Confirm the item is under the Free SFX licence.',href:'https://mixkit.co/free-sound-effects/cinematic/'},
{id:'mixkit-impact-picks',title:'Impact & Hit Essentials',provider:'Mixkit · Curated',detail:'68 impact effects: deep hits, strikes, trailer impacts, crashes and punch accents for title reveals and edit points.',tags:['Action','Trailer','Impact','Mass','SFX'],licence:'Mixkit Sound Effects Free License. Use inside a larger creative project; no standalone redistribution.',href:'https://mixkit.co/free-sound-effects/impact/'},
{id:'mixkit-movie-picks',title:'Movie & Trailer Essentials',provider:'Mixkit · Curated',detail:'58 movie-style sounds including heartbeat transitions, trailer risers, epic impacts, suspense and intro accents.',tags:['Trailer','Teaser','Thriller','Horror','Cinematic','SFX'],licence:'Mixkit Sound Effects Free License. Confirm the selected item is not under a different/restricted item licence.',href:'https://mixkit.co/free-sound-effects/movie/'},
{id:'pixabay-cinematic-riser-boom',title:'Cinematic Riser + Boom',provider:'Pixabay · Editor Pick',detail:'17-second build-up ending in a deep cinematic impact. Listed with 170k+ plays and 20k+ downloads on its asset page when checked.',tags:['Trailer','Teaser','Impact','Riser','Logo Reveal','SFX'],licence:'Pixabay Content License. Free use in a new creative project; do not redistribute the original sound on its own. Check third-party rights and retain the asset page/licence evidence.',href:'https://pixabay.com/sound-effects/cinematic-riser-boom-466922/'},
{id:'pixabay-cinematic-impact',title:'Cinematic Impact Hit',provider:'Pixabay · Editor Pick',detail:'Short dramatic impact/drop for trailer cuts, title emphasis and transitions. Listed with 273k+ plays and 30k+ downloads when checked.',tags:['Action','Trailer','Impact','Mass','SFX'],licence:'Pixabay Content License. Free use in a new creative project; no standalone redistribution. Check third-party rights and retain the asset page/licence evidence.',href:'https://pixabay.com/sound-effects/film-special-effects-cinematic-impact-464937/'},
{id:'pixabay-whoosh-riser',title:'Whoosh Riser',provider:'Pixabay · Editor Pick',detail:'Eight-second rising whoosh for transitions, tension builds and trailer movement. Listed with 271k+ plays and 21k+ downloads when checked.',tags:['Trailer','Teaser','Transition','Riser','Reels','SFX'],licence:'Pixabay Content License. Free use in a new creative project; no standalone redistribution. Check third-party rights and retain the asset page/licence evidence.',href:'https://pixabay.com/sound-effects/film-special-effects-whoosh-riser-346045/'},
{id:'pixabay-heavy-whoosh',title:'Heavy Whoosh 06',provider:'Pixabay · Editor Pick',detail:'Short heavy whoosh/boom texture for punchy cuts and trailer build-ups. Listed with 94k+ plays and 14k+ downloads when checked.',tags:['Action','Trailer','Transition','Boom','SFX'],licence:'Pixabay Content License. Free use in a new creative project; no standalone redistribution. Check third-party rights and retain the asset page/licence evidence.',href:'https://pixabay.com/sound-effects/film-special-effects-heavy-whoosh-06-414584/'}]},
{section:'Editing Assets',title:'LUTs, transitions, overlays & fonts',description:'A focused source shelf for post-production assets. Confirm file format, editor version, commercial terms and attribution before paid client use.',cards:[
{id:'adobe-stock-free',title:'Adobe Stock Free collection',provider:'Adobe',detail:'Free videos, templates, motion graphics templates, 3D assets and design resources',tags:['Video','Templates','Motion','3D'],licence:'Adobe states its free assets meet its Stock licensing standards; exclude editorial-only assets and review applicable terms.',href:'https://stock.adobe.com/free'},
{id:'mixkit-templates',title:'Mixkit Video Templates',provider:'Mixkit',detail:'Premiere Pro, After Effects and other video template collections',tags:['Premiere Pro','After Effects','Templates'],licence:'Check the licence for the exact item type and whether the template is Free or Restricted.',href:'https://mixkit.co/free-video-templates/'},
{id:'google-fonts',title:'Google Fonts',provider:'Google',detail:'Typography for titles, captions, posters and brand graphics',tags:['Fonts','Typography','Design'],licence:'Review the individual font licence; many Google Fonts use open-source licences.',href:'https://fonts.google.com/'}]},
{section:'Stock Footage',title:'Cinematic footage & B-roll',description:'Live provider libraries. Open the source to preview and download the latest clips; check the exact clip licence before every client project.',cards:[
{id:'pexels-video',title:'Pexels Videos',provider:'Pexels',detail:'Free stock footage for reels, promos, wedding mood edits and cinematic B-roll',tags:['B-roll','Cinematic','Wedding','Commercial','Reels'],licence:'Pexels licence permits many commercial uses; do not redistribute unaltered clips or imply endorsement. Check people, property and trademark rights.',href:'https://www.pexels.com/videos/'},
{id:'pixabay-video',title:'Pixabay Videos',provider:'Pixabay',detail:'Search free HD and 4K clips, nature, city, abstract and lifestyle footage',tags:['B-roll','Cinematic','Commercial','Nature'],licence:'Pixabay Content License permits many commercial uses, but depicted trademarks, people and third-party rights may still apply. Check the individual asset.',href:'https://pixabay.com/videos/'},
{id:'mixkit-video',title:'Mixkit Stock Video',provider:'Mixkit',detail:'Cinematic backgrounds, lifestyle footage, aerials and motion clips',tags:['B-roll','Cinematic','Commercial','Aerial'],licence:'Use only clips explicitly marked Free License. Mixkit also has Restricted License clips; the licence is item-specific.',href:'https://mixkit.co/free-stock-video/'},
{id:'coverr-video',title:'Coverr Stock Video',provider:'Coverr',detail:'Curated cinematic stock clips and looping backgrounds',tags:['B-roll','Cinematic','Commercial','Backgrounds'],licence:'Review Coverr current licence and any model/property release limitations on the asset before client use.',href:'https://coverr.co/'},
{id:'pond5-free',title:'Pond5 Free Collection',provider:'Pond5',detail:'Free HD/4K footage, images and music selected for commercial projects',tags:['B-roll','Commercial','HD','4K'],licence:'Pond5 states its Free Collection supports commercial use with artist attribution. Copy the exact attribution from each asset page.',href:'https://www.pond5.com/free'}]},
{section:'Creative Tools',title:'Templates, LUTs, fonts & motion resources',description:'Official free collections for practical post-production. Provider catalogues change over time; open the source for current items and verify the item-specific licence.',cards:[
{id:'mixkit-templates-live',title:'Mixkit Video Templates',provider:'Mixkit',detail:'Premiere Pro, After Effects and social video templates',tags:['Premiere Pro','After Effects','Templates'],licence:'Only use templates marked Free License; check the exact item type and restrictions.',href:'https://mixkit.co/free-video-templates/'},
{id:'adobe-free',title:'Adobe Stock Free',provider:'Adobe',detail:'Free video, motion graphics templates, 3D assets and design resources',tags:['Video','Templates','Motion','3D'],licence:'Review Adobe Stock licence, editorial-only status and attribution guidance for each asset.',href:'https://stock.adobe.com/free'},
{id:'google-fonts-live',title:'Google Fonts',provider:'Google',detail:'Open-source typefaces for posters, titles, captions and brand graphics',tags:['Fonts','Typography','Design'],licence:'Check the licence attached to the individual font family before embedding or redistributing font files.',href:'https://fonts.google.com/'},
{id:'createthat-free',title:'CreateThat Free Assets',provider:'CreateThat',detail:'Free b-roll, music, sound effects, LUTs and images in one library',tags:['B-roll','Music','SFX','LUTs'],licence:'The provider states its listed free assets can be used commercially, but do not redistribute assets as standalone files. Verify the current terms on the asset page.',href:'https://www.createthat.ai/free-assets'}]},
{section:'My Collections',title:'Saved resources',description:'MAP132 editor-curated picks are preloaded here. Add your own favourites too; the starter picks are selected from established free SFX catalogues and asset-page engagement signals, not a claimed worldwide ranking.',cards:[]}];
function SoundResultCard({sound}:{sound:any}){
  sound = sound && typeof sound === 'object' ? sound : {};
  const audioRef=useRef<HTMLAudioElement|null>(null);
  const [playing,setPlaying]=useState(false);
  const [currentTime,setCurrentTime]=useState(0);
  const [mediaDuration,setMediaDuration]=useState(0);
  const [downloading,setDownloading]=useState(false);
  const [downloadError,setDownloadError]=useState('');
  const [playError,setPlayError]=useState('');
  const formatTime=(value:number)=>{const safe=Math.max(0,Math.floor(Number.isFinite(value)?value:0));return Math.floor(safe/60)+':'+String(safe%60).padStart(2,'0');};
  async function toggle(){
    const audio=audioRef.current;
    if(!audio)return;
    if(playing){audio.pause();setPlaying(false);return;}
    document.querySelectorAll('audio').forEach((other)=>{if(other!==audio)(other as HTMLAudioElement).pause();});
    setPlayError('');
    try{if(audio.error)audio.load();await audio.play();setPlaying(true);}
    catch(error){setPlaying(false);setPlayError(error instanceof Error&&error.name==='NotAllowedError'?'Browser blocked playback. Tap Play again.':'Preview could not start. This source preview may be unavailable; try another sound.');}
  }
  async function downloadPreview(){
    if(downloading)return;
    setDownloading(true);setDownloadError('');
    try{
      const response=await fetch('/api/resources/sounds/'+encodeURIComponent(String(sound.id))+'/download');
      if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error||'Download failed.');}
      const blob=await response.blob();
      const objectUrl=URL.createObjectURL(blob);
      const anchor=document.createElement('a');
      anchor.href=objectUrl;anchor.download=(String(sound.title||'sound-preview').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,80)||'sound-preview')+'.mp3';
      document.body.appendChild(anchor);anchor.click();anchor.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1500);
    }catch(error){setDownloadError(error instanceof Error?error.message:'Download failed.');}
    finally{setDownloading(false);}
  }
  const licence=String(sound.license||'').toLowerCase();
  const downloadAllowed=licence.includes('creativecommons.org/publicdomain/zero/')||(licence.includes('creativecommons.org/licenses/by/')&&!licence.includes('/by-nc/'));
  const duration=mediaDuration||Number(sound.duration)||0;
  return <article className="workspace-resource-card" style={{display:'flex',flexDirection:'column',alignItems:'stretch',gap:10,padding:'14px 16px',minWidth:0,overflow:'hidden'}}>
    <audio ref={audioRef} preload="metadata" loop={false} src={sound.id?'/api/resources/sounds/'+encodeURIComponent(String(sound.id))+'/preview':undefined} onLoadedMetadata={e=>{const media=e.currentTarget;if(media)setMediaDuration(Number.isFinite(media.duration)?media.duration:0);}} onDurationChange={e=>{const media=e.currentTarget;if(media)setMediaDuration(Number.isFinite(media.duration)?media.duration:0);}} onTimeUpdate={e=>setCurrentTime(e.currentTarget.currentTime)} onEnded={e=>{e.currentTarget.pause();e.currentTarget.currentTime=0;setCurrentTime(0);setPlaying(false);}} onPause={()=>setPlaying(false)} onPlay={()=>{setPlaying(true);setPlayError('');}} onError={()=>{setPlaying(false);setPlayError('Preview unavailable from the source. Try another sound.');}} />
    <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:12,minWidth:0}}>
      <div style={{minWidth:0,flex:'1 1 auto'}}>
        <strong title={sound.title} style={{display:'block',fontSize:15,lineHeight:1.35,overflowWrap:'anywhere'}}>{sound.title}</strong>
        <span style={{display:'block',fontSize:12,opacity:.72,marginTop:5}}>{sound.creator||'Sound preview'}{duration?' · '+formatTime(duration):''}</span>
      </div>
      <span style={{fontSize:11,opacity:.7,whiteSpace:'nowrap',flexShrink:0}}>{downloadAllowed?'CC licence':'Licence check'}</span>
    </div>
    <div style={{display:'flex',alignItems:'center',gap:9,flexWrap:'wrap'}}>
      <button type="button" className="gold-button" aria-label={playing?'Pause preview':'Play preview'} onClick={toggle} disabled={!sound.previewUrl} style={{minWidth:132,padding:'9px 14px',justifyContent:'center'}}>{playing?'Ⅱ Pause Preview':'▶ Play Preview'}</button>
      <button type="button" className="gold-button" onClick={downloadPreview} disabled={!downloadAllowed||downloading} style={{minWidth:140,padding:'9px 14px',justifyContent:'center',opacity:downloadAllowed?1:.45}}>{downloading?'Downloading…':'↓ Download Preview'}</button>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'42px minmax(0,1fr) 42px',alignItems:'center',gap:9}}>
      <span style={{fontSize:11,fontVariantNumeric:'tabular-nums',opacity:.8}}>{formatTime(currentTime)}</span>
      <input aria-label={'Seek '+String(sound.title||'sound preview')} type="range" min="0" max={Math.max(duration,0.1)} step="0.1" value={Math.min(currentTime,duration||0)} disabled={!duration} onChange={e=>{const next=Number(e.target.value);if(audioRef.current){audioRef.current.currentTime=next;setCurrentTime(next);}}} style={{width:'100%',accentColor:'var(--accent,#d5ad62)',cursor:duration?'pointer':'default'}} />
      <span style={{fontSize:11,fontVariantNumeric:'tabular-nums',opacity:.8,textAlign:'right'}}>{formatTime(duration)}</span>
    </div>
    {playError&&<span className="error-text" role="status">{playError}</span>}
    {downloadError&&<span className="error-text">{downloadError}</span>}
  </article>;
}
function MyDriveAssetsPanel(){
  type SavedAsset={id:string;name:string;kind:'font'|'audio'|'video'|'image'|'archive'|'template'|'texture'|'other';category?:string;size:number;contentType:string;storedAt:string;licenseStatus:string;};
  const [configured,setConfigured]=useState(false),[unlocked,setUnlocked]=useState(false),[connected,setConnected]=useState(false);
  const [password,setPassword]=useState(''),[assets,setAssets]=useState<SavedAsset[]>([]),[assetsCursor,setAssetsCursor]=useState<string|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const deviceFilesInput=useRef<HTMLInputElement|null>(null),deviceZipInput=useRef<HTMLInputElement|null>(null);
  const [fontPreviewStatus,setFontPreviewStatus]=useState<Record<string,string>>({});
  async function refresh(){
    try{
      const lock=await fetch('/api/my-drive/lock/status',{credentials:'same-origin'}),lockData=await lock.json();
      setConfigured(Boolean(lockData.configured));setUnlocked(Boolean(lockData.unlocked));
      const session=await fetch('/api/my-drive/session',{credentials:'same-origin'}),sessionData=await session.json();setConnected(Boolean(sessionData.connected));
      if(lockData.unlocked){const saved=await fetch('/api/my-drive/assets?limit=50',{credentials:'same-origin'});if(saved.ok){const data=await saved.json();setAssets(Array.isArray(data.assets)?data.assets:[]);setAssetsCursor(typeof data.cursor==='string'&&data.cursor?data.cursor:null);}else setMessage((await saved.json().catch(()=>({error:'Could not load saved resources.'}))).error||'Could not load saved resources.');}else{setAssets([]);setAssetsCursor(null);}
    }catch{setMessage('My Drive API is not reachable. Please try again.');}
  }
  useEffect(()=>{void refresh();},[]);
  async function loadMoreAssets(){
    if(!assetsCursor||busy)return;
    setBusy(true);setMessage('Loading more saved resources…');
    try{
      const response=await fetch('/api/my-drive/assets?limit=50&cursor='+encodeURIComponent(assetsCursor),{credentials:'same-origin'});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Could not load more saved resources.');
      const nextAssets=Array.isArray(data.assets)?data.assets:[];
      setAssets(current=>{const seen=new Set(current.map(asset=>asset.id));const additions:SavedAsset[]=[];for(const asset of nextAssets as SavedAsset[]){if(!seen.has(asset.id)){seen.add(asset.id);additions.push(asset);}}return [...current,...additions];});
      setAssetsCursor(typeof data.cursor==='string'&&data.cursor?data.cursor:null);
      setMessage('Additional saved resources loaded.');
    }catch(error){setMessage(error instanceof Error?error.message:'Could not load more saved resources.');}
    finally{setBusy(false);}
  }

  async function passwordAction(path:string){
    setBusy(true);setMessage('');
    try{const response=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})}),data=await response.json();if(!response.ok)throw new Error(data.error||'Password action failed.');setPassword('');await refresh();setMessage(path.endsWith('/setup')?'My Drive password set and unlocked.':'My Drive unlocked.');}
    catch(error){setMessage(error instanceof Error?error.message:'Unable to continue.');}finally{setBusy(false);}
  }
  async function connectDrive(){
    setBusy(true);setMessage('');
    try{const response=await fetch('/api/my-drive/oauth/start',{method:'POST',credentials:'same-origin'}),data=await response.json();if(!response.ok||!data.authorizationUrl)throw new Error(data.error||'Could not start Google Drive connection.');window.location.assign(data.authorizationUrl);}
    catch(error){setMessage(error instanceof Error?error.message:'Google Drive connection failed.');setBusy(false);}
  }
  async function importFiles(files:FileList|null){
    if(!files?.length)return;
    setBusy(true);setMessage('Preparing selected resources for secure storage…');
    let savedCount=0,archiveCount=0,skippedCount=0;
    try{
      const uploadOne=async(file:File,categoryOverride?:string,relativePath?:string)=>{
        const category=categoryOverride||classifyResource(file.name,relativePath||'')?.category||'Other';
        const response=await fetch('/api/my-drive/assets',{method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type||'application/octet-stream','X-Asset-Name':encodeURIComponent(file.name),'X-Asset-Category':category,'X-Asset-Source-Path':encodeURIComponent(relativePath||file.name)},body:file});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||('Could not save '+file.name));
        if(data.duplicate)skippedCount++;else savedCount++;
      };
      for(const file of Array.from(files)){
        if(file.name.toLowerCase().endsWith('.zip')||file.type==='application/zip'){
          archiveCount++;
          setMessage('Scanning '+file.name+' and nested ZIP archives…');
          const extracted=await importZip(file,'local-zip',file.name);
          skippedCount+=extracted.summary.skipped+extracted.summary.duplicates;
          if(!extracted.assets.length){setMessage('No supported resources found in '+file.name+'.');continue;}
          for(let index=0;index<extracted.assets.length;index++){
            const asset=extracted.assets[index];
            setMessage('Extracting and saving '+(index+1)+' of '+extracted.assets.length+' · '+asset.candidate.category+' · '+asset.candidate.fileName);
            const extractedFile=new File([asset.bytes],asset.candidate.fileName,{type:asset.candidate.mimeType||'application/octet-stream'});
            await uploadOne(extractedFile,asset.candidate.category,asset.candidate.relativePath);
          }
        }else{
          setMessage('Saving '+file.name+' to MAP132 Workspace…');
          await uploadOne(file);
        }
      }
      await refresh();
      setMessage('Import complete: '+savedCount+' saved, '+skippedCount+' skipped/duplicate'+(archiveCount?' · '+archiveCount+' ZIP archive(s) scanned, including nested ZIPs.':'.'));
    }catch(error){setMessage(error instanceof Error?error.message:'Resource import failed.');}
    finally{setBusy(false);}
  }
  async function previewFont(asset:SavedAsset){
    setFontPreviewStatus(current=>({...current,[asset.id]:'Loading preview…'}));
    try{
      const response=await fetch(assetUrl(asset),{credentials:'same-origin',cache:'no-store'});
      if(!response.ok)throw new Error('Font preview could not be loaded.');
      const blob=await response.blob(),family='MAP132-Font-'+asset.id.replace(/[^a-z0-9]/gi,'');
      const face=new FontFace(family,await blob.arrayBuffer());await face.load();document.fonts.add(face);
      setFontPreviewStatus(current=>({...current,[asset.id]:'Preview ready'}));
    }catch(error){setFontPreviewStatus(current=>({...current,[asset.id]:error instanceof Error?error.message:'Preview unavailable'}));}
  }
  async function removeAsset(asset:SavedAsset){
    if(!window.confirm('Remove '+asset.name+' from your saved My Drive resources?'))return;
    setBusy(true);try{const response=await fetch('/api/my-drive/assets/'+asset.id,{method:'DELETE',credentials:'same-origin'}),data=await response.json();if(!response.ok)throw new Error(data.error||'Delete failed.');await refresh();setMessage('Resource removed.');}catch(error){setMessage(error instanceof Error?error.message:'Delete failed.');}finally{setBusy(false);}
  }
  const assetUrl=(asset:SavedAsset,action='preview')=>'/api/my-drive/assets/'+asset.id+'/'+action;
  return <section className="workspace-live-search" aria-label="Private My Drive resource storage">
    <div className="workspace-section-title"><div><p className="kicker">PRIVATE RESOURCE VAULT · GOOGLE DRIVE</p><h3>My Drive</h3><p className="workspace-form-note">Separate password protection. Drive originals remain read-only; imported copies are saved here.</p></div><button type="button" className="gold-button" onClick={()=>refresh()} disabled={busy}>Refresh</button></div>
    {!configured?<div className="workspace-empty"><b>Set your separate My Drive password</b><p>First setup requires an active MAP132 admin dashboard session. Choose a password of at least 8 characters.</p><form onSubmit={e=>{e.preventDefault();void passwordAction('/api/my-drive/lock/setup')}}><label>New My Drive password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="gold-button" type="submit" disabled={busy}>{busy?'Setting up…':'Set password'}</button></form></div>:!unlocked?<div className="workspace-empty"><b>My Drive is locked</b><form onSubmit={e=>{e.preventDefault();void passwordAction('/api/my-drive/lock/unlock')}}><label>My Drive password<input type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="gold-button" type="submit" disabled={busy}>{busy?'Unlocking…':'Unlock My Drive'}</button></form></div>:<>
      <div className="workspace-filterbar"><span className="count-pill">{connected?'GOOGLE DRIVE CONNECTED':'GOOGLE DRIVE NOT CONNECTED'}</span><button type="button" className="gold-button" onClick={()=>void connectDrive()} disabled={busy}>{connected?'Reconnect Google Drive':'Connect Google Drive'}</button></div>
      {connected&&<MyDriveFolderImport disabled={busy} onImported={refresh}/ >}
      <div className="workspace-device-import">
        <button type="button" className="gold-button" onClick={()=>deviceFilesInput.current?.click()} disabled={busy}>Import files from device</button>
        <button type="button" className="gold-button workspace-zip-import" onClick={()=>deviceZipInput.current?.click()} disabled={busy}>Import ZIP from device</button>
        <input ref={deviceFilesInput} className="workspace-file-input" type="file" multiple accept=".ttf,.otf,.woff,.woff2,.mp3,.wav,.aac,.ogg,.m4a,.flac,.mp4,.webm,.mov,.m4v,.jpg,.jpeg,.png,.webp,.gif,.avif,.svg,.aep,.mogrt,.prproj,.prfpset,.ffx,.cube,.look,.drx,.setting,.preset,.prm" disabled={busy} onChange={e=>{void importFiles(e.currentTarget.files);e.currentTarget.value='';}}/>
        <input ref={deviceZipInput} className="workspace-file-input" type="file" accept=".zip,application/zip,application/x-zip-compressed" disabled={busy} onChange={e=>{void importFiles(e.currentTarget.files);e.currentTarget.value='';}}/>
      </div>
      <p className="workspace-form-note">ZIP import scans all folders and nested ZIPs, safely extracts supported fonts, audio, video, images, templates and creative files, then saves each item into its MAP132 category. Unsupported, encrypted or unsafe archive entries are skipped. Per-file storage limit: 100 MB.</p>
      <div className="workspace-section-title"><h3>Saved resources</h3><span>{assets.length} LOADED ITEMS</span></div>
      {assets.length===0?<div className="workspace-empty"><b>No saved resources yet</b><p>Choose one Drive folder or import files from your device to build your private category library.</p></div>:<div style={{display:'grid',gap:22}}>{Array.from(new Set(assets.map(asset=>asset.category||'Other'))).sort((a,b)=>a.localeCompare(b)).map(category=><section key={category} aria-label={category}><div className="workspace-section-title"><h3>{category}</h3><span>{assets.filter(asset=>(asset.category||'Other')===category).length} ITEMS</span></div><div className="workspace-resource-grid">{assets.filter(asset=>(asset.category||'Other')===category).map(asset=><article className="workspace-resource-card" key={asset.id}><div className="workspace-card-top"><span>{asset.kind.toUpperCase()} · {(asset.size/1024/1024).toFixed(2)} MB</span><span>{asset.licenseStatus.toUpperCase()}</span></div><h4>{asset.name}</h4><p>Saved {new Date(asset.storedAt).toLocaleString()}</p>{asset.kind==='audio'&&<audio controls preload="metadata" src={assetUrl(asset)} />}{asset.kind==='video'&&<video controls playsInline preload="metadata" src={assetUrl(asset)} style={{width:'100%',maxHeight:240}}/>}{asset.kind==='image'&&<img src={assetUrl(asset)} alt={asset.name} loading="lazy" style={{width:'100%',maxWidth:'100%',maxHeight:240,objectFit:'contain'}}/>}{asset.kind==='font'&&<div className="workspace-font-preview"><p style={{fontFamily:fontPreviewStatus[asset.id]==='Preview ready'?'MAP132-Font-'+asset.id.replace(/[^a-z0-9]/gi,''):'sans-serif'}}>MAP132 DIGITALS · The Final Chapter · తెలుగు</p><button type="button" className="gold-button" onClick={()=>void previewFont(asset)} disabled={busy}>Preview font</button>{fontPreviewStatus[asset.id]&&<small>{fontPreviewStatus[asset.id]}</small>}</div>}{!['audio','video','image','font'].includes(asset.kind)&&<div className="workspace-generic-preview"><b>{asset.kind==='template'?'Creative project / template':asset.kind==='texture'?'Texture / LUT resource':'File preview'}</b><span>{asset.name.split('.').pop()?.toUpperCase()||'FILE'} · {asset.contentType||'Unknown format'}</span><p>Browser cannot render this editing-project format directly. File details are shown here; download to open it in its compatible editing app.</p></div>}<div className="workspace-card-actions"><a href={assetUrl(asset,'download')} download={asset.name}>Download</a><button type="button" onClick={()=>void removeAsset(asset)} disabled={busy}>Remove</button></div></article>)}</div></section>)}</div>}
      {assetsCursor&&<button type="button" className="gold-button" style={{marginTop:12}} onClick={()=>void loadMoreAssets()} disabled={busy}>{busy?'Loading…':'Load more resources'}</button>}
      <button type="button" className="admin-nav" style={{width:'auto',marginTop:12}} onClick={async()=>{setBusy(true);try{await fetch('/api/my-drive/lock',{method:'POST',credentials:'same-origin'});setUnlocked(false);setAssets([]);setAssetsCursor(null);setMessage('My Drive locked.');}finally{setBusy(false);}}} disabled={busy}>Lock My Drive</button>
    </>}
    {message&&<p className="workspace-form-note" role="status">{message}</p>}
  </section>;
}

function WorkspaceLibrary({resources=[],onAdd,onDelete,saving=false}:{resources?:WorkspaceEntry[];onAdd:(item:WorkspaceEntry)=>void;onDelete:(id:string)=>void;saving?:boolean}){
  const [section,setSection]=useState('Music & BGM'),[query,setQuery]=useState(''),[kind,setKind]=useState('All types'),[fontStyleFilter,setFontStyleFilter]=useState('All styles'),[draft,setDraft]=useState({title:'',category:'Music & BGM',detail:'',href:'',provider:'',licence:'',compatibility:'',kind:'audio' as WorkspaceEntry['kind'],previewUrl:'',downloadUrl:''}),[formOpen,setFormOpen]=useState(false),[message,setMessage]=useState('');
  const [activePreview,setActivePreview]=useState<WorkspaceEntry|null>(null);
  const [soundGenre,setSoundGenre]=useState('All genres');
  const [soundQuery,setSoundQuery]=useState('');
  const [soundResults,setSoundResults]=useState<any[]>([]);
  const [soundBusy,setSoundBusy]=useState(false);
  const [soundError,setSoundError]=useState('');
  const [soundCount,setSoundCount]=useState(0);
  const [soundPage,setSoundPage]=useState(1);
  const [soundNextPage,setSoundNextPage]=useState<number|null>(null);
  useEffect(()=>{const stopOthers=(event:Event)=>{const target=event.target;if(!(target instanceof HTMLAudioElement))return;document.querySelectorAll('audio').forEach(node=>{if(node!==target&&!node.paused)node.pause();});};document.addEventListener('play',stopOthers,true);return()=>document.removeEventListener('play',stopOthers,true);},[]);
  const musicGenres=['All genres','Cinematic','Emotional','Romantic','Action','Horror','Thriller','Corporate','Ambient','Orchestral','Piano','Vlog','Wedding','Documentary','Hip Hop','Electronic','Telugu instrumental'];
  const effectGenres=['All genres','Whoosh','Impact','Riser','Boom','Ambience','Action','Horror','Suspense','Trailer','Transition','Foley','Nature','Vehicles','Crowd','UI sounds','Footsteps','Weapons','Fire','Water'];
  const soundGenres=section==='Music & BGM'?musicGenres:effectGenres;
  async function searchSounds(page=1,append=false,quickTerm?:string,quickGenre?:string){
    const base=(quickTerm??soundQuery).trim();
    const selectedGenre=quickGenre??soundGenre;
    const genre=selectedGenre==='All genres'?'':selectedGenre;
    // Freesound's query behaves like a restrictive full-text match. For Sound Effects, search the user's actual phrase first; use the selected genre only when the search box is empty.
    const effectSearch=section==='Sound Effects';
    const meaningfulBase=effectSearch?base.toLowerCase().replace(/\b(sound|sounds|effect|effects|sfx)\b/g,' ').replace(/\s+/g,' ').trim():base;
    const fallbackBase=section==='Music & BGM'?'music background score':'sound effect';
    const terms=effectSearch?(meaningfulBase||genre||fallbackBase):[base,genre].filter(Boolean).join(' ').trim()||fallbackBase;
    setSoundBusy(true);setSoundError('');
    try{
      const response=await fetch('/api/resources/sounds?query='+encodeURIComponent(terms)+'&page='+page);
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Could not load sounds.');
      setSoundResults(current=>append?[...current,...(data.results||[]).filter((item:any)=>!current.some((existing:any)=>existing.id===item.id))]:(data.results||[]));
      setSoundCount(data.count||0);setSoundPage(page);setSoundNextPage(data.nextPage||null);
    }catch(error){setSoundError(error instanceof Error?error.message:'Sound search failed.');if(!append){setSoundResults([]);setSoundCount(0);setSoundNextPage(null);}}
    finally{setSoundBusy(false);}
  }
  const sections=['Music & BGM','Sound Effects','Stock Footage','Editing Templates','Cinematic Fonts','My Drive'];
  const seeded=workspaceResources.filter(x=>['Audio Library','Stock Footage','Editing Assets'].includes(x.section)).flatMap(x=>x.cards.filter((c:any)=>!['google-fonts','google-fonts-live'].includes(c.id)).map((c:any)=>({...c,category:x.section==='Audio Library'?(c.id.includes('sfx')||c.id.includes('cinematic')||c.id.includes('impact')||c.id.includes('whoosh')||c.id.includes('movie')?'Sound Effects':'Music & BGM'):x.section==='Stock Footage'?'Stock Footage':'Editing Templates',kind:(x.section==='Audio Library'?'audio':x.section==='Stock Footage'?'video':'template') as WorkspaceEntry['kind'],licence:c.licence||'Check the provider’s current licence on the original asset page before client or commercial use.',compatibility:c.compatibility||'Check the asset page for supported software and formats.'})));
  // Keep the complete curated catalogue available: All styles shows every font; Telugu Titles filters all Telugu-tagged families.
  const cinematicFonts=[
    {id:'font-cinzel',fontFamily:'Cinzel',googleFamily:'Cinzel:wght@400;700',downloadUrl:'https://fonts.google.com/download?family=Cinzel',title:'Cinzel — Epic / Historical',provider:'Google Fonts',detail:'Roman-inspired serif for mythological, historical, royal and premium cinematic titles.',href:'https://fonts.google.com/specimen/Cinzel',tags:['Hollywood','Epic','Historical','Serif','Title'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-bebas',fontFamily:'Bebas Neue',googleFamily:'Bebas+Neue',downloadUrl:'https://fonts.google.com/download?family=Bebas%20Neue',title:'Bebas Neue — Action / Trailer',provider:'Google Fonts',detail:'Tall condensed display lettering for action trailers, teaser cards, reels and sports promos.',href:'https://fonts.google.com/specimen/Bebas+Neue',tags:['Hollywood','Action','Trailer','Condensed','Bold'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-anton',fontFamily:'Anton',googleFamily:'Anton',downloadUrl:'https://fonts.google.com/download?family=Anton',title:'Anton — Mass / Bold Titles',provider:'Google Fonts',detail:'Heavy display lettering for Tollywood-style mass titles, punchy thumbnails and promo graphics.',href:'https://fonts.google.com/specimen/Anton',tags:['Tollywood','Mass','Action','Bold','Brand'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-teko',fontFamily:'Teko',googleFamily:'Teko:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Teko',title:'Teko — Commercial Cinema',provider:'Google Fonts',detail:'Narrow, impactful display face for commercial-film titles, action promos and vertical reels.',href:'https://fonts.google.com/specimen/Teko',tags:['Tollywood','Commercial','Action','Condensed','Telugu-adjacent'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-oswald',fontFamily:'Oswald',googleFamily:'Oswald:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Oswald',title:'Oswald — Thriller / Documentary',provider:'Google Fonts',detail:'Strong condensed sans for crime, thriller, documentary, news packages and title cards.',href:'https://fonts.google.com/specimen/Oswald',tags:['Hollywood','Thriller','Crime','News','Condensed'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-cormorant',fontFamily:'Cormorant Garamond',googleFamily:'Cormorant+Garamond:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Cormorant%20Garamond',title:'Cormorant Garamond — Wedding / Romance',provider:'Google Fonts',detail:'Elegant high-contrast serif for wedding films, birthday films, invitations and emotional titles.',href:'https://fonts.google.com/specimen/Cormorant+Garamond',tags:['Wedding','Birthday','Romance','Period','Serif'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-blackops',fontFamily:'Black Ops One',googleFamily:'Black+Ops+One',downloadUrl:'https://fonts.google.com/download?family=Black%20Ops%20One',title:'Black Ops One — Gaming / Action',provider:'Google Fonts',detail:'Angular display lettering for gaming edits, action teasers and high-energy promotional titles.',href:'https://fonts.google.com/specimen/Black+Ops+One',tags:['Hollywood','Sci-Fi','Gaming','Action','Bold'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-archivo-black',fontFamily:'Archivo Black',googleFamily:'Archivo+Black',downloadUrl:'https://fonts.google.com/download?family=Archivo%20Black',title:'Archivo Black — Brand / Thumbnail',provider:'Google Fonts',detail:'Heavy, clear sans for brand promos, YouTube thumbnails, title cards and social campaigns.',href:'https://fonts.google.com/specimen/Archivo+Black',tags:['Brand','YouTube','Reels','Bold','Corporate'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-barlow-condensed',fontFamily:'Barlow Condensed',googleFamily:'Barlow+Condensed:wght@400;600;700;800',downloadUrl:'https://fonts.google.com/download?family=Barlow%20Condensed',title:'Barlow Condensed — Sports / Promo',provider:'Google Fonts',detail:'Versatile condensed family for energetic reels, event promos, sports edits and lower thirds.',href:'https://fonts.google.com/specimen/Barlow+Condensed',tags:['Action','Reels','Brand','News','Condensed'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-league-spartan',fontFamily:'League Spartan',googleFamily:'League+Spartan:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=League%20Spartan',title:'League Spartan — Modern Titles',provider:'Google Fonts',detail:'Geometric bold sans for brand films, podcast covers, YouTube titles and clean promotional graphics.',href:'https://fonts.google.com/specimen/League+Spartan',tags:['Brand','YouTube','Podcast','Corporate','Bold'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-montserrat',fontFamily:'Montserrat',googleFamily:'Montserrat:wght@400;600;700;800',downloadUrl:'https://fonts.google.com/download?family=Montserrat',title:'Montserrat — Corporate / Social',provider:'Google Fonts',detail:'Professional modern sans for brand promotions, business videos, captions and social media graphics.',href:'https://fonts.google.com/specimen/Montserrat',tags:['Brand','Corporate','YouTube','Podcast','Reels'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-poppins',fontFamily:'Poppins',googleFamily:'Poppins:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Poppins',title:'Poppins — Reels / YouTube',provider:'Google Fonts',detail:'Friendly geometric sans for reels, explainer videos, YouTube content and clean motion graphics.',href:'https://fonts.google.com/specimen/Poppins',tags:['Reels','YouTube','Podcast','Brand','Corporate'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-playfair',fontFamily:'Playfair Display',googleFamily:'Playfair+Display:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Playfair%20Display',title:'Playfair Display — Wedding / Luxury',provider:'Google Fonts',detail:'Refined editorial serif for wedding films, premium brand stories, invitations and emotional titles.',href:'https://fonts.google.com/specimen/Playfair+Display',tags:['Wedding','Birthday','Romance','Serif','Brand'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-great-vibes',fontFamily:'Great Vibes',googleFamily:'Great+Vibes',downloadUrl:'https://fonts.google.com/download?family=Great%20Vibes',title:'Great Vibes — Wedding Script',provider:'Google Fonts',detail:'Formal flowing script for wedding names, engagement films, invitations and celebratory titles.',href:'https://fonts.google.com/specimen/Great+Vibes',tags:['Wedding','Birthday','Romance','Script'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-allura',fontFamily:'Allura',googleFamily:'Allura',downloadUrl:'https://fonts.google.com/download?family=Allura',title:'Allura — Elegant Celebration',provider:'Google Fonts',detail:'Light handwritten script for birthday films, wedding names, invitations and soft title reveals.',href:'https://fonts.google.com/specimen/Allura',tags:['Wedding','Birthday','Romance','Script'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-roboto-condensed',fontFamily:'Roboto Condensed',googleFamily:'Roboto+Condensed:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Roboto%20Condensed',title:'Roboto Condensed — News / Information',provider:'Google Fonts',detail:'Highly readable condensed sans for news titles, information panels, subtitles and documentary graphics.',href:'https://fonts.google.com/specimen/Roboto+Condensed',tags:['News','Corporate','Documentary','Condensed'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-bungee',fontFamily:'Bungee',googleFamily:'Bungee',downloadUrl:'https://fonts.google.com/download?family=Bungee',title:'Bungee — Bold / Playful Promo',provider:'Google Fonts',detail:'Distinctive block display face for birthday promos, energetic reels, gaming and playful title cards.',href:'https://fonts.google.com/specimen/Bungee',tags:['Birthday','Reels','Gaming','Bold'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve',kind:'font'},
    {id:'font-noto-sans-telugu',fontFamily:'Noto Sans Telugu',googleFamily:'Noto+Sans+Telugu:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Noto%20Sans%20Telugu',title:'Noto Sans Telugu — Telugu Titles',provider:'Google Fonts',detail:'Telugu-script font for readable Telugu title cards, captions, news graphics and social videos.',href:'https://fonts.google.com/specimen/Noto+Sans+Telugu',tags:['Telugu','Tollywood','News','Reels','Corporate'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-noto-serif-telugu',fontFamily:'Noto Serif Telugu',googleFamily:'Noto+Serif+Telugu:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Noto%20Serif%20Telugu',title:'Noto Serif Telugu — Traditional / Elegant',provider:'Google Fonts',detail:'Telugu serif lettering for traditional celebrations, wedding titles and formal cultural films.',href:'https://fonts.google.com/specimen/Noto+Serif+Telugu',tags:['Telugu','Tollywood','Wedding','Birthday','Serif'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-anek-telugu',fontFamily:'Anek Telugu',googleFamily:'Anek+Telugu:wght@400;600;700',downloadUrl:'https://fonts.google.com/download?family=Anek%20Telugu',title:'Anek Telugu — Contemporary Telugu',provider:'Google Fonts',detail:'Modern variable Telugu display family for contemporary film titles, mass promos and reels.',href:'https://fonts.google.com/specimen/Anek+Telugu',tags:['Telugu','Tollywood','Mass','Action','Reels'],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-akaya-telivigala',fontFamily:'Akaya Telivigala',googleFamily:'Akaya+Telivigala',downloadUrl:'https://fonts.google.com/download?family=Akaya%20Telivigala',title:'Akaya Telivigala — Display / playful lettering',provider:'Google Fonts',detail:'Decorative rounded Telugu display style for playful promos, celebration titles and character-led edits.',href:'https://fonts.google.com/specimen/Akaya+Telivigala',tags:["Telugu","Tollywood","Birthday","Display","Playful"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-baloo-tammudu-2',fontFamily:'Baloo Tammudu 2',googleFamily:'Baloo+Tammudu+2:wght@400;500;600;700;800',downloadUrl:'https://fonts.google.com/download?family=Baloo%20Tammudu%202',title:'Baloo Tammudu 2 — Bold / friendly display',provider:'Google Fonts',detail:'Rounded bold Telugu display family for birthday trailers, fun reels, youth promos and energetic title cards.',href:'https://fonts.google.com/specimen/Baloo+Tammudu+2',tags:["Telugu","Tollywood","Birthday","Display","Bold","Reels"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-chathura',fontFamily:'Chathura',googleFamily:'Chathura:wght@400;500;600;700;800',downloadUrl:'https://fonts.google.com/download?family=Chathura',title:'Chathura — Condensed / mass display',provider:'Google Fonts',detail:'Compact geometric Telugu lettering for bold title cards, news straps and vertical promo layouts.',href:'https://fonts.google.com/specimen/Chathura',tags:["Telugu","Tollywood","Mass","Display","Condensed","News"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-dhurjati',fontFamily:'Dhurjati',googleFamily:'Dhurjati',downloadUrl:'https://fonts.google.com/download?family=Dhurjati',title:'Dhurjati — Classic / traditional',provider:'Google Fonts',detail:'Traditional Telugu letterforms for cultural, historical and period-style title treatments.',href:'https://fonts.google.com/specimen/Dhurjati',tags:["Telugu","Tollywood","Historical","Traditional","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-gidugu',fontFamily:'Gidugu',googleFamily:'Gidugu',downloadUrl:'https://fonts.google.com/download?family=Gidugu',title:'Gidugu — Classic / readable',provider:'Google Fonts',detail:'Distinct Telugu text face useful for dialogue cards, captions and traditional title treatments.',href:'https://fonts.google.com/specimen/Gidugu',tags:["Telugu","Tollywood","Traditional","News"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-gurajada',fontFamily:'Gurajada',googleFamily:'Gurajada',downloadUrl:'https://fonts.google.com/download?family=Gurajada',title:'Gurajada — Literary / vintage',provider:'Google Fonts',detail:'Literary Telugu style for vintage, period, cultural and poetic title cards.',href:'https://fonts.google.com/specimen/Gurajada',tags:["Telugu","Tollywood","Vintage","Historical","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-hind-guntur',fontFamily:'Hind Guntur',googleFamily:'Hind+Guntur:wght@300;400;500;600;700',downloadUrl:'https://fonts.google.com/download?family=Hind%20Guntur',title:'Hind Guntur — Modern / clean',provider:'Google Fonts',detail:'Clean multi-weight Telugu family for subtitles, lower thirds, news graphics and brand videos.',href:'https://fonts.google.com/specimen/Hind+Guntur',tags:["Telugu","News","Corporate","Reels","Modern"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-lakki-reddy',fontFamily:'Lakki Reddy',googleFamily:'Lakki+Reddy',downloadUrl:'https://fonts.google.com/download?family=Lakki%20Reddy',title:'Lakki Reddy — Handwritten / celebration',provider:'Google Fonts',detail:'Handwritten Telugu character for wedding invitations, birthday titles and personal name reveals.',href:'https://fonts.google.com/specimen/Lakki+Reddy',tags:["Telugu","Wedding","Birthday","Handwriting","Script"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-mallanna',fontFamily:'Mallanna',googleFamily:'Mallanna',downloadUrl:'https://fonts.google.com/download?family=Mallanna',title:'Mallanna — Traditional / title card',provider:'Google Fonts',detail:'Traditional Telugu sans style for supporting title cards, captions and regional video graphics.',href:'https://fonts.google.com/specimen/Mallanna',tags:["Telugu","Tollywood","Traditional","News"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-mandali',fontFamily:'Mandali',googleFamily:'Mandali',downloadUrl:'https://fonts.google.com/download?family=Mandali',title:'Mandali — Clean / modern',provider:'Google Fonts',detail:'Simple Telugu sans face for captions, explainer videos, lower thirds and social content.',href:'https://fonts.google.com/specimen/Mandali',tags:["Telugu","Reels","YouTube","Podcast","Corporate"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-nats',fontFamily:'NATS',googleFamily:'NATS',downloadUrl:'https://fonts.google.com/download?family=NATS',title:'NATS — Classic / supporting',provider:'Google Fonts',detail:'A traditional Telugu family to expand regional title-card and caption choices.',href:'https://fonts.google.com/specimen/NATS',tags:["Telugu","Tollywood","Traditional"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-ntr',fontFamily:'NTR',googleFamily:'NTR',downloadUrl:'https://fonts.google.com/download?family=NTR',title:'NTR — Bold / classic Telugu',provider:'Google Fonts',detail:'Strong classic Telugu lettering for regional title cards, mass-promo experiments and bold captions.',href:'https://fonts.google.com/specimen/NTR',tags:["Telugu","Tollywood","Mass","Classic"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-peddana',fontFamily:'Peddana',googleFamily:'Peddana',downloadUrl:'https://fonts.google.com/download?family=Peddana',title:'Peddana — Traditional / serif',provider:'Google Fonts',detail:'Traditional Telugu serif character for period, devotional and heritage-themed titles.',href:'https://fonts.google.com/specimen/Peddana',tags:["Telugu","Tollywood","Historical","Traditional","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-ponnala',fontFamily:'Ponnala',googleFamily:'Ponnala',downloadUrl:'https://fonts.google.com/download?family=Ponnala',title:'Ponnala — Display / decorative',provider:'Google Fonts',detail:'Decorative Telugu display face suited to stylized regional title cards and festival/celebration promos.',href:'https://fonts.google.com/specimen/Ponnala',tags:["Telugu","Tollywood","Display","Wedding","Birthday"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-ramabhadra',fontFamily:'Ramabhadra',googleFamily:'Ramabhadra',downloadUrl:'https://fonts.google.com/download?family=Ramabhadra',title:'Ramabhadra — Bold / modern title',provider:'Google Fonts',detail:'Strong Telugu sans lettering for impactful regional titles, teaser cards and mass-style promo graphics.',href:'https://fonts.google.com/specimen/Ramabhadra',tags:["Telugu","Tollywood","Mass","Action","Bold"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-ramaraja',fontFamily:'Ramaraja',googleFamily:'Ramaraja',downloadUrl:'https://fonts.google.com/download?family=Ramaraja',title:'Ramaraja — Classic / serif',provider:'Google Fonts',detail:'Elegant Telugu serif for historical, mythological, devotional and period-film title treatments.',href:'https://fonts.google.com/specimen/Ramaraja',tags:["Telugu","Tollywood","Historical","Mythological","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-ravi-prakash',fontFamily:'Ravi Prakash',googleFamily:'Ravi+Prakash',downloadUrl:'https://fonts.google.com/download?family=Ravi%20Prakash',title:'Ravi Prakash — Display / handwritten',provider:'Google Fonts',detail:'Expressive Telugu display style for custom title cards, celebration edits and expressive name reveals.',href:'https://fonts.google.com/specimen/Ravi+Prakash',tags:["Telugu","Tollywood","Display","Wedding","Birthday"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-sirivennela',fontFamily:'Sirivennela',googleFamily:'Sirivennela',downloadUrl:'https://fonts.google.com/download?family=Sirivennela',title:'Sirivennela — Literary / modern',provider:'Google Fonts',detail:'Distinctive Telugu lettering for lyrical, poetic, emotional and music-led title cards.',href:'https://fonts.google.com/specimen/Sirivennela',tags:["Telugu","Tollywood","Romance","Music","Display"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-sree-krushnadevaraya',fontFamily:'Sree Krushnadevaraya',googleFamily:'Sree+Krushnadevaraya',downloadUrl:'https://fonts.google.com/download?family=Sree%20Krushnadevaraya',title:'Sree Krushnadevaraya — Royal / historical',provider:'Google Fonts',detail:'Traditional Telugu serif character for royal, historical, mythological and heritage-style titles.',href:'https://fonts.google.com/specimen/Sree+Krushnadevaraya',tags:["Telugu","Tollywood","Historical","Mythological","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-suranna',fontFamily:'Suranna',googleFamily:'Suranna',downloadUrl:'https://fonts.google.com/download?family=Suranna',title:'Suranna — Classic / serif',provider:'Google Fonts',detail:'Traditional Telugu serif style for heritage, period, devotional and literary title cards.',href:'https://fonts.google.com/specimen/Suranna',tags:["Telugu","Tollywood","Historical","Traditional","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-suravaram',fontFamily:'Suravaram',googleFamily:'Suravaram',downloadUrl:'https://fonts.google.com/download?family=Suravaram',title:'Suravaram — Classic / serif',provider:'Google Fonts',detail:'Traditional Telugu serif lettering for literary, period and cultural title treatments.',href:'https://fonts.google.com/specimen/Suravaram',tags:["Telugu","Tollywood","Vintage","Traditional","Serif"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-tenali-ramakrishna',fontFamily:'Tenali Ramakrishna',googleFamily:'Tenali+Ramakrishna',downloadUrl:'https://fonts.google.com/download?family=Tenali%20Ramakrishna',title:'Tenali Ramakrishna — Classic / literary',provider:'Google Fonts',detail:'Literary Telugu character for vintage, cultural, comedy and period-themed title cards.',href:'https://fonts.google.com/specimen/Tenali+Ramakrishna',tags:["Telugu","Tollywood","Vintage","Comedy","Traditional"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-timmana',fontFamily:'Timmana',googleFamily:'Timmana',downloadUrl:'https://fonts.google.com/download?family=Timmana',title:'Timmana — Classic / traditional',provider:'Google Fonts',detail:'Traditional Telugu letterforms for historical, devotional and regional title-card designs.',href:'https://fonts.google.com/specimen/Timmana',tags:["Telugu","Tollywood","Historical","Traditional"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
    {id:'font-tiro-telugu',fontFamily:'Tiro Telugu',googleFamily:'Tiro+Telugu',downloadUrl:'https://fonts.google.com/download?family=Tiro%20Telugu',title:'Tiro Telugu — Editorial / literary serif',provider:'Google Fonts',detail:'Refined Telugu serif for poetic films, documentary titles, wedding films and elegant editorial graphics.',href:'https://fonts.google.com/specimen/Tiro+Telugu',tags:["Telugu","Tollywood","Romance","Wedding","Serif","Documentary"],licence:'Check the current licence on the Google Fonts specimen page before commercial use.',compatibility:'Premiere Pro · After Effects · Photoshop · DaVinci Resolve · Telugu script',kind:'font'},
  ].map((font:any)=>({...font,category:'Cinematic Fonts',kind:'font' as WorkspaceEntry['kind']}));
  useEffect(()=>{
    const id='map132-cinematic-fonts';
    document.getElementById(id)?.remove();
    if(section!=='Cinematic Fonts')return;
    const params=new URLSearchParams();
    cinematicFonts.forEach(font=>params.append('family',font.googleFamily.replace(/\+/g,' ')));
    const link=document.createElement('link');link.id=id;link.rel='stylesheet';link.href='https://fonts.googleapis.com/css2?'+params.toString()+'&display=swap';
    document.head.appendChild(link);
    return()=>{document.getElementById(id)?.remove()};
  },[section]);
  const fontStyleOptions=['All styles','Epic / Historical','Action / Trailer','Tollywood / Mass','Thriller / Crime','Romance / Wedding / Birthday','Brand / YouTube / Podcast','News / Corporate','Telugu Titles','Sci-Fi / Gaming','Condensed / Bold','Serif / Elegant'];
  const fontMatchesStyle=(card:any)=>{
    if(fontStyleFilter==='All styles')return true;
    const tags=(card.tags||[]).map((tag:string)=>tag.toLowerCase());
    const family=String(card.fontFamily||'').toLowerCase();
    const groups:Record<string,string[]>={'Epic / Historical':['epic','historical'],'Action / Trailer':['action','trailer'],'Tollywood / Mass':['tollywood','mass','commercial'],'Thriller / Crime':['thriller','crime'],'Romance / Wedding / Birthday':['romance','wedding','birthday','period','script'],'Brand / YouTube / Podcast':['brand','youtube','podcast','reels'],'News / Corporate':['news','corporate','documentary'],'Telugu Titles':['telugu'],'Sci-Fi / Gaming':['sci-fi','futuristic','gaming']};
    if(groups[fontStyleFilter])return groups[fontStyleFilter].some(tag=>tags.includes(tag));
    if(fontStyleFilter==='Condensed / Bold')return tags.includes('condensed')||tags.includes('bold');
    if(fontStyleFilter==='Serif / Elegant')return tags.includes('serif')||tags.includes('script')||['cinzel','cormorant garamond','playfair display'].includes(family);
    return true;
  };
  const all=[...seeded,...cinematicFonts,...resources.filter(x=>['Music & BGM','Sound Effects','Stock Footage','Editing Templates','Cinematic Fonts'].includes(x.category))];
  // Audio libraries use live Freesound search only; hide the old static provider/resource cards.
  const cards=section==='Cinematic Fonts'
    ? [...cinematicFonts,...resources.filter(c=>c.category==='Cinematic Fonts')]
    : (section==='Music & BGM'||section==='Sound Effects')
      ? resources.filter(c=>c.category===section)
      : all.filter(c=>c.category===section);
  const visible=cards.filter(c=>(c.title+' '+(c.detail||'')+' '+(c.provider||'')+' '+(c.tags||[]).join(' ')).toLowerCase().includes(query.toLowerCase())&&(section==='Cinematic Fonts'?fontMatchesStyle(c):(kind==='All types'||c.kind===kind)));
  function submit(e:React.FormEvent){e.preventDefault();const href=safeLink(draft.href);if(!href){setMessage('Enter a valid https:// resource URL.');return}if(!draft.title.trim()||!draft.licence.trim()){setMessage('Title and licence notes are required.');return}const previewUrl=draft.previewUrl?safeLink(draft.previewUrl):'';const downloadUrl=draft.downloadUrl?safeLink(draft.downloadUrl):'';if((draft.previewUrl&&!previewUrl)||(draft.downloadUrl&&!downloadUrl)){setMessage('Preview / download URL must be a valid https:// URL.');return}onAdd({...draft,id:crypto.randomUUID(),href,previewUrl,downloadUrl,tags:draft.category.split(' ')});setDraft({title:'',category:'Audio Library',detail:'',href:'',provider:'',licence:'',compatibility:'',kind:'audio',previewUrl:'',downloadUrl:''});setMessage('');setFormOpen(false)}
  return <section className="workspace-library">
    <div className="workspace-heading"><div><p className="kicker">MAP132 / PRIVATE PRODUCTION LIBRARY</p><h2>Editor Workspace</h2><p>Only the resources used in MAP132 client edits. Search, preview, play/pause and download without extra clutter.</p></div><button className="gold-button" type="button" onClick={()=>setFormOpen(v=>!v)}><Plus size={16}/>{formOpen?'Close':'Add resource'}</button></div>
    <div className="workspace-stats"><span><b>{all.length}</b> RESOURCES</span><span><b>5</b> ESSENTIAL LIBRARIES</span></div>
    {formOpen&&<form className="workspace-add-form" onSubmit={submit}><div className="card-heading"><div><p className="kicker">LIBRARY MANAGEMENT</p><h3>Add a resource</h3></div></div>
      <div className="form-row"><label>Resource title<input required value={draft.title} onChange={e=>setDraft(v=>({...v,title:e.target.value}))} placeholder="e.g. Telugu action trailer BGM"/></label><label>Library<select value={draft.category} onChange={e=>setDraft(v=>({...v,category:e.target.value}))}>{sections.filter(x=>x!=='Workspace Home').map(x=><option key={x}>{x}</option>)}</select></label></div>
      <div className="form-row"><label>Resource type<select value={draft.kind} onChange={e=>setDraft(v=>({...v,kind:e.target.value as WorkspaceEntry['kind']}))}><option value="audio">Music / SFX</option><option value="video">Video / footage</option><option value="image">Image / graphics</option><option value="template">Template / motion</option><option value="font">Cinematic font</option></select></label><label>Provider<input value={draft.provider} onChange={e=>setDraft(v=>({...v,provider:e.target.value}))} placeholder="Provider name"/></label></div>
      <label>Original resource page<input required type="url" value={draft.href} onChange={e=>setDraft(v=>({...v,href:e.target.value}))} placeholder="https://…"/></label>
      <label>Direct preview media URL (MP3 / MP4 / image)<input type="url" value={draft.previewUrl} onChange={e=>setDraft(v=>({...v,previewUrl:e.target.value}))} placeholder="Only a real playable media-file URL"/></label>
      <label>Direct download URL (optional)<input type="url" value={draft.downloadUrl} onChange={e=>setDraft(v=>({...v,downloadUrl:e.target.value}))} placeholder="Only a real downloadable file URL"/></label>
      <label>Description<textarea rows={2} value={draft.detail} onChange={e=>setDraft(v=>({...v,detail:e.target.value}))} placeholder="Genre, mood, duration, resolution…"/></label>
      <div className="form-row"><label>Software / format compatibility<input value={draft.compatibility} onChange={e=>setDraft(v=>({...v,compatibility:e.target.value}))} placeholder="Premiere Pro · After Effects · MP3"/></label><label>Licence notes<input required value={draft.licence} onChange={e=>setDraft(v=>({...v,licence:e.target.value}))} placeholder="Exact licence / permitted use…"/></label></div>
      <p className="workspace-form-note">Do not paste a catalogue/search URL as a preview or download. Those fields must point to the actual media file. Third-party stock files stay on their provider unless the licence expressly permits hosting.</p>
      <button className="gold-button" type="submit" disabled={saving}><Save size={15}/>{saving?'Saving…':'Save to library'}</button>{message&&<p className="error-text">{message}</p>}
    </form>}
    <nav className="workspace-library-nav" aria-label="Editing resource libraries">
      {sections.map(name=><button type="button" key={name} className={section===name?'selected':''} aria-current={section===name?'page':undefined} onClick={()=>{setSection(name);setQuery('');setKind('All types');setFontStyleFilter('All styles')}}>{name}</button>)}
    </nav>
    {section==='My Drive'&&<MyDriveAssetsPanel/>}\n    {(section==='Sound Effects'||section==='Music & BGM')&&<section className="workspace-live-search">
      <div className="workspace-section-title"><div><p className="kicker">AUDIO LIBRARY</p><h3>{section==='Music & BGM'?'Find music':'Find sounds'}</h3></div><span>{soundCount.toLocaleString()} MATCHES</span></div>
      <div className="workspace-filterbar"><input aria-label="Search sound effects" value={soundQuery} onChange={e=>setSoundQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')searchSounds()}} placeholder={section==='Music & BGM'?'Search music…':'Search sound effects…'}/>{section==='Music & BGM'&&<select aria-label="Filter music genre" value={soundGenre} onChange={e=>setSoundGenre(e.target.value)}>{soundGenres.map(g=><option key={g}>{g}</option>)}</select>}<button type="button" className="gold-button" onClick={()=>searchSounds(1,false)} disabled={soundBusy}>{soundBusy?'Searching…':'Search'}</button></div>
      {section==='Sound Effects'&&<div className="workspace-cinematic-filters" aria-label="Sound effect categories" style={{display:'flex',flexWrap:'wrap',gap:8,margin:'12px 0 16px'}}>
        {[
          ['All',''],
          ['Whoosh','whoosh'],
          ['Riser','riser'],
          ['Impact','impact hit'],
          ['Boom','cinematic boom'],
          ['Suspense','suspense horror'],
          ['Ambience','ambience foley'],
          ['Logo Reveal','logo reveal']
        ].map(([label,term])=><button key={label} type="button" className={(soundQuery.toLowerCase()===term.toLowerCase()||(label==='All'&&!soundQuery))?'selected':''} onClick={()=>{setSoundGenre('All genres');setSoundQuery(term);searchSounds(1,false,term,'All genres');}}>{label}</button>)}
      </div>}
      {section==='Music & BGM'&&<div className="workspace-cinematic-filters" aria-label="Trailer BGM categories" style={{display:'flex',flexWrap:'wrap',gap:8,margin:'12px 0 16px'}}>
        {[
          ['Epic Trailer','epic cinematic trailer'],
          ['Action / Heroic','action heroic orchestral'],
          ['Mass Elevation','heroic powerful cinematic'],
          ['Dark / Suspense','dark suspense tension'],
          ['Emotional','emotional piano strings'],
          ['Orchestral','orchestral cinematic'],
          ['Riser / Build-up','cinematic riser build up'],
          ['All Music','']
        ].map(([label,term])=><button key={label} type="button" className={(soundQuery.toLowerCase()===term.toLowerCase()||(label==='All Music'&&!soundQuery))?'selected':''} onClick={()=>{setSoundGenre('All genres');setSoundQuery(term);searchSounds(1,false,term,'All genres');}}>{label}</button>)}
      </div>}
      {section==='Music & BGM'&&<div className="workspace-card-actions" style={{display:'flex',flexWrap:'wrap',gap:8,margin:'0 0 14px'}}>
        <a className="gold-button" href="https://www.youtube.com/audiolibrary" target="_blank" rel="noreferrer">YouTube Audio Library ↗</a>
        <a href="https://mixkit.co/free-stock-music/" target="_blank" rel="noreferrer">Mixkit Free Music ↗</a>
        <a href="https://pixabay.com/music/" target="_blank" rel="noreferrer">Pixabay Music ↗</a>
      </div>}
      <p className="workspace-form-note">Film-style sound searches across Freesound. Results are filtered to CC0 and Creative Commons Attribution licences; CC BY requires creator credit. Availability depends on the source catalogue, so try related terms if a filter returns no eligible preview.</p>
      {soundError&&<p className="error-text">{soundError}</p>}
      {soundResults.length>0&&<><div className="workspace-resource-grid" style={{gridTemplateColumns:'1fr',gap:8}}>{soundResults.map(sound=><SoundResultCard key={sound.id} sound={sound}/>)}</div><div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',padding:'12px 0'}}><span>{soundResults.length.toLocaleString()} loaded · {soundCount.toLocaleString()} provider matches</span>{soundNextPage&&<button type="button" className="gold-button" onClick={()=>searchSounds(soundNextPage!,true)} disabled={soundBusy}>{soundBusy?'Loading…':'Load more sounds'}</button>}</div></>}
      {!soundBusy&&!soundError&&soundResults.length===0&&<div className="workspace-empty"><b>No eligible previews on this page yet</b><p>Try another search term or category. Some results are excluded because of their licence.</p></div>}
      {soundResults.length===0&&soundNextPage!==null&&<div style={{display:'flex',justifyContent:'center',padding:'10px 0 18px'}}><button type="button" className="gold-button" onClick={()=>searchSounds(soundNextPage,false)} disabled={soundBusy}>{soundBusy?'Loading…':'Load more eligible sounds'}</button></div>}
    </section>}
    {section!=='Sound Effects'&&section!=='Music & BGM'&&section!=='My Drive'&&<div className="workspace-results workspace-page">
      <div className="workspace-filterbar"><input aria-label={section==='Cinematic Fonts'?'Search fonts':'Search resources'} value={query} onChange={e=>setQuery(e.target.value)} placeholder={section==='Music & BGM'?'Search music…':section==='Sound Effects'?'Search sound effects…':section==='Cinematic Fonts'?'Search fonts by name, style or movie mood…':section==='Stock Footage'?'Search footage by subject or format…':section==='Editing Templates'?'Search templates by title or software…':'Search resources…'}/>{section==='Cinematic Fonts'?<select aria-label="Filter fonts by cinematic style" value={fontStyleFilter} onChange={e=>setFontStyleFilter(e.target.value)}>{fontStyleOptions.map(style=><option key={style}>{style}</option>)}</select>:<select aria-label="Filter by resource type" value={kind} onChange={e=>setKind(e.target.value)}><option>All types</option><option value="audio">Music / SFX</option><option value="video">Video / footage</option><option value="image">Images</option><option value="template">Templates</option><option value="font">Cinematic fonts</option><option value="other">Tools / other</option></select>}</div>
      <div className="workspace-section-title"><div><h3>{section}</h3></div><span>{visible.length} ITEMS</span></div>
      <div className="workspace-resource-grid">{visible.map((card:any)=><article className="workspace-resource-card" key={card.id}>
        <div className="workspace-card-top"><span>{card.provider||card.category}</span></div>
        
        {card.kind==='font'&&<div className="workspace-font-preview" style={{border:'1px solid rgba(214,174,99,.24)',borderRadius:14,padding:'18px 14px',margin:'12px 0',background:'linear-gradient(135deg,rgba(214,174,99,.10),rgba(10,12,18,.55))',textAlign:'center',overflow:'hidden'}}><span style={{display:'block',fontSize:10,letterSpacing:2,color:'#c8a76b',marginBottom:12}}>LIVE FONT PREVIEW</span><strong style={{display:'block',fontFamily:`"${card.fontFamily}",sans-serif`,fontSize:'clamp(25px,4vw,42px)',lineHeight:1.12,overflowWrap:'anywhere',color:'#f6ead4'}}>{(card.tags||[]).includes('Telugu')?'మన సినిమా కథ':'THE FINAL CHAPTER'}</strong><span style={{display:'block',fontFamily:`"${card.fontFamily}",sans-serif`,fontSize:18,marginTop:10,color:'#d6c5a6'}}>MAP132 DIGITALS</span></div>}
        {card.previewUrl&&<div className="workspace-media-preview">{card.kind==='audio'?<><audio controls preload="none" src={safeLink(card.previewUrl)}/></>:card.kind==='video'?<video controls preload="metadata" playsInline src={safeLink(card.previewUrl)}/>:<img src={safeLink(card.previewUrl)} alt={card.title}/>}</div>}
        <h4>{card.title}</h4><p>{card.detail||'Open the provider page to explore this resource.'}</p>
        <div className="workspace-card-meta"><span>{card.kind||'resource'}</span><span>{card.compatibility||'Check formats on source'}</span></div>
        <div className="workspace-card-tags">{(card.tags||[]).slice(0,5).map((tag:string)=><span key={tag}>{tag}</span>)}</div>
        <details><summary>Licence & usage notes</summary><p>{card.licence||'Check the provider terms before use.'}</p></details>
        <div className="workspace-card-actions">{card.previewUrl&&<button type="button" onClick={()=>setActivePreview(card)}>Open preview</button>}{card.kind==='font'&&card.downloadUrl&&<a href={card.downloadUrl} target="_blank" rel="noreferrer" className="gold-button">Download font (.zip) ↓</a>}{card.kind!=='font'&&card.downloadUrl&&<a href={safeLink(card.downloadUrl)} download>Download file</a>}{card.kind!=='font'&&<a href={safeLink(card.href||'')} target="_blank" rel="noreferrer">Browse official library ↗</a>}{resources.some(x=>x.id===card.id)&&<button type="button" onClick={()=>onDelete(card.id)}>Remove</button>}</div>
      </article>)}</div>
      {visible.length===0&&<div className="workspace-empty"><Film size={26}/><b>{section==='Cinematic Fonts'?'No fonts match these filters':'No resources in this library yet'}</b><p>{section==='Cinematic Fonts'?'Try a different style or clear the search text.':'Try another library.'}</p></div>}
    </div>}
    {(section==='Sound Effects'||section==='Music & BGM')&&<p className="workspace-footnote"><ShieldCheck size={15}/> Audio search currently shows Freesound CC0 and CC BY results only. CC BY requires creator attribution; CC BY-NC and other non-commercial licences are excluded. Preview is streamed from the source; use the source page for its permitted download.</p>}
    {activePreview&&<div className="workspace-preview-modal" role="dialog" aria-modal="true" aria-label={activePreview.title} onClick={()=>setActivePreview(null)}><div className="workspace-preview-dialog" onClick={e=>e.stopPropagation()}><button type="button" className="workspace-preview-close" onClick={()=>setActivePreview(null)}>Close ✕</button><p className="kicker">{activePreview.provider||'MAP132 RESOURCE PREVIEW'}</p><h3>{activePreview.title}</h3>{activePreview.kind==='audio'?<audio controls autoPlay src={safeLink(activePreview.previewUrl||'')}/>:activePreview.kind==='video'?<video controls autoPlay playsInline src={safeLink(activePreview.previewUrl||'')}/>:<img src={safeLink(activePreview.previewUrl||'')} alt={activePreview.title}/>}<p>{activePreview.detail}</p><div className="workspace-card-actions">{activePreview.downloadUrl&&<a href={safeLink(activePreview.downloadUrl)} download>Download file</a>}<a href={safeLink(activePreview.href)} target="_blank" rel="noreferrer">Open original resource page ↗</a></div></div></div>}
  </section>;
}

function WorkspaceStandalone(){
  const [resources,setResources]=useState<WorkspaceEntry[]>(()=>{try{return JSON.parse(localStorage.getItem('map132-private-workspace-resources')||'[]')}catch{return[]}});
  useEffect(()=>{localStorage.setItem('map132-private-workspace-resources',JSON.stringify(resources));},[resources]);
  return <main className="admin-main" style={{minHeight:'100vh',maxWidth:1500,margin:'0 auto'}}>
    <div className="admin-top"><div><p className="kicker">MAP132 DIGITALS / PRIVATE EDITING AREA</p><h1>Editor Workspace</h1><p>Personal editing resources. Admin dashboard remains separately protected.</p></div><div className="workspace-top-actions"><a className="dashboard-shortcut" href="#admin"><LayoutDashboard size={15}/> Dashboard</a><a className="back-link" href="#top">← Public website</a></div></div>
    <WorkspaceLibrary resources={resources} onAdd={item=>setResources(v=>[item,...v])} onDelete={id=>setResources(v=>v.filter(x=>x.id!==id))}/>
  </main>;
}


function FeedbackWidget({ logoUrl = DEFAULT_BRAND_LOGO }: { logoUrl?: string }){
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),[kind,setKind]=useState<'Website Experience'|'Work feedback'>('Work feedback'),[service,setService]=useState(''),[rating,setRating]=useState(0),[message,setMessage]=useState(''),[email,setEmail]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState(''),[sealed,setSealed]=useState(false),[reply,setReply]=useState('');
 const [expanded,setExpanded]=useState(true);
 const sealAudioRef=useRef<AudioContext|null>(null);
 const websiteAspects=['Design & appearance','Easy navigation','Mobile experience','Loading speed','Content clarity','Overall experience'];
 const [aspects,setAspects]=useState<string[]>([]);
 useEffect(()=>{
  const openFeedback=()=>{setClosing(false);setOpen(true);setResult('');setSealed(false);};
  const initial=window.setTimeout(()=>setExpanded(false),3000);
  window.addEventListener('map132-open-feedback',openFeedback);
  return ()=>{window.clearTimeout(initial);window.removeEventListener('map132-open-feedback',openFeedback);if(sealAudioRef.current&&sealAudioRef.current.state!=='closed')void sealAudioRef.current.close().catch(()=>{});};
 },[]);
 function playSealSound(context:AudioContext|null){
  if(!context||context.state!=='running')return;
  const now=context.currentTime,length=Math.max(1,Math.floor(context.sampleRate*.12));
  const buffer=context.createBuffer(1,length,context.sampleRate),samples=buffer.getChannelData(0);
  for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*(1-i/length);
  const crackle=context.createBufferSource();crackle.buffer=buffer;
  const filter=context.createBiquadFilter();filter.type='bandpass';filter.frequency.setValueAtTime(1050,now);filter.Q.setValueAtTime(.8,now);
  const crackleGain=context.createGain();crackleGain.gain.setValueAtTime(.001,now);crackleGain.gain.linearRampToValueAtTime(.13,now+.012);crackleGain.gain.exponentialRampToValueAtTime(.001,now+.12);
  crackle.connect(filter);filter.connect(crackleGain);crackleGain.connect(context.destination);crackle.start(now);
  const thump=context.createOscillator(),thumpGain=context.createGain();thump.type='sine';thump.frequency.setValueAtTime(118,now);thump.frequency.exponentialRampToValueAtTime(43,now+.19);
  thumpGain.gain.setValueAtTime(.001,now);thumpGain.gain.linearRampToValueAtTime(.2,now+.009);thumpGain.gain.exponentialRampToValueAtTime(.001,now+.2);
  thump.connect(thumpGain);thumpGain.connect(context.destination);thump.start(now);thump.stop(now+.21);
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy)return;
  let audioContext:AudioContext|null=null;
  try{audioContext=sealAudioRef.current;if(!audioContext||audioContext.state==='closed'){audioContext=new AudioContext();sealAudioRef.current=audioContext;}if(audioContext.state==='suspended')void audioContext.resume().catch(()=>{});}catch{audioContext=null;}
  setBusy(true);setResult('');
  try{const response=await api.post('/api/feedback',{kind,service:kind==='Work feedback'?service:'',rating,message,email,publicConsent:true,aspects:kind==='Website Experience'?aspects:[]});setReply(response.data.reply||'');setMessage('');setEmail('');setService('');setRating(0);setAspects([]);setSealed(true);playSealSound(audioContext);}
  catch(error){setResult(error instanceof Error?error.message:'Could not send feedback. Please try again.');}
  finally{setBusy(false);}
 }
 function closeFeedback(){if(open&&!closing)setClosing(true);}
 const ready=rating>0&&message.trim().length>0&&(kind==='Website Experience'||!!service);
 return <><button type="button" className={`feedback-launch royal-feedback-launch ${expanded?'is-expanded':'is-collapsed'} ${open?'is-form-open':''}`} onClick={()=>{if(open){closeFeedback();return;}setClosing(false);setOpen(true);setResult('');setSealed(false);}} aria-label={open?'Close feedback form':'Give feedback'} title={open?'Close feedback':'Feedback'} aria-haspopup="dialog" aria-expanded={open&&!closing}><span className="feedback-mark" aria-hidden="true">F</span><span className="feedback-launch-text" aria-hidden={!expanded}>Feedback</span></button>{open&&<div className={`feedback-scrim feedback-studio-scrim ${closing?'is-closing':''}`} onAnimationEnd={event=>{if(event.target===event.currentTarget&&closing){setOpen(false);setClosing(false);setSealed(false);setResult('');}}}><section className={`feedback-drawer feedback-studio ${sealed?'is-sealed':''} ${closing?'is-closing':''}`} role="dialog" aria-modal="true" aria-labelledby="feedback-title"><div className="feedback-studio-brand">{logoUrl&&<img src={logoUrl} alt="MAP132 DIGITALS" onError={event => { if (logoUrl === DEFAULT_BRAND_LOGO) event.currentTarget.src = LEGACY_BRAND_LOGO; }}/>}<div className="feedback-studio-brand-actions"><button type="button" className="feedback-close" onClick={closeFeedback} aria-label="Close feedback"><X size={19}/></button></div></div>{sealed?<div className="feedback-seal-success" role="status" aria-live="polite"><p className="feedback-seal-eyebrow">YOUR FEEDBACK IS SEALED</p><div className="feedback-seal-stage" aria-hidden="true"><span className="feedback-seal-ring"></span><span className="feedback-seal-wax">{logoUrl&&<img src={logoUrl} alt="" onError={event => { if (logoUrl === DEFAULT_BRAND_LOGO) event.currentTarget.src = LEGACY_BRAND_LOGO; }}/>}</span><span className="feedback-seal-glint"></span></div><h2 id="feedback-title">Thank you for your <em>feedback.</em></h2><p>Your thoughts help MAP132 DIGITALS create a better experience.</p>{reply&&<div className="feedback-auto-reply"><span>MAP132 DIGITALS RESPONSE</span><p>{reply}</p></div>}<span className="feedback-seal-signoff">MAP132 DIGITALS</span><button type="button" className="feedback-seal-close" onClick={closeFeedback}>Return to the studio</button></div>:<><div className="feedback-drawer-head"><div><p className="kicker">MAP132 DIGITALS / FEEDBACK STUDIO</p><h2 id="feedback-title">Your voice. <em>Our next frame.</em></h2><p>Tell us about your experience. Every note helps us improve.</p></div></div><form onSubmit={submit}><label className="feedback-label">WHAT WOULD YOU LIKE TO REVIEW?</label><div className="feedback-category-grid" role="group" aria-label="Feedback category"><button type="button" className={kind==='Work feedback'?'selected':''} aria-pressed={kind==='Work feedback'} onClick={()=>{setKind('Work feedback');setAspects([]);setRating(0);}}><span className="feedback-category-icon"><Clapperboard size={28} strokeWidth={1.6}/></span><strong>Video Editing Services</strong><small>Editing quality, creativity & final output</small></button><button type="button" className={kind==='Website Experience'?'selected':''} aria-pressed={kind==='Website Experience'} onClick={()=>{setKind('Website Experience');setService('');setRating(0);}}><span className="feedback-category-icon"><MonitorSmartphone size={28} strokeWidth={1.6}/></span><strong>Website Experience</strong><small>Design, navigation & overall website feel</small></button></div>{kind==='Work feedback'&&<><label className="feedback-label" htmlFor="feedback-service">WHICH SERVICE ARE YOU REVIEWING?</label><select id="feedback-service" value={service} onChange={e=>setService(e.target.value)} required><option value="">Choose the work you saw</option>{['Cinematic Trailers','Wedding / B’Day','Advertisements','AI Services','Insta Reels','YouTube Related','Overall Studio Experience'].map(x=><option key={x} value={x}>{x}</option>)}</select></>}{kind==='Website Experience'&&<><label className="feedback-label">WHICH PART WOULD YOU LIKE TO COMMENT ON? <span className="feedback-optional">(OPTIONAL)</span></label><div className="feedback-aspects">{websiteAspects.map(x=><button type="button" key={x} className={aspects.includes(x)?'selected':''} aria-pressed={aspects.includes(x)} onClick={()=>setAspects(v=>v.includes(x)?v.filter(a=>a!==x):[...v,x])}>{x}</button>)}</div></>}<label className="feedback-label">HOW WOULD YOU RATE {kind==='Website Experience'?'YOUR EXPERIENCE':'OUR WORK'}?</label><div className="feedback-stars" role="group" aria-label="Rating">{[1,2,3,4,5].map(n=><button key={n} type="button" onClick={()=>setRating(n)} aria-label={n+' star'+(n===1?'':'s')} aria-pressed={rating===n} className={rating>0&&n<=rating?'active':''}>★</button>)}</div><label className="feedback-label" htmlFor="feedback-message">YOUR FEEDBACK</label><textarea id="feedback-message" value={message} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit();}}} minLength={1} maxLength={2000} required placeholder={kind==='Website Experience'?'What did you like about the website? What could be clearer or better?':'Share your thoughts on the edit, storytelling, colour, sound, pacing or final result…'} rows={4}/><div className="feedback-count">{message.length}/2000</div><label className="feedback-label" htmlFor="feedback-email">EMAIL (OPTIONAL)</label><input id="feedback-email" type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="Only if you’d like a reply"/><button className="feedback-submit" type="submit" disabled={busy||!ready}>{busy?'Sending…':'Send feedback'} <Send size={15}/></button><p className="feedback-submit-hint" aria-live="polite">{busy?'Sending your feedback…':kind==='Work feedback'&&!service?'Choose a service to enable submission.':rating===0?'Select a star rating to continue.':!message.trim()?'Write a short note to enable submission.':'Ready to send.'}</p>{result&&<p className="feedback-error" role="status">{result}</p>}<p className="feedback-privacy">Genuine feedback, including critical reviews, is displayed without changing your words. Your approximate country is derived from your connection for private website-reach insights and is visible only in the admin inbox; your IP address is not stored with your feedback. Please do not include passwords or sensitive personal information.</p></form></>}</section></div>}</>;
}

function AdminApp() {
  const [loggedIn,setLoggedIn] = useState(false);
  const [checking,setChecking] = useState(true);
  const [password,setPassword] = useState('');
  const [showPassword,setShowPassword] = useState(false);
  const [error,setError] = useState('');
  const [content,setContent] = useState<Content>(defaults);
  const [tab,setTab] = useState<'profile'|'skills'|'portfolio'|'logo'|'social'|'workspace'|'enquiries'|'feedback'>(window.location.hash === '#workspace' ? 'workspace' : 'portfolio');
   const [enquiries,setEnquiries] = useState<Enquiry[]>([]);
  const [feedback,setFeedback] = useState<FeedbackEntry[]>([]);
  const [saving,setSaving] = useState(false);
  const [notice,setNotice] = useState('');
  const [category,setCategory] = useState(categories[0]);
  const [description,setDescription] = useState('');
  const [mediaUrl,setMediaUrl] = useState('');
  const [file,setFile] = useState<File|null>(null);
  const [logoFile,setLogoFile] = useState<File|null>(null);
  const [logoPreview,setLogoPreview] = useState('');
   const [localPreviewUrl,setLocalPreviewUrl] = useState('');
  const [previewRuntime,setPreviewRuntime] = useState('');
   useEffect(()=>{if(!file){setLocalPreviewUrl('');setPreviewRuntime('');return;}const url=URL.createObjectURL(file);setLocalPreviewUrl(url);return()=>URL.revokeObjectURL(url);},[file]);
  useEffect(()=>{if(!logoFile){setLogoPreview('');return;}const url=URL.createObjectURL(logoFile);setLogoPreview(url);return()=>URL.revokeObjectURL(url);},[logoFile]);
  const [source,setSource] = useState<'youtube'|'drive'|'other'>('youtube');
  const [uploading,setUploading] = useState(false);
  useEffect(()=>{ api.get('/api/admin/session').then(()=>setLoggedIn(true)).catch(()=>setLoggedIn(false)).finally(()=>setChecking(false)); },[]);
  useEffect(()=>{ if(loggedIn) api.get('/api/portfolio').then(r=>{const incoming=r.data.content||{};setContent({...defaults,...incoming,logoHidden:incoming.logoHidden===true,logoUrl:incoming.logoHidden===true?'':(incoming.logoUrl||DEFAULT_BRAND_LOGO),profile:{...defaults.profile,...(incoming.profile||{}),youtube:(incoming.profile?.youtube||'').trim()||defaults.profile.youtube},skills:Array.isArray(incoming.skills)?incoming.skills:defaults.skills,items:Array.isArray(incoming.items)?incoming.items:[],resources:Array.isArray(incoming.resources)?incoming.resources:[]});}).catch(()=>setError('Could not load portfolio content.')); },[loggedIn]);
  useEffect(()=>{if(loggedIn&&tab==='enquiries')api.get('/api/admin/enquiries').then(r=>setEnquiries(r.data.enquiries||[])).catch(error=>setError(error instanceof Error?error.message:'Could not load enquiries.'));},[loggedIn,tab]);
  useEffect(()=>{if(loggedIn&&tab==='feedback')api.get('/api/admin/feedback').then(r=>setFeedback(r.data.feedback||[])).catch(error=>setError(error instanceof Error?error.message:'Could not load feedback.'));},[loggedIn,tab]);
  async function login(e:React.FormEvent){e.preventDefault();setError('');try{await api.post('/api/admin/login',{password});setLoggedIn(true);setPassword('');}catch(error){setError(error instanceof Error?error.message:'Could not sign in. Please try again.');}}
  async function save(next=content){setSaving(true);setError('');try{await api.put('/api/admin/content',next);setContent(next);setNotice('Changes saved and published.');setTimeout(()=>setNotice(''),3500);return true;}catch(error){const message=error instanceof Error?error.message:'Unknown save error';setError('Save failed: '+message);return false;}finally{setSaving(false);}}
  async function saveLogo(){if(!logoFile){setError('Choose a new logo image first.');return;}if(!['image/png','image/jpeg','image/webp'].includes(logoFile.type)){setError('Use a PNG, JPG or WebP image.');return;}if(logoFile.size>5*1024*1024){setError('Logo image must be 5 MB or smaller.');return;}setUploading(true);setError('');try{const uploaded=await api.upload('/api/admin/upload-logo',logoFile);const next={...content,logoPath:uploaded.data.path,logoUrl:'/media/'+encodeURIComponent(uploaded.data.path),logoHidden:false};const saved=await save(next);if(saved){setLogoFile(null);setNotice('Website logo updated. Header, favicon and share preview now use the new image.');}}catch(error){setError(error instanceof Error?error.message:'Could not upload the logo.');}finally{setUploading(false);}}
  async function removeWebsiteLogo(){if(!window.confirm('Remove the logo from the entire website, including header, footer, loading areas, favicon, feedback seal and social previews? You can upload a new logo later.'))return;const next={...content,logoPath:'',logoUrl:'',logoHidden:true};if(await save(next)){setLogoFile(null);setNotice('Website logo removed everywhere. Upload a new logo to restore it across the site.');}}
async function removeItem(item:Item){if(!confirm('Delete this portfolio item?'))return;const next={...content,items:content.items.filter(x=>x.id!==item.id)};await save(next);if(item.path)api.post('/api/admin/delete-media',{path:item.path}).catch(()=>{});}
  async function removeEnquiry(item:Enquiry){if(!confirm('Delete this enquiry from the inbox?'))return;try{await api.delete('/api/admin/enquiries/'+encodeURIComponent(item.id));setEnquiries(list=>list.filter(x=>x.id!==item.id));setNotice('Enquiry deleted.');setTimeout(()=>setNotice(''),3000);}catch(error){setError(error instanceof Error?error.message:'Could not delete enquiry.');}}
  async function setFeedbackPublished(item:FeedbackEntry,published:boolean){if(published&&!item.publicConsent&&!window.confirm('Has this client explicitly agreed to display this review publicly? Continue only if the client has given permission. Their email will remain private.'))return;const action=published?(item.publicConsent?'publish':'publish-with-consent'):'unpublish';try{await api.post('/api/admin/feedback/'+encodeURIComponent(item.id)+'/'+action,{});setFeedback(list=>list.map(x=>x.id===item.id?{...x,published,publicConsent:published?true:x.publicConsent,consentSource:published&&!item.publicConsent?'admin-confirmed':x.consentSource}:x));setNotice(published?'Review published on the website.':'Review removed from the website.');setTimeout(()=>setNotice(''),3000);}catch(error){setError(error instanceof Error?error.message:'Could not update review publication.');}}
  async function removeFeedback(item:FeedbackEntry){if(!confirm('Delete this feedback entry?'))return;try{await api.delete('/api/admin/feedback/'+encodeURIComponent(item.id));setFeedback(list=>list.filter(x=>x.id!==item.id));setNotice('Feedback deleted.');setTimeout(()=>setNotice(''),3000);}catch(error){setError(error instanceof Error?error.message:'Could not delete feedback.');}}
  async function logout(){try{await api.post('/api/admin/logout',{});}finally{setLoggedIn(false);window.location.hash='#top';}}
  if(checking)return <div className="admin-loading">Checking secure admin session…</div>;
  if(!loggedIn)return <div className="login-screen"><div className="login-card"><a className="wordmark" href="#top"><BrandLogo src={content.logoHidden ? '' : (content.logoUrl || DEFAULT_BRAND_LOGO)}/></a><div className="login-icon"><ShieldCheck size={25}/></div><p className="kicker">PRIVATE STUDIO ACCESS</p><h1>Admin <em>Dashboard.</em></h1><p>Sign in to manage your portfolio, skills and contact links.</p><form onSubmit={login}><label>Admin password<span className="login-password-field"><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password" placeholder="Enter your password"/><button type="button" className="password-visibility" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label><button className="gold-button" type="submit">Secure sign in <ArrowRight size={16}/></button></form>{error&&<p className="error-text">{error}</p>}<a className="back-link" href="#top">← Back to website</a></div></div>;
  const updateProfile=(key:keyof Content['profile'],value:string)=>setContent(c=>({...c,profile:{...c.profile,[key]:value}}));
  return <div className="admin-shell"><aside className="admin-side"><a className="wordmark" href="#top"><BrandLogo src={content.logoHidden ? '':(content.logoUrl || DEFAULT_BRAND_LOGO)}/></a><p className="admin-eyebrow">STUDIO CONTROL</p>{(['portfolio','logo','profile','skills','social','workspace','enquiries','feedback'] as const).map(t=><button key={t} className={tab===t?'admin-nav active':'admin-nav'} onClick={()=>setTab(t)}>{t==='portfolio'?'Portfolio manager':t==='logo'?'Website Logo':t==='profile'?'Profile & about':t==='skills'?'Skills & tools':t==='social'?'Contact & Social Links':t==='workspace'?'Editor Workspace':t==='enquiries'?'Client Enquiries':'Customer Feedback'}<ChevronRight size={15}/></button>)}<div className="side-bottom"><a href="#top" target="_blank">View live website <ExternalLink size={13}/></a><button onClick={logout}>Sign out <X size={14}/></button></div></aside>
    <main className="admin-main"><div className="admin-top"><div><p className="kicker">MAP132 DIGITALS / CONTROL ROOM</p><h1>{tab==='portfolio'?'Portfolio manager':tab==='logo'?'Website Logo':tab==='profile'?'Profile & about':tab==='skills'?'Skills & tools':tab==='social'?'Social & contact':tab==='workspace'?'Editor Workspace':tab==='enquiries'?'Client Enquiries':'Customer Feedback'}</h1><p>Manage what visitors see on your public portfolio.</p></div>{tab!=='workspace'&&tab!=='enquiries'&&tab!=='feedback'&&tab!=='logo'&&<button className="save-button" onClick={()=>save()} disabled={saving}><Save size={16}/>{saving?'Saving…':'Save changes'}</button>}</div>
      {notice&&<div className="notice"><Check size={16}/>{notice}</div>}{error&&<div className="error-banner">{error}</div>}
      {tab==='logo'&&<section className="admin-card logo-settings-card"><p className="kicker">BRAND IDENTITY / WEBSITE-WIDE</p><h2>Website logo</h2><p className="admin-hint">Upload one image to update the public header logo, home-screen emblem, feedback seal, browser tab icon and social preview image. Your current logo stays active until you save a replacement.</p><div className="logo-settings-preview"><span>LIVE LOGO PREVIEW</span>{logoPreview || (!content.logoHidden && content.logoUrl) ? <img src={logoPreview || content.logoUrl || DEFAULT_BRAND_LOGO} alt="MAP132 website logo preview"/> : <span className="logo-preview-empty">Logo is currently hidden</span>}</div><div className="admin-form"><label>Choose a new logo image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setLogoFile(e.target.files?.[0]||null)}/></label><p className="admin-hint">PNG, JPG or WebP · maximum 5 MB. A transparent PNG works best. Keep the logo artwork clear and readable at small sizes.</p></div><div className="logo-settings-actions"><button className="gold-button" type="button" onClick={saveLogo} disabled={!logoFile||uploading||saving}><Upload size={16}/>{uploading?'Uploading logo…':'Upload & update website logo'}</button><button className="quiet-link" type="button" onClick={removeWebsiteLogo} disabled={saving||uploading||content.logoHidden}>Remove website logo</button></div><p className="admin-hint">After saving, refresh the public website if your browser still shows a cached old icon. Google Search may take time to recrawl the updated logo.</p></section>}
      {tab==='portfolio'&&<div className="admin-content"><DrivePortfolioSync existingItems={content.items} onPublish={async (items,folderId)=>{const retained=content.items.filter(item=>item.driveFolderId!==folderId);const next={...content,items:[...items,...retained]};if(!await save(next))throw new Error('Could not publish the Drive video sync.');}}/><section className="admin-card"><div className="card-heading"><div><p className="kicker">PUBLISHED PROJECTS</p><h2>Portfolio library</h2></div></div>{content.items.length===0?<p className="empty-admin">No projects yet. Add videos to the connected MAP132 Portfolio Drive folder, then sync to publish them.</p>:content.items.map(item=><div className="admin-item" key={item.id}><div className="admin-thumb">{item.path?<Video size={19}/>:item.kind==='image'?<Camera size={19}/>:<Play size={19}/>}</div><div className="admin-item-info"><b>{item.title}</b><span>{item.category} · {item.source||'link'}</span></div><button className="delete-button" onClick={()=>removeItem(item)} aria-label={'Delete '+item.title}><Trash2 size={16}/></button></div>)}</section></div>}
      {tab==='enquiries'&&<section className="admin-card"><div className="card-heading"><div><p className="kicker">INBOUND / PROJECT BRIEFS</p><h2>Client enquiries</h2><p className="admin-hint">Submissions from the public website are stored in the protected Cloudflare KV inbox.</p></div><span className="count-pill">{enquiries.length} ENQUIRIES</span></div>{enquiries.length===0?<p className="empty-admin">No enquiries received yet. Submitted website forms will appear here.</p>:enquiries.map(item=><article className="admin-card" key={item.id} style={{marginTop:12,borderColor:'#DDB57944'}}><div className="card-heading"><div><p className="kicker">{item.status==='new'?'NEW ENQUIRY':'CLIENT MESSAGE'} / {new Date(item.createdAt).toLocaleString()}</p><h2>{item.name}</h2></div><button className="delete-button" type="button" aria-label={'Delete enquiry from '+item.name} onClick={()=>removeEnquiry(item)}><Trash2 size={16}/></button></div><div className="admin-form"><div className="form-row"><label>Email<input readOnly value={item.email}/></label><label>Phone<input readOnly value={item.phone}/></label></div><label>Service needed<input readOnly value={item.service}/></label><label>Project details<textarea readOnly rows={4} value={item.details||'No additional details provided.'}/></label></div></article>)}</section>}{tab==='profile'&&<section className="admin-card"><p className="kicker">YOUR CREATIVE IDENTITY</p><h2>Profile & about</h2><div className="admin-form"><label>Brand / display name<input value={content.profile.name} onChange={e=>updateProfile('name',e.target.value)}/></label><label>Hero headline<input value={content.profile.headline} onChange={e=>updateProfile('headline',e.target.value)}/></label><label>Short introduction<textarea rows={3} value={content.profile.intro} onChange={e=>updateProfile('intro',e.target.value)}/></label><label>About your editing approach<textarea rows={5} value={content.profile.about} onChange={e=>updateProfile('about',e.target.value)}/></label><label>Location<input value={content.profile.location} onChange={e=>updateProfile('location',e.target.value)}/></label></div><button className="gold-button" onClick={()=>save()}>Save profile <Save size={15}/></button></section>}
      {tab==='skills'&&<section className="admin-card"><p className="kicker">TOOLS · TECHNIQUE · TASTE</p><h2>Skills & software</h2><p className="admin-hint">One skill per line. These appear on your public website.</p><textarea className="skills-editor" rows={12} value={content.skills.join('\n')} onChange={e=>setContent(c=>({...c,skills:e.target.value.split('\n').map(x=>x.trim()).filter(Boolean)}))}/><button className="gold-button" onClick={()=>save()}>Save skills <Save size={15}/></button></section>}
      {tab==='social'&&<section className="admin-card"><p className="kicker">CLIENT CONNECTIONS</p><h2>Public contact & social links</h2><p className="admin-hint">Add the real account URL or WhatsApp number, then save. Configured icons open that destination directly (WhatsApp chat, Instagram profile, YouTube channel, Facebook page or email). Empty fields are hidden on the public site; they will not send visitors to the enquiry form.</p><div className="admin-form"><label>WhatsApp number (with country code)<input value={content.profile.whatsapp} onChange={e=>updateProfile('whatsapp',e.target.value)} placeholder="91XXXXXXXXXX"/></label><label>Instagram profile URL<input type="url" value={content.profile.instagram} onChange={e=>updateProfile('instagram',e.target.value)} placeholder="https://instagram.com/…"/></label><label>Facebook page URL<input type="url" value={content.profile.facebook || ''} onChange={e=>updateProfile('facebook',e.target.value)} placeholder="https://facebook.com/…"/></label><label>Telegram link<input type="url" value={content.profile.telegram || ''} onChange={e=>updateProfile('telegram',e.target.value)} placeholder="https://t.me/…"/></label><label>LinkedIn profile URL<input type="url" value={content.profile.linkedin || ''} onChange={e=>updateProfile('linkedin',e.target.value)} placeholder="https://linkedin.com/in/…"/></label><label>YouTube channel URL<input type="url" value={content.profile.youtube} onChange={e=>updateProfile('youtube',e.target.value)} placeholder="https://youtube.com/@…"/></label><label>Business email<input type="email" value={content.profile.email} onChange={e=>updateProfile('email',e.target.value)} placeholder="hello@example.com"/></label></div><button className="gold-button" onClick={()=>save()}>Save contact links <Save size={15}/></button></section>}
      {tab==='workspace'&&<WorkspaceLibrary resources={content.resources||[]} onAdd={item=>save({...content,resources:[item,...(content.resources||[])]})} onDelete={id=>save({...content,resources:(content.resources||[]).filter(x=>x.id!==id)})} saving={saving}/ >}
      {tab==='workspace'&&<section className="admin-card" style={{marginTop:18}}><p className="kicker">WORKSPACE NAVIGATION</p><h2>Editing resources</h2><p className="admin-hint">If the library panel fails to load, use these category shortcuts to open the resource libraries.</p><div style={{display:'flex',flexWrap:'wrap',gap:8}}>{['Workspace Home','Brand Kit','Intro Library','Audio Library','Editing Assets','Stock Footage','Creative Tools','My Collections'].map(label=><button type="button" key={label} className="admin-nav" style={{width:'auto',border:'1px solid #DDB57955',padding:'12px 14px'}} onClick={()=>{window.location.hash='#workspace';setTab('workspace')}}>{label}</button>)}</div></section>}
      {tab==='feedback'&&<section className="admin-card"><div className="card-heading"><div><p className="kicker">CLIENT VOICE / CUSTOMER EXPERIENCE</p><h2>Customer feedback inbox</h2><p className="admin-hint">All customer feedback is received here. Reviews with the public notice confirmed are published automatically; enquiries stay private. No manual approval is required.</p></div><span className="count-pill">{feedback.length} MESSAGES</span></div>{feedback.length===0?<p className="empty-admin">No customer feedback received yet. Website reviews, service reviews and private enquiries will appear here.</p>:feedback.map(item=><article className="admin-card feedback-inbox-item" key={item.id}><div className="card-heading"><div><p className="kicker">{item.service || item.kind || 'Feedback'}<span className="feedback-inbox-timestamp">{formatFeedbackTimestamp(item.createdAt)}</span></p><h2>{'★'.repeat(Math.max(0,Math.min(5,item.rating||0)))} <span className="feedback-inbox-rating">{item.rating}/5</span></h2></div><span className="count-pill">{item.publicConsent&&item.responseType!=='enquiry'?'AUTO-PUBLISHED':item.responseType==='enquiry'?'ENQUIRY · PRIVATE':'OLDER ENTRY'}</span></div><FeedbackTranslation id={item.id} message={item.message} /><p className="admin-hint feedback-country">Country: {item.countryCode&&/^[A-Z]{2}$/.test(item.countryCode)?`${new Intl.DisplayNames(['en'],{type:'region'}).of(item.countryCode)||item.countryCode} (${item.countryCode})`:'Not available'}</p>{getFeedbackHighlights(item.message,item.kind).length>0&&<div className="feedback-keyword-tags" aria-label="Feedback highlights">{getFeedbackHighlights(item.message,item.kind).map(tag=><span key={tag}>{tag}</span>)}</div>}{item.response&&<div className="admin-feedback-reply"><b>MAP132 DIGITALS · {item.responseLanguage||'response'}</b><p>{item.response}</p></div>}{item.email&&<p className="admin-hint">Private reply contact: <a href={'mailto:'+item.email}>{item.email}</a></p>}</article>)}</section>}
      <p className="admin-footnote"><ShieldCheck size={15}/> Admin changes are saved to the website content store.</p>
    </main></div>;
}
const videoFitDemoEnabled = new URLSearchParams(window.location.search).get('video-fit-demo') === '1';
const videoFitDemoItems: Item[] = [
  { id: 'video-fit-landscape-demo', title: 'Temporary landscape player test', category: 'Cinematic Films', description: 'Local 16:9 sample video for checking complete-frame playback.', kind: 'video', mediaUrl: landscapeDemoVideo },
  { id: 'video-fit-portrait-demo', title: 'Temporary portrait player test', category: 'Reels & Shorts', description: 'Local 9:16 sample video for checking responsive player width.', kind: 'video', mediaUrl: portraitDemoVideo }
];

export default function App() {
  const [isAdmin,setIsAdmin] = useState(window.location.hash === '#admin');
  const [isWorkspace,setIsWorkspace] = useState(window.location.hash === '#workspace');
  const [content,setContent] = useState<Content>(defaults);
  const [loading,setLoading] = useState(true);
  useEffect(()=>{
    const syncRoute = () => {setIsAdmin(window.location.hash === '#admin');setIsWorkspace(window.location.hash === '#workspace');};
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  },[]);
  useEffect(()=>{if(isWorkspace)window.location.replace('/workspace.html');},[isWorkspace]);
  useEffect(()=>{if(!isAdmin&&!isWorkspace)api.get('/api/portfolio').then(r=>setContent({...defaults,...(r.data.content||{}),logoHidden:r.data.content?.logoHidden===true,items:videoFitDemoEnabled?videoFitDemoItems:(Array.isArray(r.data.content?.items)?r.data.content.items:[]),logoUrl:r.data.content?.logoHidden===true?'':(r.data.content?.logoUrl===LEGACY_BRAND_LOGO?DEFAULT_BRAND_LOGO:r.data.content?.logoUrl||DEFAULT_BRAND_LOGO)})).catch(()=>{if(videoFitDemoEnabled)setContent({...defaults,items:videoFitDemoItems});}).finally(()=>setLoading(false));},[isAdmin,isWorkspace]);
  useEffect(()=>{if(isAdmin||isWorkspace)return;const hidden=content.logoHidden===true;const logoUrl=hidden?'':(content.logoUrl||DEFAULT_BRAND_LOGO);const absoluteLogo=logoUrl?new URL(logoUrl,window.location.origin).href:'';const faviconSelector='link[rel="icon"]';let favicon=document.querySelector<HTMLLinkElement>(faviconSelector);if(!favicon){favicon=document.createElement('link');favicon.rel='icon';document.head.appendChild(favicon);}favicon.type='image/svg+xml';favicon.href='/resources/map132-favicon.svg';const appleSelector='link[rel="apple-touch-icon"]';let apple=document.querySelector<HTMLLinkElement>(appleSelector);if(hidden){apple?.remove();}else{if(!apple){apple=document.createElement('link');apple.rel='apple-touch-icon';document.head.appendChild(apple);}apple.href=logoUrl;}const setMeta=(selector:string,attribute:'property'|'name',key:string,value:string|null)=>{let el=document.querySelector<HTMLMetaElement>(selector);if(value===null){el?.remove();return;}if(!el){el=document.createElement('meta');el.setAttribute(attribute,key);document.head.appendChild(el);}el.content=value;};setMeta('meta[property="og:image"]','property','og:image',absoluteLogo||null);setMeta('meta[name="twitter:image"]','name','twitter:image',absoluteLogo||null);setMeta('meta[name="twitter:card"]','name','twitter:card',hidden?'summary':'summary_large_image');const structured=document.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');if(structured){try{const data=JSON.parse(structured.textContent||'{}');for(const item of data['@graph']||[]){if(item['@type']==='Organization'){if(hidden)delete item.logo;else item.logo={'@type':'ImageObject',url:absoluteLogo};}}structured.textContent=JSON.stringify(data);}catch{}}},[isAdmin,isWorkspace,content.logoUrl,content.logoHidden]);
  if(isWorkspace)return <div className="site-loading">Opening Editor Workspace…</div>;
  if(isAdmin)return <AdminApp/>;
  const publicLogoUrl = content.logoHidden ? '' : (content.logoUrl === LEGACY_BRAND_LOGO ? DEFAULT_BRAND_LOGO : content.logoUrl || DEFAULT_BRAND_LOGO);
  return loading?<div className="site-loading">Preparing the next frame…</div>:<>{publicLogoUrl&&<IndianFestivalAtmosphere logoUrl={publicLogoUrl}/>}<HomeSlider content={{...content,logoUrl:publicLogoUrl}} feedbackWidget={<FeedbackWidget logoUrl={publicLogoUrl}/>}/></>;
}