import { lazy, Suspense, useEffect, useState } from 'react';
import { api } from './api';
import HomeSlider from './HomeSlider';

type Item = {
  id: string; title: string; category: string; description: string;
  kind: 'video' | 'image' | 'link'; url?: string; path?: string;
  mediaUrl?: string; source?: 'upload' | 'youtube' | 'drive' | 'other'; driveFileId?: string; driveFolderId?: string;
};
const DEFAULT_BRAND_LOGO = '';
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



const videoFitDemoEnabled = import.meta.env.DEV && new URLSearchParams(window.location.search).get('video-fit-demo') === '1';
const reelDemoEnabled = import.meta.env.DEV && new URLSearchParams(window.location.search).get('reel-demo') === '1';

const LazyAdminApp = lazy(() => import('./AdminApp').then(module => ({ default: module.AdminApp })));
const LazyFeedbackWidget = lazy(() => import('./FeedbackWidget'));

export default function App() {
  const [isAdmin,setIsAdmin] = useState(window.location.hash === '#admin');
  const [isWorkspace,setIsWorkspace] = useState(window.location.hash === '#workspace');
  const [content,setContent] = useState<Content>(defaults);
  // Render the stable Home shell immediately; portfolio data hydrates after first paint.
  // Waiting for /api/portfolio here made the API response part of the mobile LCP path.
  const [loading,setLoading] = useState(false);
  const [feedbackReady,setFeedbackReady] = useState(false);
  useEffect(()=>{
    const syncRoute = () => {setIsAdmin(window.location.hash === '#admin');setIsWorkspace(window.location.hash === '#workspace');};
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  },[]);
  useEffect(()=>{if(isWorkspace)window.location.replace('/workspace.html');},[isWorkspace]);
  useEffect(()=>{
    if(isAdmin||isWorkspace)return;
    let cancelled=false;
    let idleId:number|undefined;
    let timeoutId:number|undefined;
    const win=window as Window & {requestIdleCallback?:(callback:()=>void,options?:{timeout:number})=>number;cancelIdleCallback?:(id:number)=>void};
    const enableFeedback=()=>{
      if(win.requestIdleCallback){
        idleId=win.requestIdleCallback(()=>{if(!cancelled)setFeedbackReady(true);},{timeout:5000});
      }else{
        timeoutId=window.setTimeout(()=>{if(!cancelled)setFeedbackReady(true);},2500);
      }
    };
    if(document.readyState==='complete')enableFeedback();
    else window.addEventListener('load',enableFeedback,{once:true});
    return()=>{
      cancelled=true;
      window.removeEventListener('load',enableFeedback);
      if(idleId!==undefined)win.cancelIdleCallback?.(idleId);
      if(timeoutId!==undefined)window.clearTimeout(timeoutId);
    };
  },[isAdmin,isWorkspace]);

  useEffect(()=>{
    if(isAdmin||isWorkspace)return;
    let cancelled=false;
    const hydratePortfolio=async()=>{
      let demoItems: Item[]|undefined;
      if(videoFitDemoEnabled){
        const {landscapeDemoVideo,portraitDemoVideo}=await import('./videoFitDemoAssets');
        demoItems=[
          {id:'video-fit-landscape-demo',title:'Temporary landscape test 01',category:'Cinematic Films',description:'Local 16:9 sample video for scroll-gutter and player testing.',kind:'video',mediaUrl:landscapeDemoVideo},
          {id:'video-fit-portrait-demo',title:'Temporary portrait test 02',category:'Reels & Shorts',description:'Local 9:16 sample video for responsive player testing.',kind:'video',mediaUrl:portraitDemoVideo},
          {id:'video-fit-landscape-demo-03',title:'Temporary landscape test 03',category:'Wedding & Events',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:landscapeDemoVideo},
          {id:'video-fit-portrait-demo-04',title:'Temporary portrait test 04',category:'Birthday Films',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:portraitDemoVideo},
          {id:'video-fit-landscape-demo-05',title:'Temporary landscape test 05',category:'YouTube Videos',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:landscapeDemoVideo},
          {id:'video-fit-portrait-demo-06',title:'Temporary portrait test 06',category:'Brand Promotions',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:portraitDemoVideo},
          {id:'video-fit-landscape-demo-07',title:'Temporary landscape test 07',category:'AI Video Creation',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:landscapeDemoVideo},
          {id:'video-fit-portrait-demo-08',title:'Temporary portrait test 08',category:'Other Projects',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:portraitDemoVideo},
          {id:'video-fit-landscape-demo-09',title:'Temporary landscape test 09',category:'Cinematic Films',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:landscapeDemoVideo},
          {id:'video-fit-portrait-demo-10',title:'Temporary portrait test 10',category:'Reels & Shorts',description:'Temporary local sample; not saved to portfolio content.',kind:'video',mediaUrl:portraitDemoVideo}
        ];
      }else if(reelDemoEnabled){
        // Dev-only: ?reel-demo=1 fills the showcase with published-looking Drive entries so the
        // inline featured reel, the tile counters and the modal arrows can be reviewed locally.
        const {landscapeDemoVideo}=await import('./videoFitDemoAssets');
        const reelCategories=['Cinematic Films','Wedding & Events','Reels & Shorts','YouTube Videos','Brand Promotions','AI Video Creation'];
        demoItems=reelCategories.flatMap((category,index)=>[
          {id:`reel-demo-${index}-a`,title:`Studio reel — ${category}`,category,description:'Local inline-loop sample for previewing the featured reel; not saved to portfolio content.',kind:'video',source:'drive',driveFileId:`demo-reel-${index}-a`,mediaUrl:landscapeDemoVideo},
          {id:`reel-demo-${index}-b`,title:`Second cut — ${category}`,category,description:'Second local sample so the tile counter and modal arrows appear.',kind:'video',source:'drive',driveFileId:`demo-reel-${index}-b`,mediaUrl:landscapeDemoVideo}
        ]);
      }
      try{
        const r=await api.get('/api/portfolio');
        if(cancelled)return;
        setContent({...defaults,...(r.data.content||{}),logoHidden:r.data.content?.logoHidden===true,items:demoItems||(Array.isArray(r.data.content?.items)?r.data.content.items:[]),logoUrl:''});
      }catch{
        if(!cancelled&&demoItems)setContent({...defaults,items:demoItems});
      }finally{if(!cancelled)setLoading(false);}
    };
    void hydratePortfolio();
    return()=>{cancelled=true;};
  },[isAdmin,isWorkspace]);
  if(isWorkspace)return <div className="site-loading">Opening Editor Workspace…</div>;
  if(isAdmin)return <Suspense fallback={<div className="admin-loading">Loading secure dashboard…</div>}><LazyAdminApp/></Suspense>;
  return loading?<div className="site-loading">Preparing the next frame…</div>:<><HomeSlider content={{...content,logoUrl:''}} feedbackWidget={feedbackReady ? <Suspense fallback={null}><LazyFeedbackWidget/></Suspense> : null}/></>;
}
