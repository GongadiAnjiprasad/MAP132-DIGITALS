import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Clapperboard, MonitorSmartphone, MessageCircle, Send, X } from 'lucide-react';
import { api } from './api';
import HomeSlider from './HomeSlider';
import { landscapeDemoVideo, portraitDemoVideo } from './videoFitDemoAssets';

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
 async function submit(e:FormEvent){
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
 return <><button type="button" className={`feedback-launch royal-feedback-launch ${expanded?'is-expanded':'is-collapsed'} ${open?'is-form-open':''}`} onClick={()=>{if(open){closeFeedback();return;}setClosing(false);setOpen(true);setResult('');setSealed(false);}} aria-label={open?'Close feedback form':'Give feedback'} title={open?'Close feedback':'Leave Feedback'} aria-haspopup="dialog" aria-expanded={open&&!closing}><span className="feedback-mark" aria-hidden="true"><MessageCircle size={20} strokeWidth={1.8}/></span><span className="feedback-launch-text" aria-hidden={!expanded}>Feedback</span></button>{open&&<div className={`feedback-scrim feedback-studio-scrim ${closing?'is-closing':''}`} onAnimationEnd={event=>{if(event.target===event.currentTarget&&closing){setOpen(false);setClosing(false);setSealed(false);setResult('');}}}><section className={`feedback-drawer feedback-studio ${sealed?'is-sealed':''} ${closing?'is-closing':''}`} role="dialog" aria-modal="true" aria-labelledby="feedback-title"><div className="feedback-studio-brand"><div className="feedback-studio-brand-actions"><button type="button" className="feedback-close" onClick={closeFeedback} aria-label="Close feedback"><X size={19}/></button></div></div>{sealed?<div className="feedback-seal-success" role="status" aria-live="polite"><p className="feedback-seal-eyebrow">YOUR FEEDBACK IS SEALED</p><div className="feedback-seal-stage" aria-hidden="true"><span className="feedback-seal-ring"></span><span className="feedback-seal-wax" aria-hidden="true"></span><span className="feedback-seal-glint"></span></div><h2 id="feedback-title">Thank you for your <em>feedback.</em></h2><p>Your thoughts help MAP132 DIGITALS create a better experience.</p>{reply&&<div className="feedback-auto-reply"><span>MAP132 DIGITALS RESPONSE</span><p>{reply}</p></div>}<span className="feedback-seal-signoff">MAP132 DIGITALS</span><button type="button" className="feedback-seal-close" onClick={closeFeedback}>Return to the studio</button></div>:<><div className="feedback-drawer-head"><div><p className="kicker">MAP132 DIGITALS / FEEDBACK STUDIO</p><h2 id="feedback-title">Your voice. <em>Our next frame.</em></h2><p>Tell us about your experience. Every note helps us improve.</p></div></div><form onSubmit={submit}><label className="feedback-label">WHAT WOULD YOU LIKE TO REVIEW?</label><div className="feedback-category-grid" role="group" aria-label="Feedback category"><button type="button" className={kind==='Work feedback'?'selected':''} aria-pressed={kind==='Work feedback'} onClick={()=>{setKind('Work feedback');setAspects([]);setRating(0);}}><span className="feedback-category-icon"><Clapperboard size={28} strokeWidth={1.6}/></span><strong>Video Editing Services</strong><small>Editing quality, creativity & final output</small></button><button type="button" className={kind==='Website Experience'?'selected':''} aria-pressed={kind==='Website Experience'} onClick={()=>{setKind('Website Experience');setService('');setRating(0);}}><span className="feedback-category-icon"><MonitorSmartphone size={28} strokeWidth={1.6}/></span><strong>Website Experience</strong><small>Design, navigation & overall website feel</small></button></div>{kind==='Work feedback'&&<><label className="feedback-label" htmlFor="feedback-service">WHICH SERVICE ARE YOU REVIEWING?</label><select id="feedback-service" value={service} onChange={e=>setService(e.target.value)} required><option value="">Choose the work you saw</option>{['Cinematic Trailers','Wedding / B’Day','Advertisements','AI Services','Insta Reels','YouTube Related','Overall Studio Experience'].map(x=><option key={x} value={x}>{x}</option>)}</select></>}{kind==='Website Experience'&&<><label className="feedback-label">WHICH PART WOULD YOU LIKE TO COMMENT ON? <span className="feedback-optional">(OPTIONAL)</span></label><div className="feedback-aspects">{websiteAspects.map(x=><button type="button" key={x} className={aspects.includes(x)?'selected':''} aria-pressed={aspects.includes(x)} onClick={()=>setAspects(v=>v.includes(x)?v.filter(a=>a!==x):[...v,x])}>{x}</button>)}</div></>}<label className="feedback-label">HOW WOULD YOU RATE {kind==='Website Experience'?'YOUR EXPERIENCE':'OUR WORK'}?</label><div className="feedback-stars" role="group" aria-label="Rating">{[1,2,3,4,5].map(n=><button key={n} type="button" onClick={()=>setRating(n)} aria-label={n+' star'+(n===1?'':'s')} aria-pressed={rating===n} className={rating>0&&n<=rating?'active':''}>★</button>)}</div><label className="feedback-label" htmlFor="feedback-message">YOUR FEEDBACK</label><textarea id="feedback-message" value={message} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit();}}} minLength={1} maxLength={2000} required placeholder={kind==='Website Experience'?'What did you like about the website? What could be clearer or better?':'Share your thoughts on the edit, storytelling, colour, sound, pacing or final result…'} rows={4}/><div className="feedback-count">{message.length}/2000</div><label className="feedback-label" htmlFor="feedback-email">EMAIL (OPTIONAL)</label><input id="feedback-email" type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="Only if you’d like a reply"/><button className="feedback-submit" type="submit" disabled={busy||!ready}>{busy?'Sending…':'Send feedback'} <Send size={15}/></button><p className="feedback-submit-hint" aria-live="polite">{busy?'Sending your feedback…':kind==='Work feedback'&&!service?'Choose a service to enable submission.':rating===0?'Select a star rating to continue.':!message.trim()?'Write a short note to enable submission.':'Ready to send.'}</p>{result&&<p className="feedback-error" role="status">{result}</p>}<p className="feedback-privacy">Genuine feedback, including critical reviews, is displayed without changing your words. Your approximate country is derived from your connection for private website-reach insights and is visible only in the admin inbox; your IP address is not stored with your feedback. Please do not include passwords or sensitive personal information.</p></form></>}</section></div>}</>;
}


const videoFitDemoEnabled = new URLSearchParams(window.location.search).get('video-fit-demo') === '1';
const videoFitDemoItems: Item[] = [
  { id: 'video-fit-landscape-demo', title: 'Temporary landscape test 01', category: 'Cinematic Films', description: 'Local 16:9 sample video for scroll-gutter and player testing.', kind: 'video', mediaUrl: landscapeDemoVideo },
  { id: 'video-fit-portrait-demo', title: 'Temporary portrait test 02', category: 'Reels & Shorts', description: 'Local 9:16 sample video for responsive player testing.', kind: 'video', mediaUrl: portraitDemoVideo },
  { id: 'video-fit-landscape-demo-03', title: 'Temporary landscape test 03', category: 'Wedding & Events', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: landscapeDemoVideo },
  { id: 'video-fit-portrait-demo-04', title: 'Temporary portrait test 04', category: 'Birthday Films', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: portraitDemoVideo },
  { id: 'video-fit-landscape-demo-05', title: 'Temporary landscape test 05', category: 'YouTube Videos', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: landscapeDemoVideo },
  { id: 'video-fit-portrait-demo-06', title: 'Temporary portrait test 06', category: 'Brand Promotions', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: portraitDemoVideo },
  { id: 'video-fit-landscape-demo-07', title: 'Temporary landscape test 07', category: 'AI Video Creation', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: landscapeDemoVideo },
  { id: 'video-fit-portrait-demo-08', title: 'Temporary portrait test 08', category: 'Other Projects', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: portraitDemoVideo },
  { id: 'video-fit-landscape-demo-09', title: 'Temporary landscape test 09', category: 'Cinematic Films', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: landscapeDemoVideo },
  { id: 'video-fit-portrait-demo-10', title: 'Temporary portrait test 10', category: 'Reels & Shorts', description: 'Temporary local sample; not saved to portfolio content.', kind: 'video', mediaUrl: portraitDemoVideo }
];


const LazyAdminApp = lazy(() => import('./AdminApp').then(module => ({ default: module.AdminApp })));

export default function App() {
  const [isAdmin,setIsAdmin] = useState(window.location.hash === '#admin');
  const [isWorkspace,setIsWorkspace] = useState(window.location.hash === '#workspace');
  const [content,setContent] = useState<Content>(defaults);
  // Render the stable Home shell immediately; portfolio data hydrates after first paint.
  // Waiting for /api/portfolio here made the API response part of the mobile LCP path.
  const [loading,setLoading] = useState(false);
  useEffect(()=>{
    const syncRoute = () => {setIsAdmin(window.location.hash === '#admin');setIsWorkspace(window.location.hash === '#workspace');};
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  },[]);
  useEffect(()=>{if(isWorkspace)window.location.replace('/workspace.html');},[isWorkspace]);
  useEffect(()=>{if(!isAdmin&&!isWorkspace)api.get('/api/portfolio').then(r=>setContent({...defaults,...(r.data.content||{}),logoHidden:r.data.content?.logoHidden===true,items:videoFitDemoEnabled?videoFitDemoItems:(Array.isArray(r.data.content?.items)?r.data.content.items:[]),logoUrl:r.data.content?.logoHidden===true?'':(r.data.content?.logoUrl===LEGACY_BRAND_LOGO?DEFAULT_BRAND_LOGO:r.data.content?.logoUrl||DEFAULT_BRAND_LOGO)})).catch(()=>{if(videoFitDemoEnabled)setContent({...defaults,items:videoFitDemoItems});}).finally(()=>setLoading(false));},[isAdmin,isWorkspace]);
  useEffect(()=>{if(isAdmin||isWorkspace)return;document.querySelector('link[rel="icon"]')?.remove();document.querySelector('link[rel="apple-touch-icon"]')?.remove();},[isAdmin,isWorkspace]);
  if(isWorkspace)return <div className="site-loading">Opening Editor Workspace…</div>;
  if(isAdmin)return <Suspense fallback={<div className="admin-loading">Loading secure dashboard…</div>}><LazyAdminApp/></Suspense>;
  return loading?<div className="site-loading">Preparing the next frame…</div>:<><HomeSlider content={{...content,logoUrl:''}} feedbackWidget={<FeedbackWidget/>}/></>;
}
