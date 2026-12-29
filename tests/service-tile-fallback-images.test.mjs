import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('empty hero service categories use theme-specific treatments while published Drive videos use lightweight posters', () => {
  const source = read('../src/HomeSlider.tsx');
  const css = read('../src/HomeSlider.css');
  assert.ok(source.includes("driveVideo?.driveFileId ? <img"));
  assert.ok(source.includes("'/api/portfolio/poster/' + encodeURIComponent(driveVideo.driveFileId)"));
  assert.ok(!source.includes("driveVideo?.driveFileId ? <video"));
  assert.ok(source.includes("'/api/portfolio/video/' + encodeURIComponent(heroDrivePreview.driveFileId)"), 'full video should still load in the user-opened preview');
  assert.ok(source.includes('<span className="ms-service-tile-empty" aria-hidden="true" />'));

  const themes = ['celebrations', 'reels', 'youtube', 'advertising', 'ai'];
  const imageUrls = [];
  for (const theme of themes) {
    const selector = `.ms-service-tile[data-service-theme="${theme}"] .ms-service-tile-empty{`;
    const rule = css.split('\n').find(line => line.startsWith(selector) && line.includes('background-image:'));
    assert.ok(rule, `missing fallback image rule for ${theme}`);

    const urlStart = rule.indexOf('url("https://images.unsplash.com/photo-');
    assert.notEqual(urlStart, -1, `missing Unsplash photo URL for ${theme}`);
    const valueStart = urlStart + 'url("'.length;
    const valueEnd = rule.indexOf('"', valueStart);
    assert.ok(valueEnd > valueStart, `malformed photo URL for ${theme}`);
    imageUrls.push(rule.slice(valueStart, valueEnd));
  }

  assert.equal(new Set(imageUrls).size, themes.length, 'each photo-backed empty category must use a distinct photo');
  assert.ok(css.includes('.ms-service-tile[data-service-theme="cinematic"] .ms-service-tile-empty {') && css.includes('linear-gradient(145deg, #29251f, #10141b 72%)'), 'cinematic empty category should use a local gradient, not a stock photo');
});


test('public pages use distinct, context-appropriate visual treatments', () => {
  const css = read('../src/HomeSlider.css');
  const imageFreeStart = css.indexOf('/* Image-free Home hero:');
  const imageFreeEnd = css.indexOf('/* Desktop CLS guard:', imageFreeStart);
  const imageFreeHome = css.slice(imageFreeStart, imageFreeEnd < 0 ? undefined : imageFreeEnd);
  assert.ok(imageFreeHome.includes('.map132-slider-site .ms-home-page[data-active="true"] {') && imageFreeHome.includes('radial-gradient') && !imageFreeHome.includes('url('), 'Home should use a cinematic gradient without a background photo');
  assert.ok(css.includes('.map132-slider-site .ms-work-page[data-active="true"] {') && css.includes('work-category-tab:nth-child(1)'), 'Portfolio should use image-led category filters');
  assert.ok(css.includes('.map132-slider-site .ms-work-page[data-active="true"] .work-category-tab:nth-child(2)') && css.includes('photo-1547911139'), 'Wedding category should use wedding imagery');
  assert.ok(css.includes('.map132-slider-site .ms-services-page[data-active="true"] {') && css.includes('.ms-services-page[data-active="true"] .ms-service-detail[data-service-theme="advertising"] .ms-service-detail-image'), 'Services should use category-specific image cards');
  assert.ok(css.includes('.map132-slider-site .ms-studio-page[data-active="true"] {') && css.includes('photo-1778052404716'), 'Studio should use an editing-workspace image');
  const contactSelector = '.map132-slider-site .ms-contact-page[data-active="true"] {';
  const contactStart = css.lastIndexOf(contactSelector);
  const contactRule = css.slice(contactStart, css.indexOf('}', contactStart));
  assert.ok(contactStart >= 0 && contactRule.includes('radial-gradient') && !contactRule.includes('images.unsplash.com'), 'Contact should keep a calm, non-stock-photo enquiry backdrop');
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
  const component = read('../src/HomeSlider.tsx');
  for (const [name, id] of [['ms-home-page', 'home'], ['ms-work-page', 'work'], ['ms-services-page', 'services'], ['ms-studio-page', 'studio'], ['ms-contact-page', 'contact']]) {
    assert.ok(component.includes(`id="${id}"`) && component.includes(`ms-page ${name}`) && component.includes('data-active="true"'), `${name} should be an addressable vertical section exposing its visual treatment`);
  }
  assert.ok(css.includes('.ms-work-page[data-active=\"true\"] .work-category-tab:nth-child(1)'));
  assert.ok(css.includes('.ms-services-page[data-active=\"true\"] .ms-service-detail[data-service-theme=\"cinematic\"]'));

});

test('Services page uses six distinct high-resolution category-specific cinematic visuals', () => {
  const css = read('../src/HomeSlider.css');
  const refresh = css.slice(css.lastIndexOf('/* Services visual refresh v2:'));
  const ids = [
    'photo-1485846234645-a62644f84728',
    'photo-1511285560929-80b456fea0bc',
    'photo-1492619375914-88005aa9e8fb',
    'photo-1598488035139-bdbb2231ce04',
    'photo-1523275335684-37898b6baf30',
    'photo-1535223289827-42f1e9919769',
  ];
  for (const id of ids) assert.ok(refresh.includes(id), `missing refreshed Services image ${id}`);
  assert.equal(new Set(ids.filter(id => refresh.includes(id))).size, 6);
  assert.ok((refresh.match(/w=900&q=78/g) || []).length === 6, 'all six Services images should use the same optimized delivery size');
});
