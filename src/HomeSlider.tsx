import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type WheelEvent, type MouseEvent, type ReactNode } from 'react';
import {
  ArrowLeft, ArrowRight, Camera, Check, Film, Instagram, Mail, MessageCircle,
  Play, RotateCcw, Sparkles, Youtube, Facebook, Linkedin, Send, X, Sun, Moon
} from 'lucide-react';
import { api } from './api';
import { getHorizontalSwipeDirection } from './swipeGesture';
import {
  cancelFeaturedReelLoad, isFeaturedReelPlaybackAllowed, scheduleFeaturedReelLoad,
  shouldPlayFeaturedReelInline, type ReelLoadHandle,
} from './featuredReelPlayback';
import { pauseOtherPortfolioVideos, releasePortfolioVideo } from './portfolioVideoSync';
import { useAmbientServiceTheme, type ServiceThemeKey } from './modules/ambient-service-themes/useAmbientServiceTheme';
import { getFeedbackHighlights } from './modules/feedback/feedbackHighlights';
import { formatFeedbackTimestamp } from './modules/feedback/feedbackTimestamp';
import GoldDustCanvas from './GoldDustCanvas';

const FeedbackTranslation = lazy(() => import('./modules/feedback/FeedbackTranslation'));
import { formatProjectDisplayTitle, prioritizeVisualHeroVideos, sortPortfolioItemsByCategory } from './portfolioOrder';

type PortfolioItem = {
  id: string; title: string; category: string; description: string;
  kind: 'video' | 'image' | 'link'; url?: string; mediaUrl?: string; driveFileId?: string; driveFolderId?: string;
  source?: 'upload' | 'youtube' | 'drive' | 'other';
};
type PublicReview = {id:string;kind:'Website Experience'|'Work feedback';service:string;rating:number;message:string;response?:string;responseType?:string;responseLanguage?:string;createdAt:string};
type HomeContent = {
  profile: {
    name: string; headline: string; intro: string; about: string; location: string;
    whatsapp: string; instagram: string; youtube: string; email: string;
    facebook: string; telegram: string; linkedin: string;
  };
  skills: string[];
  items: PortfolioItem[];
  logoUrl?: string;
};

const pages = ['Home', 'Portfolio', 'Services', 'Studio', 'Contact'];
const sectionIds = ['home', 'work', 'services', 'studio', 'contact'] as const;

const marqueeItems = ['Cinematic Trailers', 'Wedding Films', 'Brand Ads', 'Reels & Shorts', 'YouTube Videos', 'AI Video Creation'];

function MarqueeStrip({ reverse = false }: { reverse?: boolean }) {
  const group = (duplicate: boolean) => (
    <div className="ms-marquee-group" aria-hidden={duplicate || undefined}>
      {marqueeItems.flatMap(item => [
        <span className="ms-marquee-item" key={item + '-label'}>{item}</span>,
        <span className="ms-marquee-dot" key={item + '-dot'} aria-hidden="true" />,
      ])}
    </div>
  );
  return <div className={'ms-marquee' + (reverse ? ' is-reverse' : '')}><div className="ms-marquee-track">{group(false)}{group(true)}</div></div>;
}
const serviceCards = [
  { title: 'Cinematic Films', note: 'Trailers · Teasers · Story edits', number: '01', theme: 'cinematic' },
  { title: 'Wedding & Celebrations', note: 'Weddings · Birthdays · Event highlights', number: '02', theme: 'celebrations' },
  { title: 'Reels & Shorts', note: 'Hooks · Vertical edits · Social content', number: '03', theme: 'reels' },
  { title: 'YouTube & Podcasts', note: 'Videos · Podcasts · Interviews · News edits', number: '04', theme: 'youtube' },
  { title: 'Brand Promotions', note: 'Products · Ads · Business films', number: '05', theme: 'advertising' },
  { title: 'AI Video Creation', note: 'AI visuals · Concepts · Motion', number: '06', theme: 'ai' }
] as const satisfies ReadonlyArray<{ title: string; note: string; number: string; theme: ServiceThemeKey }>;

const workCategoryCards = [
  { id: 'Cinematic Films', description: 'Movie-style edits, teasers and dramatic visual stories.', pattern: /cinematic|film|trailer|teaser/i },
  { id: 'Wedding & Events', description: 'Wedding highlights, birthday films and special moments.', pattern: /wedding|birthday|bday|celebration|event/i },
  { id: 'Brand Promotions', description: 'Brand promotions, product showcases and ad films.', pattern: /brand|advert|commercial|product|promotion|promo/i },
  { id: 'AI Video Creation', description: 'AI-powered visuals, generated scenes and creative edits.', pattern: /\bai\b|artificial|futur|generative/i },
  { id: 'Reels & Shorts', description: 'Vertical reels, short-form edits and social-first videos.', pattern: /reel|short|instagram|insta/i },
  { id: 'YouTube Videos', description: 'YouTube videos, creator edits and channel content.', pattern: /youtube|podcast|interview|creator|news/i }
];

function safeLink(value: string) {
  const raw = value.trim();
  if (!raw) return '';
  try {
    const candidate = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw.replace(/^\/+/, '');
    const url = new URL(candidate);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}
function socialLink(value: string, platform: 'instagram' | 'youtube' | 'facebook' | 'telegram' | 'linkedin') {
  const raw = value.trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || /^(www\.)?(instagram|youtube|facebook|t\.me|linkedin)\.com\//i.test(raw)) return safeLink(raw);
  const handle = raw.replace(/^@/, '').replace(/^\/+|\/+$/g, '');
  if (!handle || /\s/.test(handle)) return '';
  const bases = {
    instagram: 'https://www.instagram.com/',
    youtube: 'https://www.youtube.com/@',
    facebook: 'https://www.facebook.com/',
    telegram: 'https://t.me/',
    linkedin: 'https://www.linkedin.com/in/'
  };
  return bases[platform] + handle;
}
const servicePortfolioPatterns: RegExp[] = [
  /cinematic|film|trailer|teaser/i,
  /wedding|birthday|bday|celebration|event/i,
  /reel|short|instagram|insta/i,
  /youtube|podcast|interview|creator|news/i,
  /brand|advert|commercial|product|promotion|promo/i,
  /\bai\b|artificial|futur|generative/i
];
function mediaEmbed(item: PortfolioItem) {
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
// Designed poster artwork for published Drive videos (owner-approved custom
// posters). Falls back to the Drive thumbnail proxy when a file has no
// custom poster yet, so newly published uploads keep working unchanged.
const CUSTOM_PORTFOLIO_POSTERS: Record<string, string> = {
  '1XuMy3ptXNMaeH3f9B5YtWa2PqOGGlvEx': '/posters/magadheera-recreate-2.webp',
  '1JuptcLjoVDy6vnjtVmg9IkKPk8x2ryxW': '/posters/magadheera-recreate.webp',
  '1Q8BxrBFA0u5yXCP46f5gBFFDJcPNRx_p': '/posters/brand-ad-film-02.webp',
  '1cZpaYwko-CHgjYOYgxg2dGgJ1uHP2CB6': '/posters/brand-promotion.webp',
  '1eYvtwuXNena0-EUpKyOV30Je4OlwSyky': '/posters/featured-reel.webp',
  '1yPTYTK1-g3jQ1alr-ljMjtlFeJhrarl9': '/posters/motion-graphics-reel.webp',
  '1A5mbZI7rcmKi9SBSLE_KQxy4ZxCRWydI': '/posters/saree-tips.webp',
  '1ep13po-AA8ZQGjcLmuBXvxfMbSNCVvYD': '/posters/instagram-reel-01.webp',
  '1U8mRpyy-UuNpxkmVrnaDzD8L_i5Cpca5': '/posters/mouunam-song-01.webp',
  '1_cyhigMZm4RLioYp3_VA_ud4OuW25M6Z': '/posters/cinematic-cut-01.webp',
};
const customPosterFor = (item: PortfolioItem) => (item.driveFileId ? CUSTOM_PORTFOLIO_POSTERS[item.driveFileId] : undefined);

function ProjectPreview({ item }: { item: PortfolioItem }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => { if (started && videoRef.current?.paused) videoRef.current.play().catch(() => { /* user can press play again once media attaches */ }); }, [started, retryCount]);
  // Drop this element from the exclusive-playback registry when it is replaced
  // (retry remounts via key) or unmounted, so no stale handle lingers.
  useEffect(() => {
    const video = videoRef.current;
    return () => { if (video) releasePortfolioVideo(video); };
  }, [started, retryCount]);
  const src = item.driveFileId ? '/api/portfolio/video/' + encodeURIComponent(item.driveFileId) : item.mediaUrl || safeLink(item.url || '');
  const embed = mediaEmbed(item);
  if (embed) return <iframe className="ms-project-media" src={embed} title={item.title} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
  if (item.kind === 'video' && src && failedSrc === src) {
    return (
      <div className="ms-video-fallback" role="status" aria-live="polite">
        <Film size={22} aria-hidden="true" />
        <strong>Preview temporarily unavailable</strong>
        <span>Video playback took a short break. Retry or request this sample directly.</span>
        <div className="ms-video-fallback-actions">
          <button type="button" onClick={() => { setFailedSrc(null); setRetryCount(c => c + 1); }}><RotateCcw size={13} aria-hidden="true" /> Retry</button>
          <button type="button" className="is-secondary" onClick={() => window.dispatchEvent(new Event('map132-request-sample'))}>Request sample</button>
        </div>
      </div>
    );
  }
  if (item.kind === 'video' && src) return <video key={src + '#' + retryCount} ref={videoRef} className="ms-project-media" src={started ? src : undefined} poster={customPosterFor(item) || (item.source === 'drive' && item.driveFileId ? '/api/portfolio/poster/' + encodeURIComponent(item.driveFileId) : undefined)} controls playsInline preload="none" onClick={() => setStarted(true)} onPlay={event => pauseOtherPortfolioVideos(event.currentTarget)} onPause={event => releasePortfolioVideo(event.currentTarget)} onEnded={event => releasePortfolioVideo(event.currentTarget)} onError={() => setFailedSrc(src)} />;
  if (item.kind === 'image' && src) return <img className="ms-project-media" src={src} alt={item.title} loading="lazy" />;
  return <div className="ms-project-empty"><Play size={24}/><span>PROJECT PREVIEW</span></div>;
}

export default function HomeSlider({ content, feedbackWidget }: { content: HomeContent; feedbackWidget?: ReactNode }) {
  void content.logoUrl;
  const [active, setActive] = useState(() => new URLSearchParams(window.location.search).get('video-fit-demo') === '1' ? 1 : 0);
  const [activeProjectCategory, setActiveProjectCategory] = useState<string | null>('All Projects');
  const [publicReviews,setPublicReviews] = useState<PublicReview[]>([]);
  const [reviewCategory,setReviewCategory] = useState<'Website Experience'|'Video Editing Service'>('Video Editing Service');
  const reviewsFeedRef = useRef<HTMLElement | null>(null);
  useEffect(()=>{
    let mounted=true;
    let started=false;
    let timer:number|null=null;
    let observer:IntersectionObserver|null=null;
    let idleHandle:number|null=null;
    const refresh=()=>{if(!mounted||document.visibilityState==='hidden')return;api.get('/api/reviews').then(r=>{if(mounted)setPublicReviews(Array.isArray(r.data.reviews)?r.data.reviews:[]);}).catch(()=>{});};
    const start=()=>{if(started||!mounted)return;started=true;refresh();timer=window.setInterval(refresh,30000);};
    const onFocus=()=>{if(started)refresh();};
    const feed=reviewsFeedRef.current;
    const scrollRoot=feed?.closest<HTMLElement>('.ms-page')||null;
    // Keep Home reviews lazy-loaded for performance; Studio loads immediately
    // when opened so its review panel never waits for the Home feed.
    if(active===3)start();
    else if(feed&&'IntersectionObserver' in window){
      observer=new IntersectionObserver(entries=>{
        if(entries.some(entry=>entry.isIntersecting)){start();observer?.disconnect();observer=null;}
      },{root:scrollRoot,rootMargin:'0px'});
      observer.observe(feed);
    }else{
      idleHandle=window.setTimeout(start,1500);
    }
    document.addEventListener('visibilitychange',onFocus);
    window.addEventListener('focus',onFocus);
    return()=>{mounted=false;observer?.disconnect();if(timer!==null)window.clearInterval(timer);if(idleHandle!==null)window.clearTimeout(idleHandle);document.removeEventListener('visibilitychange',onFocus);window.removeEventListener('focus',onFocus);};
  },[active]);
  const visibleHomeReviews=publicReviews.filter(review=>review.kind==='Website Experience'?reviewCategory==='Website Experience':reviewCategory==='Video Editing Service');
  const ambientTheme = useAmbientServiceTheme();
  const heroV2 = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hero') === 'v2';
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return window.localStorage.getItem('map132-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('map132-theme', theme);
    } catch {
      // The theme still works for this visit when browser storage is unavailable.
    }
  }, [theme]);
  const [desktopArrowsVisible, setDesktopArrowsVisible] = useState(true);
  const arrowHideTimer = useRef<number | null>(null);
  useEffect(() => {
    if (window.innerWidth <= 760) return;
    const scheduleHide = () => {
      if (arrowHideTimer.current !== null) window.clearTimeout(arrowHideTimer.current);
      arrowHideTimer.current = window.setTimeout(() => setDesktopArrowsVisible(false), 2600);
    };
    const revealAndReschedule = () => {
      setDesktopArrowsVisible(true);
      scheduleHide();
    };
    scheduleHide();
    window.addEventListener('pointermove', revealAndReschedule, { passive: true });
    window.addEventListener('pointerdown', revealAndReschedule, { passive: true });
    window.addEventListener('keydown', revealAndReschedule);
    return () => {
      if (arrowHideTimer.current !== null) window.clearTimeout(arrowHideTimer.current);
      window.removeEventListener('pointermove', revealAndReschedule);
      window.removeEventListener('pointerdown', revealAndReschedule);
      window.removeEventListener('keydown', revealAndReschedule);
    };
  }, []);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const wheelTotal = useRef(0);
  const wheelLocked = useRef(false);
  const navRef = useRef<HTMLElement | null>(null);
  const workPageRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || window.innerWidth > 760) return;
    const activeButton = nav.querySelector<HTMLElement>('.ms-nav button.active');
    if (!activeButton) return;
    const navRect = nav.getBoundingClientRect();
    const buttonRect = activeButton.getBoundingClientRect();
    const targetLeft = nav.scrollLeft + buttonRect.left - navRect.left + buttonRect.width / 2 - nav.clientWidth / 2;
    const maxScroll = nav.scrollWidth - nav.clientWidth;
    nav.scrollTo({ left: Math.max(0, Math.min(targetLeft, maxScroll)), behavior: 'smooth' });
  }, [active]);
  const [activePreview, setActivePreview] = useState<number | null>(null);
  const [activePreviewVideoIndex, setActivePreviewVideoIndex] = useState(0);
  const [previewVideoError, setPreviewVideoError] = useState(false);
  const [previewRetryCount, setPreviewRetryCount] = useState(0);
  useEffect(() => {
    setPreviewVideoError(false);
    setPreviewRetryCount(0);
  }, [activePreview, activePreviewVideoIndex]);
  const heroDrivePreviewItems = activePreview === null ? [] : prioritizeVisualHeroVideos(content.items.filter(item =>
    item.kind === 'video' && item.source === 'drive' && Boolean(item.driveFileId) &&
    servicePortfolioPatterns[activePreview].test(item.category)
  ));
  const heroDrivePreview = heroDrivePreviewItems[activePreviewVideoIndex];
  const heroDriveVideos = serviceCards.map((_, index) => prioritizeVisualHeroVideos(content.items.filter(item =>
    item.kind === 'video' && item.source === 'drive' && Boolean(item.driveFileId) &&
    servicePortfolioPatterns[index].test(item.category)
  )));
  const featuredShowreelIndex = heroDriveVideos.findIndex(list => list.length > 0);
  const featuredShowreel = featuredShowreelIndex >= 0 ? heroDriveVideos[featuredShowreelIndex][0] : undefined;
  // Featured reel inline loop: the Drive poster stays as the base layer and a muted
  // stream fades in above it, but only for visitors who allow motion and only after the
  // first paint settles. A failed stream falls back to the poster without a visual jump.
  const reelEnvironment = typeof window === 'undefined' ? undefined : {
    matchMedia: (query: string) => window.matchMedia?.(query),
    connection: (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection,
    requestIdleCallback: (callback: () => void, options?: { timeout?: number }) =>
      (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number }).requestIdleCallback?.(callback, options) ?? 0,
  };
  const [reelInlineAllowed] = useState(() => shouldPlayFeaturedReelInline(reelEnvironment));
  const [reelInlineArmed, setReelInlineArmed] = useState(false);
  const [reelInlineLive, setReelInlineLive] = useState(false);
  const [reelInlineFailed, setReelInlineFailed] = useState(false);
  const reelStageRef = useRef<HTMLButtonElement | null>(null);
  const reelVideoRef = useRef<HTMLVideoElement | null>(null);
  const reelDriveFileId = featuredShowreel?.driveFileId || '';
  const reelInlineMounted = reelInlineAllowed && reelInlineArmed && !reelInlineFailed && Boolean(reelDriveFileId);
  // Production always streams the published Drive file. Local development may point the
  // inline loop at the bundled demo clip (see App.tsx ?reel-demo=1) because the Drive
  // proxy needs credentials that only exist in the deployed worker.
  const reelStreamSrc = import.meta.env.DEV && featuredShowreel?.mediaUrl
    ? featuredShowreel.mediaUrl
    : '/api/portfolio/video/' + encodeURIComponent(reelDriveFileId);
  const [heroTileVideoIndices, setHeroTileVideoIndices] = useState<number[]>(() => serviceCards.map(() => 0));
  const heroTileGesture = useRef<{ index: number; x: number; y: number; pointerId: number } | null>(null);
  const suppressHeroTileClick = useRef(false);
  const onHeroTilePointerDown = (index: number, event: PointerEvent<HTMLButtonElement>) => {
    // Single-video tiles keep the existing page-swipe gesture; only multi-video
    // tiles claim a horizontal swipe for their own thumbnail carousel.
    if (heroDriveVideos[index].length < 2 || (event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;
    event.stopPropagation();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture may be unavailable */ }
    heroTileGesture.current = { index, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  };
  const onHeroTilePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const start = heroTileGesture.current;
    if (!start || start.pointerId !== event.pointerId) return;
    event.stopPropagation();
    heroTileGesture.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    } catch { /* capture may already be released */ }
    const direction = getHorizontalSwipeDirection(event.clientX - start.x, event.clientY - start.y, 42, 1.15);
    if (direction === 0) return;
    suppressHeroTileClick.current = true;
    window.setTimeout(() => { suppressHeroTileClick.current = false; }, 350);
    const videoCount = heroDriveVideos[start.index].length;
    setHeroTileVideoIndices(current => current.map((value, index) =>
      index === start.index ? (value + direction + videoCount) % videoCount : value
    ));
  };
  const onHeroTileClick = (index: number, cardTheme: ServiceThemeKey) => {
    if (suppressHeroTileClick.current || heroDriveVideos[index].length === 0) return;
    ambientTheme.pin(cardTheme);
    setActivePreviewVideoIndex(heroTileVideoIndices[index] || 0);
    setActivePreview(index);
  };
  const [enquirySubmitted, setEnquirySubmitted] = useState(false);
  const [enquiryBusy, setEnquiryBusy] = useState(false);
  const [enquiryError, setEnquiryError] = useState('');
  const previewGesture = useRef<{ x: number; y: number; pointerId?: number } | null>(null);
  const changePreview = (direction: number) => {
    if (activePreview === null || heroDrivePreviewItems.length < 2) return;
    ambientTheme.clearPlayback('preview-modal');
    setActivePreviewVideoIndex(current => (current + direction + heroDrivePreviewItems.length) % heroDrivePreviewItems.length);
  };
  const closePreview = () => { ambientTheme.clearPlayback('preview-modal'); setActivePreview(null); setActivePreviewVideoIndex(0); };
  // Modal unmount can race the media element's pause event; clear playback accent on close too.
  useEffect(() => {
    if (activePreview === null) {
      ambientTheme.clearPlayback('preview-modal');
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePreview();
      } else if (event.key === 'ArrowLeft' && heroDrivePreviewItems.length > 1) {
        event.preventDefault();
        changePreview(-1);
      } else if (event.key === 'ArrowRight' && heroDrivePreviewItems.length > 1) {
        event.preventDefault();
        changePreview(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePreview, heroDrivePreviewItems.length, ambientTheme.clearPlayback]);
  // A new featured video (or a fresh content load) restarts the inline reel lifecycle.
  useEffect(() => {
    setReelInlineArmed(false);
    setReelInlineLive(false);
    setReelInlineFailed(false);
  }, [reelDriveFileId]);
  // Arm the stream only once the browser is idle, so the poster keeps the first paint.
  useEffect(() => {
    if (!reelInlineAllowed || !reelDriveFileId) return;
    const handle: ReelLoadHandle | null = scheduleFeaturedReelLoad(reelEnvironment, () => setReelInlineArmed(true));
    return () => cancelFeaturedReelLoad(reelEnvironment, handle);
  }, [reelInlineAllowed, reelDriveFileId]);
  // Play only while the stage is on screen, no preview modal is open and the tab is focused.
  useEffect(() => {
    if (!reelInlineMounted) return;
    const video = reelVideoRef.current;
    const stage = reelStageRef.current;
    if (!video) return;
    video.muted = true;
    video.loop = true;
    let inView = typeof IntersectionObserver === 'undefined';
    const sync = () => {
      if (video !== reelVideoRef.current) return;
      const allowed = isFeaturedReelPlaybackAllowed({
        inView,
        modalOpen: activePreview !== null,
        documentHidden: document.visibilityState === 'hidden',
      });
      if (!allowed) { video.pause(); return; }
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch((error: unknown) => {
        // An autoplay-policy rejection is transient (the poster is already showing);
        // only stream/decode failures should permanently fall back.
        if (error && (error as DOMException).name === 'NotAllowedError') return;
        setReelInlineFailed(true);
      });
    };
    let observer: IntersectionObserver | null = null;
    if (stage && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        inView = entries.some(entry => entry.isIntersecting);
        sync();
      }, { threshold: 0.3 });
      observer.observe(stage);
    }
    const onVisibility = () => sync();
    document.addEventListener('visibilitychange', onVisibility);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      video.pause();
    };
  }, [reelInlineMounted, activePreview]);
  const selectedWorkItems = activeProjectCategory === null ? [] : content.items.filter(item => activeProjectCategory === 'All Projects' || Boolean(workCategoryCards.find(category => category.id === activeProjectCategory)?.pattern.test(item.category)));
  const orderedWorkItems = sortPortfolioItemsByCategory(selectedWorkItems, workCategoryCards.map(category => category.pattern));
  const selectWorkCategory = (category: string) => { setActiveProjectCategory(category); };

  const p = content.profile;
  const whatsappDigits = p.whatsapp.replace(/\D/g, '');
  const whatsapp = whatsappDigits.length === 10 ? '91' + whatsappDigits : whatsappDigits;
  const whatsappUrl = whatsapp ? 'https://wa.me/' + whatsapp : '';
  const scrollToSection = (index: number, behavior: ScrollBehavior = 'smooth') => {
    const element = sectionRefs.current[index];
    if (!element) return;
    const headerHeight = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? 76;
    const top = element.getBoundingClientRect().top + window.scrollY - headerHeight;
    window.scrollTo({ top: Math.max(0, top), behavior });
  };
  const goTo = (index: number) => {
    const next = Math.max(0, Math.min(pages.length - 1, index));
    setActive(next);
    window.dispatchEvent(new Event('map132-page-change'));
    if (window.history?.pushState) window.history.pushState(null, '', '#' + sectionIds[next]);
    scrollToSection(next, 'smooth');
  };
  useEffect(() => {
    const onRequestSample = () => goTo(4);
    window.addEventListener('map132-request-sample', onRequestSample);
    return () => window.removeEventListener('map132-request-sample', onRequestSample);
  }, []);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const headerHeight = document.querySelector('.ms-header')?.getBoundingClientRect().height ?? 76;
      const probe = window.scrollY + headerHeight + Math.max(0, (window.innerHeight - headerHeight) * 0.4) + 1;
      let current = 0;
      sectionRefs.current.forEach((element, index) => {
        if (!element) return;
        if (element.getBoundingClientRect().top + window.scrollY <= probe) current = index;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sectionIds.length - 1;
      setActive(previous => (previous === current ? previous : current));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    // Scroll reveals: elements start hidden only when JS+IO are available and
    // motion is allowed; the observer is unobserved-once for zero ongoing cost.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const targets = Array.from(document.querySelectorAll<HTMLElement>('.ms-page-heading, .ms-home-showcase, .ms-service-detail, .ms-process-grid article, .ms-studio-extra article, .ms-contact-panel, .ms-home-review-feed'));
    const siblingCounts = new Map<Element, number>();
    targets.forEach(element => {
      const parent = element.parentElement;
      const index = parent ? siblingCounts.get(parent) ?? 0 : 0;
      if (parent) siblingCounts.set(parent, index + 1);
      element.style.transitionDelay = `${Math.min(index, 3) * 70}ms`;
      element.classList.add('ms-reveal');
    });
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const element = entry.target as HTMLElement;
        element.classList.add('is-revealed');
        observer.unobserve(element);
        window.setTimeout(() => { element.style.transitionDelay = ''; }, 950);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    targets.forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    // Fine-pointer-only premium interactions (desktop mouse): cursor
    // spotlight in the hero, gentle 3D tilt cards and magnetic CTAs.
    // All transforms are compositor-only and rAF-throttled; touch devices
    // never attach these listeners.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(pointer: fine)').matches) return;
    const cleanups: Array<() => void> = [];

    const home = sectionRefs.current[0];
    const spotlight = spotlightRef.current;
    if (home && spotlight) {
      let frame = 0;
      let shown = false;
      const onMove = (event: globalThis.PointerEvent) => {
        const rect = home.getBoundingClientRect();
        const x = event.clientX - rect.left - 280;
        const y = event.clientY - rect.top - 280;
        if (!shown) { shown = true; spotlight.classList.add('is-on'); }
        if (!frame) frame = requestAnimationFrame(() => {
          frame = 0;
          spotlight.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        });
      };
      const onLeave = () => { shown = false; spotlight.classList.remove('is-on'); };
      home.addEventListener('pointermove', onMove);
      home.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        home.removeEventListener('pointermove', onMove);
        home.removeEventListener('pointerleave', onLeave);
        if (frame) cancelAnimationFrame(frame);
      });
    }

    document.querySelectorAll<HTMLElement>('[data-tilt]').forEach(element => {
      let frame = 0;
      const onMove = (event: globalThis.PointerEvent) => {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const relX = (event.clientX - rect.left) / rect.width - 0.5;
        const relY = (event.clientY - rect.top) / rect.height - 0.5;
        if (!frame) frame = requestAnimationFrame(() => {
          frame = 0;
          element.classList.add('is-tilting');
          element.style.transitionDelay = '0ms';
          element.style.transform = `perspective(900px) rotateX(${(-relY * 5).toFixed(2)}deg) rotateY(${(relX * 5).toFixed(2)}deg)`;
        });
      };
      const onLeave = () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        element.classList.remove('is-tilting');
        element.style.transitionDelay = '';
        element.style.transform = '';
      };
      element.addEventListener('pointermove', onMove);
      element.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerleave', onLeave);
        if (frame) cancelAnimationFrame(frame);
        element.style.transform = '';
      });
    });

    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach(element => {
      let frame = 0;
      const onMove = (event: globalThis.PointerEvent) => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - (rect.left + rect.width / 2)) * 0.18;
        const y = (event.clientY - (rect.top + rect.height / 2)) * 0.28;
        if (!frame) frame = requestAnimationFrame(() => {
          frame = 0;
          element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        });
      };
      const onLeave = () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        element.style.transform = '';
      };
      element.addEventListener('pointermove', onMove);
      element.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        element.removeEventListener('pointermove', onMove);
        element.removeEventListener('pointerleave', onLeave);
        if (frame) cancelAnimationFrame(frame);
        element.style.transform = '';
      });
    });

    return () => cleanups.forEach(cleanup => cleanup());
  }, []);
  useEffect(() => {
    const syncFromHash = () => {
      const index = (sectionIds as readonly string[]).indexOf(window.location.hash.slice(1));
      if (index < 0) return;
      setActive(index);
      requestAnimationFrame(() => scrollToSection(index, 'auto'));
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (activePreview !== null) {
        if (event.key === 'ArrowRight') { event.preventDefault(); changePreview(1); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); changePreview(-1); }
        if (event.key === 'Escape') closePreview();
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, activePreview]);

  const contactLinks = [
    { label: 'WhatsApp', href: whatsappUrl, icon: <MessageCircle size={16}/> },
    { label: 'Instagram', href: socialLink(p.instagram, 'instagram'), icon: <Instagram size={16}/> },
    { label: 'YouTube', href: socialLink(p.youtube || 'https://youtube.com/@map132digitals?si=4tSF4nERwaC-mf7k', 'youtube'), icon: <Youtube size={16}/> },
    { label: 'Facebook', href: socialLink(p.facebook, 'facebook'), icon: <Facebook size={16}/> },
    { label: 'Telegram', href: socialLink(p.telegram, 'telegram'), icon: <Send size={16}/> },
    { label: 'LinkedIn', href: socialLink(p.linkedin, 'linkedin'), icon: <Linkedin size={16}/> },
    { label: 'Email', href: p.email ? 'mailto:' + p.email : '', icon: <Mail size={16}/> }
  ].filter(link => link.href);

  return <div data-theme={theme} data-ambient-playback={ambientTheme.isPlaying ? "true" : "false"} style={ambientTheme.style} className={`map132-slider-site ${desktopArrowsVisible ? "" : "ms-nav-arrows-hidden"}${heroV2 ? " hero-v2" : ""} ms-vertical`}>
    <header className="ms-header">
      <a className="ms-brand" href="#top" onClick={e => { e.preventDefault(); goTo(0); }} aria-label="MAP132 DIGITALS home">
        <span><b>MAP132</b><small>DIGITALS</small></span>
      </a>
      <nav ref={navRef} className="ms-nav" aria-label="Main navigation">
        {pages.map((page, index) => <button key={page} type="button" className={active === index ? (index === 0 ? 'active ms-home-active' : 'active') : ''} aria-current={active === index ? 'page' : undefined} onClick={() => goTo(index)}>{page}</button>)}
      </nav>
      <button
        type="button"
        className="ms-theme-toggle"
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        aria-pressed={theme === 'light'}
        title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
      >
        {theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}
        <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
      </button>
    </header>

    <main className="ms-stage" aria-label="MAP132 DIGITALS sections: Home, Portfolio, Services, Studio and Contact. Scroll vertically to explore.">
      <div className="ms-track">
        <section id="home" ref={(el) => { sectionRefs.current[0] = el; }} className="ms-page ms-home-page" data-active="true" aria-label="Home">
          <GoldDustCanvas />
          <div ref={spotlightRef} className="ms-spotlight" aria-hidden="true" />

          <div className="ms-home-copy">
            <p className="ms-kicker"><i/> INDEPENDENT VIDEO EDITING STUDIO</p>
            <h1>Every frame.<br/><em>Pure cinema.</em></h1>
            <p className="ms-intro">Cinematic trailers, brand films, weddings &amp; reels crafted with rhythm, colour and sound — from Hyderabad to everywhere.</p>
            <div className="ms-home-actions">
              <button type="button" data-magnetic className="ms-primary" onClick={() => goTo(1)}>Explore our work <ArrowRight size={16}/></button>
              <button type="button" data-magnetic className="ms-text-button" onClick={() => goTo(4)}>Start a project <ArrowRight size={15}/></button>
            </div>
            <div className="ms-home-proof"><span>01 / STORY</span><span>02 / VISUAL RHYTHM</span><span>03 / SOUND DESIGN</span></div>

          </div>
          <div className="ms-home-showcase" data-tilt>
            <div className="ms-showcase-top"><span>FEATURED REEL &amp; SERVICES</span><span>MAP132 / 01—06</span></div>
            {featuredShowreel?.driveFileId && (
              <button
                ref={reelStageRef}
                type="button"
                className="ms-showreel-stage"
                data-reel-inline={reelInlineLive ? 'live' : reelInlineMounted ? 'loading' : 'poster'}
                aria-label={`Play featured showreel: ${formatProjectDisplayTitle(featuredShowreel.title)}`}
                onClick={() => {
                  const theme = serviceCards[featuredShowreelIndex]?.theme || 'cinematic';
                  ambientTheme.pin(theme);
                  setActivePreviewVideoIndex(0);
                  setActivePreview(featuredShowreelIndex);
                }}
              >
                <img
                  className="ms-showreel-media"
                  src={customPosterFor(featuredShowreel) || '/api/portfolio/poster/' + encodeURIComponent(featuredShowreel.driveFileId)}
                  alt=""
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  width={1280}
                  height={720}
                  aria-hidden="true"
                />
                {reelInlineMounted && (
                  <video
                    ref={reelVideoRef}
                    key={reelDriveFileId}
                    className="ms-showreel-video"
                    src={reelStreamSrc}
                    muted
                    playsInline
                    loop
                    preload="metadata"
                    tabIndex={-1}
                    aria-hidden="true"
                    onPlaying={() => setReelInlineLive(true)}
                    onWaiting={() => setReelInlineLive(false)}
                    onPause={() => setReelInlineLive(false)}
                    onError={() => setReelInlineFailed(true)}
                  />
                )}
                <span className="ms-showreel-scrim" aria-hidden="true" />
                <div className="ms-showreel-content">
                  <div className="ms-showreel-copy">
                    <span className="ms-showreel-kicker">SHOWREEL · {featuredShowreel.category.toUpperCase()}</span>
                    <strong>{formatProjectDisplayTitle(featuredShowreel.title)}</strong>
                    <small>Cinematic edit · HD playback</small>
                  </div>
                  <span className="ms-showreel-play"><Play size={12} fill="currentColor" /> Watch Reel</span>
                </div>
              </button>
            )}
            <div className="ms-service-bento">
              {serviceCards.map((card, index) => {
                const driveVideos = heroDriveVideos[index];
                const driveVideo = driveVideos[heroTileVideoIndices[index] % Math.max(1, driveVideos.length)];
                return <button type="button" key={card.title} data-service-theme={card.theme} aria-label={driveVideos.length ? `Play ${card.title} published portfolio video` : `${card.title}: no published video yet`} aria-disabled={!driveVideos.length} title={driveVideos.length ? `Play ${card.title} published portfolio video` : 'No published video in this category yet'} className={index === 0 ? 'ms-service-tile ms-service-featured' : 'ms-service-tile'} onPointerDown={event => onHeroTilePointerDown(index, event)} onPointerUp={onHeroTilePointerUp} onPointerCancel={event => { if (heroTileGesture.current?.index === index) { event.stopPropagation(); heroTileGesture.current = null; } }} onPointerEnter={() => ambientTheme.preview(card.theme)} onPointerLeave={ambientTheme.clearPreview} onFocus={() => ambientTheme.preview(card.theme)} onBlur={ambientTheme.clearPreview} onClick={() => onHeroTileClick(index, card.theme)} >
                  {driveVideo?.driveFileId ? <img key={driveVideo.id || driveVideo.driveFileId} className="ms-service-tile-media" src={customPosterFor(driveVideo) || '/api/portfolio/poster/' + encodeURIComponent(driveVideo.driveFileId)} alt="" loading={index === 0 ? 'eager' : 'lazy'} decoding="async" fetchPriority="low" aria-hidden="true" /> : <span className="ms-service-tile-empty" aria-hidden="true" />}
                  <span>{card.number}</span>{driveVideos.length > 1 && <em className="ms-service-tile-count">{String((heroTileVideoIndices[index] % driveVideos.length) + 1).padStart(2, '0')} / {String(driveVideos.length).padStart(2, '0')}</em>}{!driveVideos.length&&<span className="ms-service-tile-sample">SAMPLE ON REQUEST</span>}<b>{card.title}</b><small>{card.note}</small>
                </button>;
              })}
            </div>
            <p className="ms-showcase-foot">Curated studio reel · tap any tile to watch.</p>
          </div>
            <section ref={reviewsFeedRef} className="ms-home-review-feed ms-live-feedback-feed" aria-label="Client feedback feed">
              <div className="ms-review-feed-heading"><div><span>CLIENT LOVE / FEEDBACK FEED</span><b>Kind words. Creative stories.</b></div><span className="ms-live-label"><i/> LIVE REVIEWS</span></div>
              <div className="ms-review-tabs" role="group" aria-label="Feedback category">
                <button type="button" className={reviewCategory==='Video Editing Service'?'active':''} aria-pressed={reviewCategory==='Video Editing Service'} onClick={()=>setReviewCategory('Video Editing Service')}>Video Editing Service</button>
                <button type="button" className={reviewCategory==='Website Experience'?'active':''} aria-pressed={reviewCategory==='Website Experience'} onClick={()=>setReviewCategory('Website Experience')}>Website Experience</button>
              </div>
              {visibleHomeReviews.length>0?<div className="ms-review-feed-grid" aria-live="polite">
                {visibleHomeReviews.slice(0,3).map(review=><article className="ms-review-card ms-live-review-card" key={review.id}>
                  <div className="ms-review-stars" aria-label={review.rating+' out of 5 stars'}>{'★'.repeat(Math.max(0,Math.min(5,review.rating)))}</div>
                  <Suspense fallback={<span className="ms-review-translation-loading">Review</span>}><FeedbackTranslation id={review.id} message={review.message}/></Suspense>
                  {getFeedbackHighlights(review.message,review.kind).length>0&&<div className="feedback-keyword-tags" aria-label="Feedback highlights">{getFeedbackHighlights(review.message,review.kind).map(tag=><span key={tag}>{tag}</span>)}</div>}
                  <div className="ms-review-by"><span className="ms-review-icon" aria-hidden="true">{review.kind==='Website Experience'?<Sparkles size={14}/>:<Film size={14}/>}</span><div><b>{review.service || (review.kind==='Website Experience'?'Website Experience':'Video Editing Service')}</b><small>{review.kind==='Website Experience'?'Website Experience':'Video Editing Service'} · {formatFeedbackTimestamp(review.createdAt)}</small></div></div>
                  {review.response&&<div className="ms-review-response"><small>MAP132 DIGITALS RESPONSE</small><p>{review.response}</p></div>}
                </article>)}
              </div>:<div className="ms-review-empty" aria-live="polite"><b>No published feedback in this category yet.</b><span>Share your genuine experience and help us improve.</span></div>}
              <div className="ms-review-feed-foot"><span>{visibleHomeReviews.length} verified {visibleHomeReviews.length===1?'review':'reviews'} · refreshes automatically</span></div>
            </section>
        </section>
        <MarqueeStrip />

        <section id="work" ref={(el) => { workPageRef.current = el; sectionRefs.current[1] = el; }} className="ms-page ms-work-page" data-active="true" aria-label="Portfolio">
          <div className="ms-page-heading"><div><p className="ms-kicker">MAP132 DIGITALS / PORTFOLIO</p><h2>Explore our <em>work.</em></h2></div><p>Explore our published videos, creative samples and featured projects. Browse everything or filter by service.</p></div>
          <div className="ms-work-category-sticky">
            <div className="work-category-toolbar">
              <span>EXPLORE THE PORTFOLIO</span>
              <button type="button" className={activeProjectCategory === 'All Projects' ? 'all-work-filter active' : 'all-work-filter'} aria-pressed={activeProjectCategory === 'All Projects'} onClick={() => selectWorkCategory('All Projects')}>All projects <ArrowRight size={14}/></button>
            </div>
            <div className="work-category-tabs" role="group" aria-label="Choose a project category">
              {workCategoryCards.map(category => {
                const count = content.items.filter(item => category.pattern.test(item.category)).length;
                return <button type="button" key={category.id} className={activeProjectCategory === category.id ? 'work-category-tab active' : 'work-category-tab'} aria-pressed={activeProjectCategory === category.id} onClick={() => selectWorkCategory(category.id)}>
                  <span>{category.id}</span><small>{count > 0 ? `${count} ${count === 1 ? 'PROJECT' : 'PROJECTS'}` : 'COMING SOON'}</small>
                </button>;
              })}
            </div>
          </div>
          {activeProjectCategory === null && <div className="ms-work-prompt"><Sparkles size={17}/><span>Browse all published projects below, or choose a category to narrow the portfolio.</span></div>}
          {activeProjectCategory !== null && <div className="ms-work-results-heading">
            <div><p className="ms-category-showcase-kicker">{activeProjectCategory === 'All Projects' ? 'COMPLETE PORTFOLIO' : 'CATEGORY GALLERY'}</p><h3>{activeProjectCategory}</h3></div>
            <span>{selectedWorkItems.length} {selectedWorkItems.length === 1 ? 'PROJECT' : 'PROJECTS'}</span>
          </div>}
          {activeProjectCategory !== null && orderedWorkItems.length > 0 && <div className="ms-project-grid">{orderedWorkItems.map(item => <article className="ms-project-card" key={item.id}><div className="ms-project-frame"><ProjectPreview item={item}/><span>{item.category}</span></div><h3>{formatProjectDisplayTitle(item.title)}</h3><p>{item.description}</p></article>)}</div>}
          {activeProjectCategory !== null && selectedWorkItems.length === 0 && <div className="ms-sample-banner"><Sparkles size={18}/><p><b>{activeProjectCategory === 'All Projects' ? 'Selected work is being prepared' : activeProjectCategory + ' · Coming soon'}</b><span>{activeProjectCategory === 'All Projects' ? 'No published projects yet. Our published projects will appear here as soon as they are ready.' : 'No published projects in this category yet. ' + (workCategoryCards.find(category => category.id === activeProjectCategory)?.description || 'New work is being prepared for this category.') + ' New projects will appear here when published.'}</span></p></div>}
        </section>

        <section id="services" ref={(el) => { sectionRefs.current[2] = el; }} className="ms-page ms-services-page" data-active="true" aria-label="Services">
          <div className="ms-page-heading"><div><p className="ms-kicker">SERVICES / MADE FOR YOUR STORY</p><h2>One studio.<br/><em>Many ways to tell it.</em></h2></div><p>Choose the format that fits your idea. Every project starts with a clear purpose and a simple conversation.</p></div>
          <div className="ms-services-grid">
            {serviceCards.map((card, index) => <article data-tilt className="ms-service-detail" key={card.title} data-service-theme={card.theme} tabIndex={0} onPointerEnter={() => ambientTheme.preview(card.theme)} onPointerLeave={ambientTheme.clearPreview} onFocus={() => ambientTheme.preview(card.theme)} onBlur={ambientTheme.clearPreview} onClick={() => ambientTheme.pin(card.theme)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); ambientTheme.pin(card.theme); } }}><span>{card.number} / SERVICE</span><div className="ms-service-detail-image" aria-hidden="true"/><h3>{card.title}</h3><p>{['Story-led teaser cuts, cinematic trailers and mood-driven short films.','Wedding films, birthday invitations, event highlights, couple entries and celebration montages.','Fast hooks, captions, beat cuts and vertical edits for Instagram, YouTube Shorts and social platforms.','YouTube videos, vlogs, tutorials, podcast episodes, interviews, explainers and news packages.','Product showcases, launch promos, service ads and social campaign videos.','AI-assisted concepts, generated visual sequences and creative motion treatments.'][index]}</p></article>)}
          </div>
          <div className="ms-services-note"><Sparkles size={17}/> Also available: motion titles, logo reveals, lyric videos and custom editing support.</div>
          <div className="ms-services-pricing-note"><span>PROJECT PRICING</span><b>Custom quotes for every brief.</b><p>Estimates are based on video duration, editing complexity and your preferred delivery timeline. Share your requirements for a clear quote before work begins.</p></div>
          <div className="ms-service-includes"><div><span>EDITING DETAILS</span><b>Story-led cuts</b><p>Structure, pacing and a clear beginning-to-end flow.</p></div><div><span>VISUAL FINISH</span><b>Titles & colour</b><p>Readable typography, colour treatment and clean transitions.</p></div><div><span>SOUND FINISH</span><b>Music & audio</b><p>Dialogue balance, music placement and sound effects where suitable.</p></div><div><span>FINAL FILES</span><b>Platform formats</b><p>Export format and resolution agreed for your intended platform.</p></div></div>
          <div className="ms-service-bottom"><div><b>Have a specific brief?</b><span>Share your footage, reference style and delivery format.</span></div><button type="button" className="ms-primary" onClick={() => goTo(4)}>Discuss your project <ArrowRight size={16}/></button></div>
        </section>

        <section id="studio" ref={(el) => { sectionRefs.current[3] = el; }} className="ms-page ms-studio-page" data-active="true" aria-label="Studio">
          <div className="ms-page-heading"><div><p className="ms-kicker">THE MAP132 APPROACH</p><h2>Story first.<br/><em>Details matter.</em></h2></div><p>{p.about || 'We shape raw footage into purposeful visual stories through editing, rhythm, colour, motion and sound.'}</p></div>
          <div className="ms-process-grid">
            {['Brief & references','Rough cut','Visual polish','Final delivery'].map((step,index)=><article key={step}><span>0{index+1}</span><h3>{step}</h3><p>{['Share your footage, target platform, sample style and delivery date.','Select the strongest moments and shape the story before effects.','Add titles, transitions, colour treatment, captions and motion where useful.','Balance dialogue, music and effects, then export in the agreed format.'][index]}</p></article>)}
          </div>
          <div className="ms-skills"><div><p className="ms-kicker">TOOLS & CREATIVE CRAFT</p><h3>Made frame by frame.</h3></div><div className="ms-skill-list">{content.skills.map((skill,index)=><span key={skill}>{String(index+1).padStart(2,'0')} · {skill}</span>)}</div></div>
          {publicReviews.length>0&&<section className="ms-public-reviews" aria-label="Client reviews"><div className="ms-review-heading"><div><p className="ms-kicker">CLIENT VOICE</p><h3>Words that <em>stay with us.</em></h3></div><span>{publicReviews.length} PUBLISHED REVIEWS</span></div><div className="ms-review-grid">{publicReviews.map(review=><article className="ms-review-card" key={review.id}><div className="ms-review-stars" aria-label={review.rating+' out of 5 stars'}>{'★'.repeat(Math.max(0,Math.min(5,review.rating)))}</div><Suspense fallback={<span className="ms-review-translation-loading">Review</span>}><FeedbackTranslation id={review.id} message={review.message} /></Suspense>{getFeedbackHighlights(review.message,review.kind).length>0&&<div className="feedback-keyword-tags" aria-label="Feedback highlights">{getFeedbackHighlights(review.message,review.kind).map(tag=><span key={tag}>{tag}</span>)}</div>}{review.response&&<div className="ms-review-response"><small>MAP132 DIGITALS RESPONSE</small><p>{review.response}</p></div>}<span>{review.service}</span></article>)}</div></section>}
          <div className="ms-studio-extra">
            <article><span>DELIVERY / 01</span><h3>Platform-ready exports.</h3><p>Vertical 9:16 reels, square 1:1 posts and widescreen 16:9 videos, prepared for the destination platform.</p></article>
            <article><span>CRAFT / 02</span><h3>More than transitions.</h3><p>Clean cuts, typography, motion accents, colour finishing, captions and sound design chosen to serve the story.</p></article>
            <article><span>COLLABORATION / 03</span><h3>Clear review rounds.</h3><p>Start with a brief and references, review a draft, share focused feedback and approve the final export.</p></article>
          </div>
          <div className="ms-studio-brief">
            <div><p className="ms-kicker">A GOOD PROJECT STARTS WITH A CLEAR BRIEF</p><h3>What to share with the editor.</h3></div>
            <div className="ms-brief-points"><span><b>01</b> Your raw footage, photos or script</span><span><b>02</b> One or two style references</span><span><b>03</b> Platform, aspect ratio and deadline</span><span><b>04</b> Any names, logos or text to include</span></div>
          </div>
          <div className="ms-studio-foot"><span><Camera size={15}/> {p.location || 'India'}</span><span>MAP132 DIGITALS · VIDEO EDITING</span></div>
        </section>
        <MarqueeStrip reverse />

        <section id="contact" ref={(el) => { sectionRefs.current[4] = el; }} className="ms-page ms-contact-page" data-active="true" aria-label="Contact">
          <div className="ms-contact-copy"><p className="ms-kicker">LET'S CREATE SOMETHING MEMORABLE</p><h2>Your idea.<br/><em>Our next frame.</em></h2><p>Tell us what you want to create. Share a few details and continue through WhatsApp or email.</p>
            <div className="ms-contact-links">{contactLinks.length > 0 ? contactLinks.map(link => <a key={link.label} href={link.href} target={link.label === 'Email' ? undefined : '_blank'} rel="noreferrer">{link.icon}{link.label}</a>) : <p className="ms-contact-empty">Social and business contact links will appear here after you add them in Admin Dashboard.</p>}</div>
            <div className="ms-contact-steps"><span><b>01</b> Tell us your idea</span><span><b>02</b> Share footage and references</span><span><b>03</b> Confirm scope and timeline</span></div>
          </div>
          <div className="ms-contact-panel ms-film-enquiry">
            <div className="ms-film-enquiry-heading"><span>PROJECT ENQUIRY / FRAME 01</span><Film size={19}/></div>
            {enquirySubmitted ? <div className="ms-enquiry-success" role="status"><div className="ms-enquiry-success-icon"><Check size={27}/></div><h3>Enquiry received.</h3><p>Your project brief has been saved to the MAP132 DIGITALS enquiry inbox. We’ll review the details and follow up using the contact information you provided.</p><button type="button" className="ms-primary" onClick={() => {setEnquirySubmitted(false);setEnquiryError('');}}>Send another enquiry <ArrowRight size={16}/></button></div> :
            <form onSubmit={async event => {event.preventDefault();setEnquiryBusy(true);setEnquiryError('');const form=event.currentTarget;const data=new FormData(form);const projectDetails=String(data.get('details')||'').trim();const budget=String(data.get('budget')||'').trim();const timeline=String(data.get('timeline')||'').trim();const details=[projectDetails,budget?'Estimated budget: '+budget:'',timeline?'Preferred delivery timeline: '+timeline:''].filter(Boolean).join('\n\n');try{await api.post('/api/enquiries',{name:data.get('name'),email:data.get('email'),phone:data.get('phone'),service:data.get('service'),details});setEnquirySubmitted(true);form.reset();}catch(error){setEnquiryError(error instanceof Error?error.message:'Could not submit enquiry. Please try again.');}finally{setEnquiryBusy(false);}}}>
              <label>Your name<input name="name" required maxLength={120} placeholder="Your name"/></label>
              <div className="ms-form-row"><label>Email<input name="email" type="email" required maxLength={254} placeholder="you@example.com"/></label><label>Phone<input name="phone" required maxLength={40} placeholder="+91…"/></label></div>
              <label>Service needed<select name="service" required defaultValue=""><option value="" disabled>Choose a service</option>{serviceCards.map(card=><option key={card.title}>{card.title}</option>)}<option>Motion titles / Logo reveal</option><option>Other project</option></select></label>
              <label>Estimated budget (optional)<input name="budget" maxLength={80} placeholder="Your target budget, e.g. ₹5,000"/></label>
              <label>Preferred delivery timeline<select name="timeline" defaultValue=""><option value="">Choose a preferred timeline</option><option>As soon as possible</option><option>Within 1 week</option><option>Within 2–3 weeks</option><option>Flexible / to be discussed</option></select></label>
              <label>Project details<textarea name="details" rows={3} required maxLength={3600} placeholder="Tell us about the video, style and deadline…"/></label>
              {enquiryError&&<p className="ms-enquiry-error" role="alert">{enquiryError}</p>}
              <button className="ms-primary ms-enquiry-submit" type="submit" disabled={enquiryBusy}>{enquiryBusy?'Submitting…':'Submit Enquiry'} <Send size={16}/></button>
            </form>}
            <small>Submitted directly on this website. Your enquiry is saved in the protected Admin Dashboard inbox.</small>
          </div>
        </section>
      </div>
    </main>

    {activePreview !== null && <div className="ms-preview-modal" role="dialog" aria-modal="true" aria-label={serviceCards[activePreview].title + ' video preview'} onClick={closePreview}>
      <div className="ms-preview-dialog" onClick={event => event.stopPropagation()} onPointerDown={event => { if (event.pointerType !== 'touch' && event.pointerType !== 'pen' && event.pointerType !== 'mouse') return; if ((event.target as HTMLElement).closest('button, input')) return; event.currentTarget.setPointerCapture(event.pointerId); previewGesture.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }; }} onPointerUp={event => { const start = previewGesture.current; previewGesture.current = null; if (!start || start.pointerId !== event.pointerId) return; const dx = event.clientX - start.x; const dy = event.clientY - start.y; const direction = getHorizontalSwipeDirection(dx, dy, event.pointerType === 'mouse' ? 55 : 42, 1.15); if (direction !== 0) changePreview(direction); }} onPointerCancel={() => { previewGesture.current = null; }} onWheel={event => { if (Math.abs(event.deltaX) < Math.abs(event.deltaY) * 1.15 || Math.abs(event.deltaX) < 2) return; if (event.cancelable) event.preventDefault(); if (wheelLocked.current) return; wheelTotal.current += event.deltaX; if (Math.abs(wheelTotal.current) >= 58) { changePreview(wheelTotal.current > 0 ? 1 : -1); wheelTotal.current = 0; wheelLocked.current = true; window.setTimeout(() => { wheelLocked.current = false; }, 520); } }}>
        <div className="ms-preview-dialog-head"><div><span>MAP132 DIGITALS / SHOWCASE PREVIEW</span><h2>{serviceCards[activePreview].title}</h2></div><button type="button" className="ms-preview-close" aria-label="Close video" onClick={closePreview}><X size={22}/></button></div>
        <div className="ms-preview-stage">
          {heroDrivePreview?.driveFileId ? <>
            <video key={(heroDrivePreview.id || heroDrivePreview.driveFileId) + '#' + previewRetryCount} className={'ms-preview-player' + (previewVideoError ? ' is-errored' : '')} src={'/api/portfolio/video/' + encodeURIComponent(heroDrivePreview.driveFileId)} controls autoPlay playsInline preload="metadata" onPlay={event => { pauseOtherPortfolioVideos(event.currentTarget); ambientTheme.setPlayback(serviceCards[activePreview].theme as ServiceThemeKey, 'preview-modal'); }} onPause={event => { releasePortfolioVideo(event.currentTarget); ambientTheme.clearPlayback('preview-modal'); }} onEnded={event => { releasePortfolioVideo(event.currentTarget); ambientTheme.clearPlayback('preview-modal'); }} onError={event => { releasePortfolioVideo(event.currentTarget); ambientTheme.clearPlayback('preview-modal'); setPreviewVideoError(true); }}>Your browser does not support video playback.</video>
            {previewVideoError && <div className="ms-preview-fallback" role="status" aria-live="polite">
              <Film size={30} aria-hidden="true" />
              <h3>Preview temporarily unavailable</h3>
              <p>We could not load this video right now. Retry playback, reach out for a direct sample, or visit our YouTube channel.</p>
              <div className="ms-video-fallback-actions">
                <button type="button" onClick={() => { setPreviewVideoError(false); setPreviewRetryCount(c => c + 1); }}><RotateCcw size={14} aria-hidden="true" /> Retry</button>
                <button type="button" className="is-secondary" onClick={() => { closePreview(); goTo(4); }}>Contact Studio</button>
                {safeLink(p.youtube || '') && <a href={safeLink(p.youtube || '')} target="_blank" rel="noreferrer"><Youtube size={14} aria-hidden="true" /> YouTube</a>}
              </div>
            </div>}
          </> : <div className="ms-preview-empty">No published MAP132 video is available in this category yet.</div>}
          {heroDrivePreviewItems.length > 1 && <>
            <button type="button" className="ms-preview-swipe-hint ms-preview-swipe-left" aria-label="Previous video" onClick={() => changePreview(-1)}><ArrowLeft size={25}/></button>
            <button type="button" className="ms-preview-swipe-hint ms-preview-swipe-right" aria-label="Next video" onClick={() => changePreview(1)}><ArrowRight size={25}/></button>
          </>}
        </div>
        <div className="ms-preview-count">{String(heroDrivePreviewItems.length ? activePreviewVideoIndex + 1 : 1).padStart(2, '0')} / {String(heroDrivePreviewItems.length || 1).padStart(2, '0')}</div>
        <p className="ms-preview-disclaimer">{heroDrivePreview ? [formatProjectDisplayTitle(heroDrivePreview.title), heroDrivePreview.category, heroDrivePreview.description].filter(Boolean).join(' · ') : 'No published video available'}. {heroDrivePreviewItems.length > 1 ? 'Use arrows or swipe left/right for more published videos in this category.' : heroDrivePreview ? 'Selected work by MAP132 DIGITALS.' : 'Only published Google Drive videos can be previewed here.'}</p>
      </div>
    </div>}
    <div className="ms-controls">
      <button type="button" className="ms-arrow" aria-label="Previous page" onClick={() => goTo(active - 1)} disabled={active === 0}><ArrowLeft size={19}/></button>
      <div className="ms-pagination">{pages.map((page,index)=><button type="button" key={page} className={active===index?'active':''} aria-label={page} aria-current={active===index?'page':undefined} onClick={() => goTo(index)}><span>{index+1}</span></button>)}</div>
      <span className="ms-current-label">{String(active+1).padStart(2,'0')} <i>/</i> {String(pages.length).padStart(2,'0')} · {pages[active]}</span>
      <span className="ms-navigation-hint">Menu / arrows / swipe ↔ to change section · scroll within this section</span>
      <button type="button" className="ms-arrow ms-next" aria-label="Next page" onClick={() => goTo(active + 1)} disabled={active === pages.length - 1}><ArrowRight size={19}/></button>
    </div>
    <footer className="ms-footer"><span>© {new Date().getFullYear()} MAP132 DIGITALS</span><a className="ms-studio-link" href="/workspace.html" aria-label="Open Editor Workspace" title="Editor Workspace">EDITOR WORKSPACE <span aria-hidden="true">↗</span></a></footer>
    <div className="ms-vignette-overlay" aria-hidden="true" />
    <div className="ms-grain-overlay" aria-hidden="true" />
    {feedbackWidget}
  </div>;
}