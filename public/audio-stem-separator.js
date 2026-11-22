// MAP132 DIGITALS — browser-local vocal / instrumental separation.
const $ = id => document.getElementById(id);
const fileInput=$('stemAudioFile'),runButton=$('stemSeparateBtn'),resetButton=$('stemResetBtn'),status=$('stemStatus'),results=$('stemResults'),progressWrap=$('stemProgressWrap'),progressBar=$('stemProgressBar'),progressLabel=$('stemProgressLabel'),selectedLabel=$('stemSelectedFile');
if(fileInput&&runButton&&status&&results){
 const MAX_BYTES=30*1024*1024,MAX_SECONDS=240;let selectedFile=null,enginePromise=null,outputUrls=[],busy=false;
 const setStatus=message=>status.textContent=message;
 const safeName=name=>name.replace(/\.[^.]+$/,'').replace(/[^a-z0-9_-]+/gi,'_').slice(0,70)||'audio';
 function clearOutputs(){outputUrls.forEach(url=>URL.revokeObjectURL(url));outputUrls=[];results.replaceChildren()}
 function setBusy(value){busy=value;runButton.disabled=value||!selectedFile;resetButton.disabled=value||(!selectedFile&&!outputUrls.length);fileInput.disabled=value}
 async function inspect(file){
  if(!file||!(file.type.startsWith('audio/')||/\.(mp3|wav|flac|m4a|ogg|aac)$/i.test(file.name)))throw Error('Please choose a supported audio file.');
  if(file.size>MAX_BYTES)throw Error('File is larger than 30 MB. Choose a smaller audio file.');
  const url=URL.createObjectURL(file);
  try{const duration=await new Promise((resolve,reject)=>{const a=new Audio();a.preload='metadata';a.onloadedmetadata=()=>resolve(a.duration);a.onerror=()=>reject(Error('This audio file could not be decoded by the browser.'));a.src=url});
   if(!Number.isFinite(duration)||duration<=0)throw Error('Audio duration could not be read.');
   if(duration>MAX_SECONDS)throw Error('Choose audio up to 4 minutes for reliable browser processing.');
  }finally{URL.revokeObjectURL(url)}
 }
 async function loadEngine(onProgress){
  if(!enginePromise)enginePromise=(async()=>{const {createSeparator}=await import('https://esm.sh/web-audio-separation@0.3.0?bundle');const instance=createSeparator('Kim_Vocal_2',{common:{logLevel:'error',onProgress},mdx:{batchSize:1,executionProviders:['webgpu','wasm']}});setStatus('Loading the AI model (~67 MB on first use). It will be cached in this browser.');await instance.loadModel();return instance})().catch(error=>{enginePromise=null;throw error});
  return enginePromise;
 }
 function renderStem(title,url,filename){const card=document.createElement('article');card.className='stem-card';const heading=document.createElement('strong');heading.textContent=title;const player=document.createElement('audio');player.controls=true;player.preload='none';player.src=url;const link=document.createElement('a');link.href=url;link.download=filename;link.textContent='↓ Download WAV';card.append(heading,player,link);results.append(card)}
 fileInput.addEventListener('change',async()=>{clearOutputs();selectedFile=fileInput.files?.[0]||null;if(!selectedFile){selectedLabel.textContent='No audio selected';setBusy(false);return}setBusy(true);selectedLabel.textContent=selectedFile.name;setStatus('Checking audio file…');try{await inspect(selectedFile);setStatus('Ready. Your audio stays on this device; press Separate to begin.');setBusy(false)}catch(error){selectedFile=null;fileInput.value='';selectedLabel.textContent='No audio selected';setStatus(error.message||'This audio file is not supported.');setBusy(false)}});
 runButton.addEventListener('click',async()=>{if(!selectedFile||busy)return;setBusy(true);clearOutputs();progressWrap.hidden=false;progressBar.style.width='0%';progressLabel.textContent='Preparing separation…';const inputUrl=URL.createObjectURL(selectedFile);try{
  const engine=await loadEngine(progress=>{const pct=Math.max(0,Math.min(100,Math.round(progress.fraction*100)));progressBar.style.width=pct+'%';const label=progress.stage==='demixing'?'Separating audio':progress.stage==='writing-output'?'Preparing WAV files':'Loading model';progressLabel.textContent=label+' · '+pct+'%';setStatus(label+'…')});
  setStatus('Separating vocals and instrumental. Keep this tab open until it finishes.');const urls=await engine.separate(inputUrl);if(!Array.isArray(urls)||urls.length!==2)throw Error('The model did not return both audio stems.');
  const [instrumentalUrl,vocalsUrl]=urls;outputUrls=[instrumentalUrl,vocalsUrl];const base=safeName(selectedFile.name);renderStem('Instrumental / BGM',instrumentalUrl,base+'_instrumental.wav');renderStem('Vocals',vocalsUrl,base+'_vocals.wav');progressBar.style.width='100%';progressLabel.textContent='Complete · 2 WAV stems ready';setStatus('Done. Preview either stem and download the WAV files below.');
 }catch(error){setStatus(error?.message||'Separation failed. Try a shorter audio file or refresh the page.');progressLabel.textContent='Could not complete separation'}finally{URL.revokeObjectURL(inputUrl);setBusy(false)}});
 resetButton.addEventListener('click',()=>{if(busy)return;clearOutputs();selectedFile=null;fileInput.value='';selectedLabel.textContent='No audio selected';progressWrap.hidden=true;progressBar.style.width='0%';progressLabel.textContent='Preparing…';setStatus('Choose a song to begin. The AI model downloads once and is cached in this browser for later use.');setBusy(false)});
}