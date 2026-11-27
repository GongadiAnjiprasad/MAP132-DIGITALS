(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const panel = $('myDrivePanel');
  if (!panel || panel.dataset.initialized) return;
  panel.dataset.initialized = 'true';

  const state = { authenticated: false, connected: false, demo: false, busy: false, refreshing: false, assets: [], cursor: null, activeCategory: null, categoryCursors: {}, pickerPromise: null, refreshPromise: null };
  const status = $('myDriveStatus');
  const loginForm = $('myDriveLoginForm');
  const loginPassword = $('myDriveAdminPassword');
  const loginSubmit = $('myDriveLoginSubmit');
  const passwordToggle = $('myDrivePasswordToggle');
  const logoutButton = $('myDriveLogout');
  const gate = $('myDriveGate');
  const content = $('myDriveContent');
  const items = $('myDriveItems');
  const categoryList = $('myDriveCategories');
  const categories = ['Sound Effects','Wedding','Birthday','Trailer BGMs','Plugins','Fonts','Images','Videos','Other'];

  function showMessage(text, error) {
    status.textContent = text || '';
    status.dataset.error = error ? 'true' : 'false';
  }

  async function request(path, options) {
    const response = await fetch(path, Object.assign({
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }, options || {}));
    const type = response.headers.get('content-type') || '';
    const data = type.includes('json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok) {
      const error = new Error(data.error || ('Request failed (' + response.status + ').'));
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function post(path, body) {
    return request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body || {})
    });
  }

  function setBusy(value) {
    state.busy = value;
    ['myDriveConnect', 'myDrivePicker', 'myDriveLogout', 'myDriveLoginSubmit'].forEach(id => {
      const button = $(id);
      if (!button) return;
      const requiresConnection = id === 'myDrivePicker';
      button.disabled = value || (requiresConnection && (!state.connected || state.demo)) || (id === 'myDriveConnect' && state.demo);
    });
    const zip = $('myDriveLocalZip');
    if (zip) zip.disabled = value || !state.connected || state.demo;
    const zipButton = $('myDriveChooseZip');
    if (zipButton) zipButton.disabled = value || !state.connected || state.demo;
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const pageHeader = make('div', 'mydrive-category-page-head');
  const pageBack = make('button', 'mydrive-page-back', '← Back to My Drive');
  pageBack.type = 'button';
  const pageTitle = make('h2', '', 'Resource Library');
  const pageDescription = make('p', '', 'Browse this category without leaving its own page.');
  const pageHeading = make('div', 'mydrive-page-heading');
  pageHeading.append(pageTitle, pageDescription);
  pageHeader.append(pageBack, pageHeading);
  pageHeader.hidden = true;
  const fontToolbar = make('div', 'mydrive-font-toolbar');
  const fontSearch = make('input', 'mydrive-font-search');
  fontSearch.type = 'search';
  fontSearch.placeholder = 'Search fonts by file name…';
  fontSearch.setAttribute('aria-label', 'Search fonts');
  const fontFormat = make('div', 'mydrive-font-formats');
  const fontSample = make('input', 'mydrive-font-sample-input');
  fontSample.type = 'text';
  fontSample.value = 'MAP132 DIGITALS · The Final Chapter · తెలుగు';
  fontSample.setAttribute('aria-label', 'Font preview sample text');
  fontToolbar.append(fontSearch, fontFormat, fontSample);
  fontToolbar.hidden = true;
  content.insertBefore(pageHeader, content.firstChild);
  content.insertBefore(fontToolbar, items);
  const style = document.createElement('style');
  style.textContent = `
    #myDriveContent.mydrive-category-page .mydrive-category-page-head{display:flex;align-items:flex-start;gap:22px;padding:8px 0 22px;border-bottom:1px solid rgba(232,199,122,.18);margin-bottom:22px}
    #myDriveContent .mydrive-page-back{flex:0 0 auto;border:1px solid #9a7b48;background:#d7b47712;color:#e8c77a;border-radius:999px;padding:10px 15px;font-size:11px;font-weight:700}
    #myDriveContent .mydrive-page-heading h2{margin:0;color:#f4f0e8;font-size:clamp(25px,4vw,38px);letter-spacing:-.04em}
    #myDriveContent .mydrive-page-heading p{margin:7px 0 0;color:#a8a9ad;font-size:12px;line-height:1.6}
    #myDriveContent.mydrive-category-page .mydrive-actions{display:flex;justify-content:flex-end}
    #myDriveContent.mydrive-category-page #myDriveConnect,#myDriveContent.mydrive-category-page #myDrivePicker,#myDriveContent.mydrive-category-page #myDriveChooseZip,#myDriveContent.mydrive-category-page #myDriveRefresh{display:none}
    #myDriveContent.mydrive-category-page .mydrive-browse-list,#myDriveContent.mydrive-category-page>p,#myDriveContent.mydrive-category-page>h3,#myDriveContent.mydrive-category-page #myDriveCategories{display:none!important}
    #myDriveContent.mydrive-category-page #myDriveItems{margin-top:8px}
    #myDriveContent:not(.mydrive-category-page) .mydrive-category-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    #myDriveContent:not(.mydrive-category-page) .mydrive-category-button{min-height:94px;text-align:left;padding:18px;border:1px solid rgba(232,199,122,.2);border-radius:14px;background:linear-gradient(145deg,#171a21,#101217);color:#f4f0e8;font-weight:700;position:relative}
    #myDriveContent:not(.mydrive-category-page) .mydrive-category-button:after{content:'↗';position:absolute;right:16px;top:14px;color:#e8c77a}
    #myDriveContent:not(.mydrive-category-page) .mydrive-category-button:before{content:'RESOURCE CATEGORY';display:block;color:#a8a9ad;font-size:9px;letter-spacing:.14em;margin-bottom:12px;font-weight:500}\n    #myDriveContent .mydrive-category-description{display:block;color:#a8a9ad;font-size:10px;line-height:1.45;font-weight:400;margin-top:7px;max-width:90%}
    #myDriveContent:not(.mydrive-category-page) .mydrive-category-button.active{border-color:#e8c77a;background:#242018}
    #myDriveContent .mydrive-font-toolbar{display:grid;grid-template-columns:minmax(180px,1fr) auto minmax(220px,1fr);gap:10px;margin:0 0 18px}
    #myDriveContent .mydrive-font-toolbar input{min-width:0;padding:11px 13px;border:1px solid rgba(232,199,122,.2);background:#0b0d11;color:#f4f0e8;border-radius:8px}
    #myDriveContent .mydrive-font-formats{display:flex;gap:6px;flex-wrap:wrap}
    #myDriveContent .mydrive-font-formats button{border:1px solid rgba(232,199,122,.2);background:#171a21;color:#c9c3b8;border-radius:999px;padding:8px 12px;font-size:10px}
    #myDriveContent .mydrive-font-formats button.active{background:#e8c77a;color:#111;border-color:#e8c77a}
    #myDriveContent .mydrive-font-detail{border-color:#b99a60;box-shadow:0 12px 36px #0005}
    #myDriveContent .mydrive-font-detail .mydrive-font-sample{font-size:clamp(30px,6vw,58px);padding:28px 12px;text-align:center;overflow-wrap:anywhere}
    #myDriveContent .mydrive-font-sample-input{grid-column:1/-1}
    @media(max-width:700px){#myDriveContent:not(.mydrive-category-page) .mydrive-category-list{grid-template-columns:repeat(2,minmax(0,1fr))}#myDriveContent .mydrive-category-page-head{display:block}#myDriveContent .mydrive-page-back{margin-bottom:18px}#myDriveContent .mydrive-font-toolbar{grid-template-columns:1fr}#myDriveContent .mydrive-font-sample-input{grid-column:auto}}
    @media(max-width:390px){#myDriveContent:not(.mydrive-category-page) .mydrive-category-list{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);

  const categoryLabels = { 'Sound Effects':'SFX', 'Trailer BGMs':'Trailer BGMs' };
  const categoryDescriptions = {
    'Sound Effects':'Cinematic impacts, whooshes, risers and atmosphere effects.',
    Wedding:'Wedding albums, footage and creative resources.',
    Birthday:'Birthday visuals, footage and celebration assets.',
    'Trailer BGMs':'Background scores and cinematic music.',
    Plugins:'Editing plugins, presets and project resources.',
    Fonts:'Cinematic typography for titles, trailers and wedding films.',
    Images:'Textures, overlays, backgrounds and still images.',
    Videos:'Footage, motion assets and video resources.',
    Other:'Other supported creative resources.'
  };
  let activeFontFormat = 'All';
  function currentFontAssetId() {
    return new URLSearchParams(window.location.search).get('fontAsset') || '';
  }
  function setDriveRoute(category, fontAssetId) {
    const url = new URL(window.location.href);
    if (category) url.searchParams.set('driveCategory', category);
    else url.searchParams.delete('driveCategory');
    if (fontAssetId) url.searchParams.set('fontAsset', fontAssetId);
    else url.searchParams.delete('fontAsset');
    window.history.pushState({ driveCategory: category || '', fontAsset: fontAssetId || '' }, '', url.pathname + url.search + url.hash);
  }
  function showCategoryList() {
    setDriveRoute('', '');
    state.activeCategory = null;
    state.assets = [];
    state.cursor = null;
    renderAssets();
    showMessage('Choose a category to load only the resources you need.');
  }
  function applyFontFilters() {
    const cards = [...items.querySelectorAll('.mydrive-item')];
    const query = fontSearch.value.trim().toLowerCase();
    cards.forEach(card => {
      const name = (card.dataset.assetName || '').toLowerCase();
      const ext = (card.dataset.assetExtension || '').toLowerCase();
      card.hidden = Boolean((query && !name.includes(query)) || (activeFontFormat !== 'All' && ext !== activeFontFormat.toLowerCase()));
    });
  }
  function openFontDetails(asset) {
    setDriveRoute('Fonts', asset.id);
    renderAssets();
  }
  pageBack.addEventListener('click', () => {
    if (currentFontAssetId()) {
      setDriveRoute('Fonts', '');
      renderAssets();
      return;
    }
    showCategoryList();
  });
  fontSearch.addEventListener('input', applyFontFilters);
  fontSample.addEventListener('input', () => {
    items.querySelectorAll('.mydrive-font-sample').forEach(node => { node.textContent = fontSample.value || 'Aa Bb Cc · MAP132'; });
  });
  window.addEventListener('popstate', () => {
    const params = new URLSearchParams(window.location.search);
    const category = categories.includes(params.get('driveCategory')) ? params.get('driveCategory') : null;
    state.activeCategory = category;
    state.assets = [];
    state.cursor = null;
    renderAssets();
    if (category && state.authenticated && state.connected) void loadCategory(category, false).catch(error => showMessage(error.message, true));
  });

  function sizeText(value) {
    const bytes = Number(value) || 0;
    return bytes < 1024 ? bytes + ' B' : bytes < 1048576 ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1048576).toFixed(2) + ' MB';
  }

  function assetUrl(asset, action) {
    return '/api/my-drive/assets/' + encodeURIComponent(asset.id) + '/' + (action || 'preview');
  }

  function renderAssets() {
    const isCategoryPage = Boolean(state.activeCategory);
    const fontDetailId = currentFontAssetId();
    content.classList.toggle('mydrive-category-page', isCategoryPage);
    pageHeader.hidden = !isCategoryPage;
    fontToolbar.hidden = state.activeCategory !== 'Fonts' || Boolean(fontDetailId);
    categoryList.hidden = isCategoryPage;
    categoryList.replaceChildren();
    categories.forEach(category => {
      const button = make('button', 'mydrive-category-button' + (state.activeCategory === category ? ' active' : ''), categoryLabels[category] || category);
      button.type = 'button';
      button.setAttribute('aria-label', 'Open ' + (categoryLabels[category] || category) + ' category');
      button.appendChild(make('small', 'mydrive-category-description', categoryDescriptions[category] || 'Browse saved resources'));
      button.addEventListener('click', () => selectCategory(category));
      categoryList.appendChild(button);
    });
    pageTitle.textContent = fontDetailId ? 'Font Details' : (state.activeCategory ? (categoryLabels[state.activeCategory] || state.activeCategory) + (state.activeCategory === 'Fonts' ? ' Library' : ' Resources') : 'My Drive');
    pageDescription.textContent = fontDetailId ? 'Inspect the selected font, preview its typography and download the original file.' : (categoryDescriptions[state.activeCategory] || 'Browse this category in its own page.');
    fontFormat.replaceChildren();
    ['All','OTF','TTF','WOFF','WOFF2'].forEach(format => {
      const button = make('button', activeFontFormat === format ? 'active' : '', format);
      button.type = 'button';
      button.addEventListener('click', () => { activeFontFormat = format; renderAssets(); });
      fontFormat.appendChild(button);
    });
    items.replaceChildren();
    if (!state.activeCategory) {
      items.appendChild(make('p', 'mydrive-empty', 'Choose a category to open its own page.'));
      return;
    }
    if (!state.assets.length) {
      items.appendChild(make('p', 'mydrive-empty', 'No saved resources in ' + state.activeCategory + ' yet.'));
      if (state.cursor) { const more = make('button', '', 'Load more'); more.type = 'button'; more.addEventListener('click', loadMore); items.appendChild(more); }
      return;
    }
    let assets = state.assets;
    if (fontDetailId && state.activeCategory === 'Fonts') assets = assets.filter(asset => String(asset.id) === fontDetailId);
    if (state.activeCategory === 'Sound Effects') {
      const subcategories = ['Whoosh','Riser','Impact','Boom','Transition','Cinematic Hit','Logo Reveal','Swipe','Punch','Heartbeat','Suspense','Ambient','Action','Horror','Foley','Footsteps','Gunshots','Nature','Crowd','Vehicle','UI','Animal','Water','Fire','Other Effects'];
      subcategories.forEach(subcategory => {
        const subset = assets.filter(asset => (asset.subcategory || soundEffectSubcategory((asset.sourcePath || '') + ' ' + asset.name)) === subcategory);
        if (!subset.length) return;
        const subgroup = make('div', 'mydrive-sfx-group');
        subgroup.appendChild(make('h4', '', subcategory + ' · ' + subset.length));
        const grid = make('div', 'mydrive-items-grid');
        subset.forEach(asset => grid.appendChild(renderAssetCard(asset)));
        subgroup.appendChild(grid); items.appendChild(subgroup);
      });
    } else {
      const grid = make('div', 'mydrive-items-grid');
      assets.forEach(asset => grid.appendChild(renderAssetCard(asset)));
      items.appendChild(grid);
    }
    if (fontDetailId && state.activeCategory === 'Fonts' && !assets.length) {
      items.appendChild(make('p', 'mydrive-empty', 'This font is not in the loaded category page. Go back to Fonts and choose another file.'));
    }
    if (state.activeCategory === 'Fonts') applyFontFilters();
    if (state.cursor && !fontDetailId) { const more = make('button', '', 'Load more saved resources'); more.type = 'button'; more.addEventListener('click', loadMore); items.appendChild(more); }
  }

  async function selectCategory(category) {
    state.activeCategory = category;
    state.assets = [];
    state.cursor = null;
    setDriveRoute(category, '');
    renderAssets();
    if (state.connected && state.authenticated) {
      try { await loadCategory(category, false); }
      catch (error) { showMessage(error.message || 'Could not load this resource category.', true); }
    } else {
      showMessage('Connect Google Drive to load ' + category + ' resources.');
    }
  }

  async function reloadOpenCategory() {
    if (state.activeCategory && state.connected && state.authenticated) await loadCategory(state.activeCategory, false);
    else { state.assets = []; state.cursor = null; renderAssets(); }
  }

  function renderAssetCard(asset) {
    const card = make('article', 'mydrive-item');
    card.dataset.assetName = asset.name || '';
    card.dataset.assetExtension = (String(asset.name || '').split('.').pop() || '').toLowerCase();
    if (currentFontAssetId() && String(asset.id) === currentFontAssetId()) card.classList.add('mydrive-font-detail');
    card.appendChild(make('strong', '', asset.name || 'Untitled resource'));
    card.appendChild(make('small', '', String(asset.kind || 'file').toUpperCase() + ' · ' + sizeText(asset.size) + ' · Licence ' + (asset.licenseStatus || 'unverified')));
    if (asset.kind === 'audio') {
      const audio = make('audio'); audio.controls = true; audio.preload = 'none'; audio.src = assetUrl(asset); audio.style.width = '100%';
      audio.addEventListener('play', () => { document.querySelectorAll('#myDriveItems audio').forEach(other => { if (other !== audio) other.pause(); }); });
      card.appendChild(audio);
    } else if (asset.kind === 'video') { const video = make('video'); video.controls = true; video.playsInline = true; video.preload = 'metadata'; video.src = assetUrl(asset); video.style.width = '100%'; card.appendChild(video); }
    else if (asset.kind === 'image') { const img = make('img'); img.src = assetUrl(asset); img.alt = asset.name || 'Saved image'; img.loading = 'lazy'; img.style.cssText = 'max-width:100%;max-height:220px;object-fit:contain'; card.appendChild(img); }
    else if (asset.kind === 'font') {
      const sample = make('div', 'mydrive-font-sample', fontSample.value || 'Aa Bb Cc · MAP132 DIGITALS · The Final Chapter · తెలుగు'); sample.dataset.fontAsset = asset.id; card.appendChild(sample);
      void previewFont(asset, sample);
    } else if (asset.kind === 'template' || asset.kind === 'archive' || asset.kind === 'other') {
      const preview = make('div', 'mydrive-generic-preview'); preview.appendChild(make('strong', '', 'Creative resource preview')); preview.appendChild(make('span', '', (asset.name.split('.').pop() || 'FILE').toUpperCase() + ' · ' + (asset.contentType || 'application file'))); preview.appendChild(make('p', '', 'This editing-project format cannot be rendered directly in the browser. Download it to open in its compatible editing app.')); card.appendChild(preview);
    }
    const actions = make('div', 'mydrive-actions');
    if (asset.kind === 'font') {
      const details = make('button', '', 'Font details');
      details.type = 'button';
      details.addEventListener('click', () => openFontDetails(asset));
      actions.appendChild(details);
    }
    const download = make('a', 'mydrive-upload', 'Download'); download.href = assetUrl(asset, 'download'); download.setAttribute('download', asset.name || 'resource');
    const remove = make('button', '', 'Remove'); remove.type = 'button'; remove.addEventListener('click', () => removeAsset(asset));
    actions.append(download, remove); card.appendChild(actions);
    return card;
  }
  async function previewFont(asset, sample, button) {
    if (button) button.disabled = true;
    try {
      const response = await fetch(assetUrl(asset), { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('Could not retrieve this font from Google Drive.');
      const blob = await response.blob();
      const family = 'MAP132-' + String(asset.id).replace(/[^a-z0-9]/gi, '');
      const face = new FontFace(family, await blob.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      sample.style.fontFamily = '"' + family + '", sans-serif';
      showMessage('Font preview loaded: ' + asset.name);
    } catch (error) {
      showMessage(error.message || 'Font preview failed.', true);
    } finally { if (button) button.disabled = false; }
  }

  async function loadCategory(category, append) {
    if (!state.connected || !state.authenticated || !category) return;
    const cursor = append ? state.cursor : null;
    const query = '/api/my-drive/assets?limit=50&category=' + encodeURIComponent(category) + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const data = await request(query);
    if (state.activeCategory !== category) return;
    const incoming = Array.isArray(data.assets) ? data.assets : [];
    if (append) {
      const ids = new Set(state.assets.map(asset => asset.id));
      state.assets = state.assets.concat(incoming.filter(asset => !ids.has(asset.id)));
    } else {
      state.assets = incoming;
    }
    state.cursor = typeof data.cursor === 'string' && data.cursor ? data.cursor : null;
    state.categoryCursors[category] = state.cursor;
    renderAssets();
    showMessage(category + ' loaded · ' + state.assets.length + ' resource(s).');
  }

  async function refreshState(force) {
    // A login can complete while the initial signed-out session check is still in flight.
    // Wait for that stale check, then perform a fresh check with the newly-set cookie.
    if (state.refreshing) {
      if (!force || !state.refreshPromise) return;
      await state.refreshPromise;
    }
    if (state.refreshing) return;
    state.refreshing = true;
    let finishRefresh;
    state.refreshPromise = new Promise(resolve => { finishRefresh = resolve; });
    try {
      const session = await request('/api/admin/session');
      state.authenticated = Boolean(session.authenticated);
      state.demo = Boolean(session.demo);
      gate.hidden = state.authenticated;
      content.hidden = !state.authenticated;
      logoutButton.hidden = !state.authenticated;
      if (!state.authenticated) {
        state.connected = false; state.assets = []; state.cursor = null; state.activeCategory = null; renderAssets();
        showMessage('Enter your MAP132 Admin password to open My Drive.');
        return;
      }
      try {
        const drive = await request('/api/my-drive/session');
        state.connected = Boolean(drive.connected);
        state.demo = state.demo || Boolean(drive.demo);
      } catch (driveError) {
        // Google Drive may be disconnected/expired while the MAP132 Admin
        // session is still valid. Do not turn a Drive-session 401 into Admin logout.
        state.connected = false;
      }
      $('myDriveConnect').textContent = state.demo ? 'Google Drive disabled in preview' : (state.connected ? 'Reconnect Google Drive' : 'Connect Google Drive');
      setBusy(false);
      state.assets = []; state.cursor = null; state.activeCategory = null; state.categoryCursors = {};
      const routeParams = new URLSearchParams(window.location.search);
      const routeCategory = categories.includes(routeParams.get('driveCategory')) ? routeParams.get('driveCategory') : null;
      state.activeCategory = routeCategory;
      renderAssets();
      if (state.demo) showMessage('Demo preview unlocked. Choose a category to load sample resources; Google Drive and imports are disabled.');
      else if (state.connected) showMessage('Google Drive connected. Choose a category to load its resources.');
      else showMessage('You are logged in. Connect Google Drive to import and retrieve resources.');
      if (routeCategory && state.connected) {
        try { await loadCategory(routeCategory, false); }
        catch (error) { showMessage(error.message || 'Could not load this resource category.', true); }
      }
    } catch (error) {
      state.authenticated = false;
      state.demo = false;
      gate.hidden = false; content.hidden = true;
      logoutButton.hidden = true;
      state.connected = false; state.assets = []; state.cursor = null; state.activeCategory = null; renderAssets();
      showMessage(error.status === 401 ? 'Enter your MAP132 Admin password to open My Drive.' : (error.message || 'Admin login required. Please try again.'), true);
    } finally {
      state.refreshing = false;
      state.refreshPromise = null;
      setBusy(false);
      finishRefresh();
    }
  }

  async function login(event) {
    if (event) event.preventDefault();
    if (state.busy || !loginPassword || !loginPassword.value) return;
    setBusy(true);
    showMessage('Signing in to MAP132…');
    try {
      await post('/api/admin/login', { password: loginPassword.value });
      loginPassword.value = '';
      await refreshState(true);
    } catch (error) {
      showMessage(error.message || 'Admin login failed. Check the password and try again.', true);
      setBusy(false);
      if (loginPassword) loginPassword.focus();
    }
  }

  async function logout() {
    if (state.busy) return;
    setBusy(true);
    try {
      await post('/api/admin/logout');
      state.authenticated = false; state.connected = false; state.demo = false; state.assets = []; state.cursor = null; state.activeCategory = null; state.categoryCursors = {};
      gate.hidden = false; content.hidden = true; logoutButton.hidden = true;
      renderAssets();
      showMessage('Logged out. My Drive is now locked.');
    } catch (error) {
      showMessage(error.message || 'Could not log out. Please retry.', true);
    } finally { setBusy(false); }
  }

  async function connectDrive() {
    setBusy(true);
    showMessage('Preparing secure Google Drive authorization…');
    try {
      const result = await post('/api/my-drive/oauth/start');
      if (!result.authorizationUrl) throw new Error('Google did not return an authorization page.');
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      showMessage(error.message || 'Could not start Google Drive connection.', true);
      setBusy(false);
    }
  }

  function loadPicker() {
    if (window.google && window.google.picker && window.gapi) return Promise.resolve();
    if (state.pickerPromise) return state.pickerPromise;
    state.pickerPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-map132-google-api]');
      const script = existing || document.createElement('script');
      const ready = () => {
        if (!window.gapi) { reject(new Error('Google API library did not load.')); return; }
        window.gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Google Picker could not load.')) });
      };
      if (existing) {
        if (window.gapi) ready();
        else existing.addEventListener('load', ready, { once: true });
      } else {
        script.src = 'https://apis.google.com/js/api.js';
        script.async = true; script.defer = true; script.dataset.map132GoogleApi = 'true';
        script.onload = ready;
        script.onerror = () => reject(new Error('Google API library could not load.'));
        document.head.appendChild(script);
      }
    });
    return state.pickerPromise;
  }

  function soundEffectSubcategory(path) {
    const text = String(path || '').toLowerCase().replace(/[_-]+/g, ' ').replace(/\.[a-z0-9]+$/i, ' ');
    const rules = [
      ['Logo Reveal',['logo reveal','logo sting','ident']],
      ['Cinematic Hit',['cinematic hit','cinematic impact','cinematic boom','epic hit']],
      ['Heartbeat',['heartbeat','heart beat','pulse']],
      ['Transition',['transition','transitions','trans']],
      ['Whoosh',['whoosh','swoosh','whip','swish']],
      ['Riser',['riser','rising','uplifter','build up','build-up']],
      ['Impact',['impact','slam','thud','hit']],
      ['Boom',['boom','explosion','blast','爆']],
      ['Swipe',['swipe','page turn','drag']],
      ['Punch',['punch','fist','knock']],
      ['Suspense',['suspense','tension','thriller','dread']],
      ['Ambient',['ambient','atmosphere','room tone','drone']],
      ['Gunshots',['gunshot','gun shot','gunfire','weapon reload','shell casing']],
      ['Foley',['foley','cloth','leather','handling']],
      ['Footsteps',['footstep','foot steps','walking','running steps']],
      ['Action',['action','fight','battle','weapon','gun','chase']],
      ['Horror',['horror','scary','fear','creepy','monster']],
      ['Nature',['nature','forest','wind','birds','rain','thunder']],
      ['Crowd',['crowd','cheer','applause','clapping']],
      ['Vehicle',['vehicle','car','engine','motor','tyre','tire']],
      ['UI',['ui sound','interface','notification','click','button']],
      ['Animal',['animal','dog','cat','horse','bird','wolf']],
      ['Water',['water','splash','ocean','underwater']],
      ['Fire',['fire','flame','burning','torch']]
    ];
    for (const [label, terms] of rules) if (terms.some(term => text.includes(term))) return label;
    return 'Other Effects';
  }

  function classifyResource(fileName, relativePath) {
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    const supported = ['ttf','otf','woff','woff2','mp3','wav','aac','m4a','ogg','flac','mp4','mov','webm','m4v','jpg','jpeg','png','webp','gif','avif','svg','zip','aep','mogrt','prproj','prfpset','ffx','cube','look','drx','setting','preset','prm'];
    if (!supported.includes(ext)) return null;
    const text = (String(relativePath || '') + ' ' + fileName).toLowerCase().replace(/[_-]+/g, ' ');
    const has = words => words.some(word => text.includes(word));
    const font = ['ttf','otf','woff','woff2'].includes(ext), audio = ['mp3','wav','aac','m4a','ogg','flac'].includes(ext);
    const video = ['mp4','mov','webm','m4v'].includes(ext), image = ['jpg','jpeg','png','webp','gif','avif','svg'].includes(ext);
    const plugin = ['aep','mogrt','prproj','prfpset','ffx','cube','look','drx','setting','preset','prm'].includes(ext);
    if (has(['sound effect','sound effects','sfx','whoosh','riser','impact','boom','transition','heartbeat','foley'])) return { category:'Sound Effects', kind:'audio', subcategory:soundEffectSubcategory(text) };
    if (has(['wedding','marriage','pelli'])) return { category:'Wedding', kind:font?'font':audio?'audio':video?'video':image?'image':'template' };
    if (has(['birthday','bday','birth day'])) return { category:'Birthday', kind:font?'font':audio?'audio':video?'video':image?'image':'template' };
    if (has(['trailer bgm','trailer music','trailer','background music','bgm','cinematic score'])) return { category:'Trailer BGMs', kind:audio?'audio':font?'font':video?'video':image?'image':'archive' };
    if (has(['plugin','plugins','preset pack','presets'])) return { category:'Plugins', kind:plugin?'template':'archive' };
    if (font) return { category:'Fonts', kind:'font' };
    if (audio) return { category:'Sound Effects', kind:'audio', subcategory:soundEffectSubcategory(text) };
    if (video) return { category:'Videos', kind:'video' };
    if (image) return { category:'Images', kind:'image' };
    if (plugin || ext === 'zip') return { category:'Plugins', kind:'archive' };
    return null;
  }

  async function syncSelectedFolder(rootId, rootName) {
    const queue = [{ id:rootId, name:rootName, path:rootName }], visited = new Set(), candidates = [];
    let scanned = 0;
    while (queue.length && scanned < 5000) {
      const folder = queue.shift();
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      let pageToken = '';
      do {
        const url = new URL('/api/my-drive/files', window.location.origin);
        url.searchParams.set('parentId', folder.id);
        if (pageToken) url.searchParams.set('pageToken', pageToken);
        const page = await request(url.toString());
        for (const file of page.files || []) {
          scanned++;
          const path = folder.path + '/' + file.name;
          if (file.mimeType === 'application/vnd.google-apps.folder') queue.push({ id:file.id, name:file.name, path });
          else {
            const classification = classifyResource(file.name, path);
            if (classification) candidates.push({ id:file.id, name:file.name, path, category:classification.category, kind:classification.kind, subcategory:classification.subcategory, size:Number(file.size||0), mimeType:file.mimeType });
          }
          if (scanned >= 5000) break;
        }
        pageToken = page.nextPageToken || '';
      } while (pageToken && scanned < 5000);
      showMessage('Scanning selected folder… ' + scanned + ' item(s) checked; ' + candidates.length + ' supported.');
    }
    let saved = 0, skipped = 0, failed = 0;
    for (let index = 0; index < candidates.length; index++) {
      const file = candidates[index];
      if (file.size > 100 * 1024 * 1024) { skipped++; continue; }
      try {
        showMessage('Saving ' + (index + 1) + ' of ' + candidates.length + ' · ' + file.category + ' · ' + file.name);
        const response = await fetch('/api/my-drive/download/' + encodeURIComponent(file.id), { credentials:'same-origin', cache:'no-store' });
        if (!response.ok) throw new Error('Could not download ' + file.name + ' from the selected folder.');
        const bytes = await response.arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength > 100 * 1024 * 1024) { skipped++; continue; }
        if (file.name.toLowerCase().endsWith('.zip')) {
          const extracted = await extractZipResources(new File([bytes],file.name,{type:'application/zip'}),0,{entries:0,bytes:0});
          skipped += extracted.issues.length;
          for (const asset of extracted.assets) {
            const result = await uploadResource(asset.file,asset.category,file.path+'/'+asset.path,asset.subcategory);
            if (result.duplicate) skipped++; else saved++;
          }
        } else {
          const upload = await fetch('/api/my-drive/assets', { method:'POST', credentials:'same-origin', headers:{ 'Content-Type':file.mimeType || 'application/octet-stream', 'X-Asset-Name':encodeURIComponent(file.name), 'X-Asset-Category':file.category, 'X-Asset-Subcategory':file.subcategory || '', 'X-Asset-Source-Path':encodeURIComponent(file.path) }, body:bytes });
          const result = await upload.json().catch(() => ({}));
          if (!upload.ok) throw new Error(result.error || 'Could not save ' + file.name + '.');
          if (result.duplicate) skipped++; else saved++;
        }
      } catch (error) { failed++; }
    }
    await reloadOpenCategory();
    showMessage('Folder sync complete: ' + saved + ' saved, ' + skipped + ' skipped/duplicate, ' + failed + ' failed. Only the selected folder was scanned.');
  }

  async function openFolderPicker() {
    if (!state.connected || state.busy) return;
    setBusy(true); showMessage('Preparing Google Drive folder picker…');
    try {
      const config = await request('/api/my-drive/picker-config');
      if (!config.pickerEnabled || !config.developerKey) throw new Error('Google Picker API key is not configured in Cloudflare.');
      await loadPicker();
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes('application/vnd.google-apps.folder');
      const picker = new window.google.picker.PickerBuilder().addView(view).setOAuthToken(config.accessToken).setDeveloperKey(config.developerKey).setAppId(config.appId).setTitle('Choose one folder for MAP132 Workspace')
        .setCallback(async data => {
          if (data.action === window.google.picker.Action.CANCEL) { setBusy(false); showMessage('Folder selection cancelled.'); return; }
          if (data.action !== window.google.picker.Action.PICKED) return;
          const folder = data.docs && data.docs[0];
          if (!folder || !folder.id) { setBusy(false); showMessage('No folder was selected.', true); return; }
          try { await syncSelectedFolder(folder.id, String(folder.name || 'Selected Drive folder')); }
          catch (error) { showMessage(error.message || 'Folder sync failed.', true); }
          finally { setBusy(false); }
        }).build();
      picker.setVisible(true);
      showMessage('Choose one folder. Only that folder and its nested folders will be scanned.');
    } catch (error) { showMessage(error.message || 'Google Drive folder picker failed.', true); setBusy(false); }
  }
  async function uploadResource(file, category, relativePath, subcategory) {
    const response = await fetch('/api/my-drive/assets', {
      method: 'POST', credentials: 'same-origin',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-Asset-Name': encodeURIComponent(file.name),
        'X-Asset-Category': category || 'Other',
        'X-Asset-Subcategory': subcategory || '',
        'X-Asset-Source-Path': encodeURIComponent(relativePath || file.name)
      },
      body: file
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || ('Could not save ' + file.name));
    return data;
  }

  function classifyZipResource(path) {
    const name = path.split('/').pop() || path;
    const ext = (name.split('.').pop() || '').toLowerCase();
    const supported = ['ttf','otf','woff','woff2','mp3','wav','aac','m4a','ogg','flac','mp4','mov','webm','m4v','jpg','jpeg','png','webp','gif','avif','svg','aep','mogrt','prproj','prfpset','ffx','cube','look','drx','setting','preset','prm'];
    if (!supported.includes(ext)) return null;
    const text = path.toLowerCase().replace(/[_-]+/g, ' ');
    const has = words => words.some(word => text.includes(word));
    const font = ['ttf','otf','woff','woff2'].includes(ext);
    const audio = ['mp3','wav','aac','m4a','ogg','flac'].includes(ext);
    const video = ['mp4','mov','webm','m4v'].includes(ext);
    const image = ['jpg','jpeg','png','webp','gif','avif','svg'].includes(ext);
    if (has(['sound effect','sound effects','sfx','whoosh','riser','impact','boom','transition','heartbeat','foley'])) return { category:'Sound Effects', kind:'audio', subcategory:soundEffectSubcategory(text) };
    if (has(['wedding','marriage','pelli'])) return { category:'Wedding', kind:font?'font':audio?'audio':video?'video':image?'image':'template' };
    if (has(['birthday','bday','birth day'])) return { category:'Birthday', kind:font?'font':audio?'audio':video?'video':image?'image':'template' };
    if (has(['trailer bgm','trailer music','trailer','background music','bgm','cinematic score'])) return { category:'Trailer BGMs', kind:audio?'audio':font?'font':video?'video':image?'image':'template' };
    if (audio) return { category:'Sound Effects', kind:'audio', subcategory:soundEffectSubcategory(text) };
    if (has(['plugin','plugins','preset pack','presets'])) return { category:'Plugins', kind:'template' };
    if (font) return { category:'Fonts', kind:'font' };
    if (audio) return { category:'Sound Effects', kind:'audio' };
    if (video) return { category:'Videos', kind:'video' };
    if (image) return { category:'Images', kind:'image' };
    return { category:'Plugins', kind:'template' };
  }

  // CRC-32 (IEEE 802.3) used to verify extracted ZIP entry bytes.
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  async function extractZipResources(file, depth, budget) {
    depth = depth || 0;
    budget = budget || { entries:0, bytes:0 };
    if (depth > 4) throw new Error('Nested ZIP depth exceeds the safe limit of 4 levels.');
    if (file.size > 100 * 1024 * 1024) throw new Error('ZIP archive exceeds the 100 MB device import limit.');
    const buffer = await file.arrayBuffer(), view = new DataView(buffer), bytes = new Uint8Array(buffer);
    const minEnd = Math.max(0, bytes.length - 22 - 65535);
    let end = -1;
    for (let i = bytes.length - 22; i >= minEnd; i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('ZIP directory is missing or invalid.');
    const disk = view.getUint16(end + 4, true), centralDisk = view.getUint16(end + 6, true);
    const diskEntries = view.getUint16(end + 8, true), count = view.getUint16(end + 10, true);
    const directorySize = view.getUint32(end + 12, true), directoryOffset = view.getUint32(end + 16, true);
    if (disk || centralDisk || diskEntries !== count || count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) throw new Error('Multi-disk and ZIP64 archives are not supported.');
    if (count > 2000 || directoryOffset + directorySize > end) throw new Error('ZIP archive exceeds the supported entry count or has an invalid directory.');
    const decoder = new TextDecoder('utf-8', { fatal:false }), assets = [], issues = [];
    let offset = directoryOffset, localTotal = 0;
    for (let index = 0; index < count; index++) {
      if (offset + 46 > directoryOffset + directorySize || view.getUint32(offset, true) !== 0x02014b50) throw new Error('ZIP central directory contains an invalid entry.');
      const madeBy=view.getUint16(offset+4,true), flags=view.getUint16(offset+8,true), method=view.getUint16(offset+10,true);
      const expectedCrc=view.getUint32(offset+16,true), compressedSize=view.getUint32(offset+20,true), size=view.getUint32(offset+24,true);
      const nameLength=view.getUint16(offset+28,true), extraLength=view.getUint16(offset+30,true), commentLength=view.getUint16(offset+32,true);
      const attrs=view.getUint32(offset+38,true), localOffset=view.getUint32(offset+42,true);
      const nameStart=offset+46, next=nameStart+nameLength+extraLength+commentLength;
      if(next>directoryOffset+directorySize) throw new Error('ZIP entry metadata is truncated.');
      const rawName=decoder.decode(bytes.subarray(nameStart,nameStart+nameLength)).replace(/\\/g,'/');
      offset=next;
      const parts=rawName.split('/'), name=parts[parts.length-1]||'';
      const unixMode=(madeBy>>8)===3?attrs>>>16:0;
      if(!rawName||rawName.startsWith('/')||/^[a-zA-Z]:/.test(rawName)||parts.some(part=>part==='..')||rawName.endsWith('/')||(unixMode&0xf000)===0xa000||(flags&1)) { issues.push(rawName+' · unsafe, encrypted or directory entry skipped'); continue; }
      if(method!==0&&method!==8){issues.push(rawName+' · unsupported compression skipped');continue;}
      if(compressedSize===0xffffffff||size===0xffffffff||localOffset===0xffffffff) throw new Error('ZIP64 entries are not supported.');
      const ratio=compressedSize>0?size/compressedSize:(size?Infinity:1);
      if(size>25*1024*1024||ratio>100||budget.entries+1>2000||budget.bytes+size>250*1024*1024){issues.push(rawName+' · archive safety limit skipped');continue;}
      budget.entries++;budget.bytes+=size;localTotal+=size;
      if(localOffset+30>bytes.length||view.getUint32(localOffset,true)!==0x04034b50) throw new Error('ZIP local file header is invalid.');
      const localFlags=view.getUint16(localOffset+6,true),localMethod=view.getUint16(localOffset+8,true);
      const localNameLength=view.getUint16(localOffset+26,true),localExtraLength=view.getUint16(localOffset+28,true);
      const localName=decoder.decode(bytes.subarray(localOffset+30,localOffset+30+localNameLength)).replace(/\\/g,'/');
      if(localName!==rawName||localMethod!==method||localFlags!==flags) throw new Error('ZIP local and central directory records do not match.');
      const dataStart=localOffset+30+localNameLength+localExtraLength,dataEnd=dataStart+compressedSize;
      if(dataEnd>bytes.length) throw new Error('ZIP file data is truncated.');
      const compressed=bytes.slice(dataStart,dataEnd);
      let output;
      if(method===0) output=compressed.buffer.slice(compressed.byteOffset,compressed.byteOffset+compressed.byteLength);
      else {
        if(typeof DecompressionStream==='undefined') throw new Error('This browser does not support safe ZIP deflate extraction. Update Chrome and retry.');
        output=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      }
      const outBytes=new Uint8Array(output);
      if(outBytes.byteLength!==size||crc32(outBytes)!==expectedCrc) throw new Error('ZIP entry failed size or CRC integrity validation.');
      const ext=(name.split('.').pop()||'').toLowerCase();
      if(ext==='zip'){
        const nested=await extractZipResources(new File([outBytes],name,{type:'application/zip'}),depth+1,budget);
        nested.assets.forEach(asset=>assets.push({...asset,path:rawName+'/'+asset.path}));
        issues.push(...nested.issues);
      } else {
        const classification=classifyZipResource(rawName);
        if(!classification){issues.push(rawName+' · unsupported file skipped');continue;}
        const mimeMap={ttf:'font/ttf',otf:'font/otf',woff:'font/woff',woff2:'font/woff2',mp3:'audio/mpeg',wav:'audio/wav',aac:'audio/aac',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac',mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',m4v:'video/x-m4v',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif',svg:'image/svg+xml'};
        assets.push({file:new File([outBytes],name,{type:mimeMap[ext]||'application/octet-stream'}),category:classification.category,subcategory:classification.subcategory,path:rawName});
      }
    }
    return {assets,issues};
  }

  async function importZip(file) {
    if (!file || state.busy) return;
    if (!state.connected) { showMessage('Connect Google Drive first so extracted files can be saved into MAP132 Workspace.', true); return; }
    setBusy(true);
    try {
      showMessage('Scanning ZIP and nested ZIP archives for supported resources…');
      const extracted = await extractZipResources(file,0,{entries:0,bytes:0});
      if (!extracted.assets.length) throw new Error('No supported resources were found in this ZIP. Unsupported or unsafe entries were skipped.');
      let saved=0,duplicates=0;
      for(let index=0;index<extracted.assets.length;index++){
        const asset=extracted.assets[index];
        showMessage('Extracting and saving '+(index+1)+' of '+extracted.assets.length+' · '+asset.category+' · '+asset.file.name);
        const result=await uploadResource(asset.file,asset.category,asset.path,asset.subcategory);
        if(result.duplicate)duplicates++;else saved++;
      }
      await loadAssets(false);
      showMessage('ZIP import complete: '+saved+' saved, '+duplicates+' duplicate(s), '+extracted.issues.length+' skipped item(s). Nested ZIPs were scanned automatically.');
    } catch (error) { showMessage(error.message || 'ZIP import failed.', true); }
    finally {
      setBusy(false);
      const input = $('myDriveLocalZip');
      if (input) input.value = '';
    }
  }

  async function loadMore() {
    if (!state.cursor || state.busy || !state.activeCategory) return;
    setBusy(true);
    try { await loadCategory(state.activeCategory, true); }
    catch (error) { showMessage(error.message || 'Could not load more saved resources.', true); }
    finally { setBusy(false); }
  }

  async function removeAsset(asset) {
    if (state.busy || !window.confirm('Remove ' + asset.name + ' from your MAP132 saved resources?')) return;
    setBusy(true);
    try {
      await request('/api/my-drive/assets/' + encodeURIComponent(asset.id), { method: 'DELETE' });
      await loadAssets(false);
      showMessage('Resource removed from your MAP132 Workspace folder.');
    } catch (error) { showMessage(error.message || 'Could not remove this resource.', true); }
    finally { setBusy(false); }
  }

  if (loginForm) loginForm.addEventListener('submit', login);
  if (passwordToggle && loginPassword) passwordToggle.addEventListener('click', () => {
    const reveal = loginPassword.type === 'password';
    loginPassword.type = reveal ? 'text' : 'password';
    passwordToggle.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    passwordToggle.setAttribute('aria-pressed', String(reveal));
    passwordToggle.innerHTML = reveal
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4-.8"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  });
  $('myDriveConnect').addEventListener('click', connectDrive);
  $('myDrivePicker').addEventListener('click', openFolderPicker);
  $('myDriveChooseZip').addEventListener('click', () => $('myDriveLocalZip').click());
  $('myDriveLocalZip').addEventListener('change', event => { const file = event.target.files && event.target.files[0]; if (file) void importZip(file); });
  if (logoutButton) logoutButton.addEventListener('click', logout);

  const refreshButton = $('myDriveRefresh');
  if (refreshButton) refreshButton.addEventListener('click', () => { setBusy(true); refreshState(); });

  const params = new URLSearchParams(window.location.search);
  if (params.get('myDrive') === 'connected' || params.get('myDrive') === 'cancelled') {
    const tab = document.querySelector('[data-resource-view="my-drive"]');
    if (tab) tab.click();
    const clean = new URL(window.location.href);
    clean.searchParams.delete('myDrive');
    window.history.replaceState({}, '', clean.pathname + clean.search + clean.hash);
  }
  window.addEventListener('focus', () => { if (!state.busy) refreshState(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !state.busy) refreshState(); });
  refreshState();
})();
