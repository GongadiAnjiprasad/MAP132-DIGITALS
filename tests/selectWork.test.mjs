import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/HomeSlider.tsx', import.meta.url), 'utf8');
const homeCss = readFileSync(new URL('../src/HomeSlider.css', import.meta.url), 'utf8');

test('Selected Work keeps all six category tabs available on the same page', () => {
  for (const label of ['Cinematic Films','Wedding & Events','Brand Promotions','AI Video Creation','Reels & Shorts','YouTube Videos']) {
    assert.ok(home.includes("id: '" + label + "'"), label + ' category should be present');
  }
  assert.ok(home.includes('work-category-tabs'));
  assert.ok(home.includes('aria-label="Choose a project category"'));
  assert.ok(homeCss.includes('.ms-work-page .work-category-tabs'));
  assert.match(homeCss, /\.ms-work-page \.work-category-tabs\s*\{[^}]*position:\s*static/s);
  assert.doesNotMatch(homeCss, /\.ms-work-page \.work-category-tabs\s*\{[^}]*position:\s*sticky/s);
});

test('Selecting a category filters the real project data without a separate showcase jump', () => {
  assert.ok(home.includes('const selectedWorkItems = activeProjectCategory === null ? [] : content.items.filter'));
  assert.ok(home.includes('onClick={() => selectWorkCategory(category.id)}'));
  assert.ok(home.includes('onClick={() => selectWorkCategory(\'All Projects\')}'));
  assert.ok(!home.includes('selectedWorkShowcaseRef'));
  assert.ok(!home.includes('selectedWorkShowcaseItem'));
  assert.ok(!home.includes('sampleProjects'));
});

test('The gallery displays every matching project across pages without duplicating a featured item', () => {
  assert.ok(home.includes('const projectsPerPage = 6'));
  assert.ok(home.includes('const selectedWorkPageCount = Math.max(1, Math.ceil(orderedWorkItems.length / projectsPerPage))'));
  assert.ok(home.includes('const paginatedWorkItems = orderedWorkItems.slice'));
  assert.ok(home.includes('paginatedWorkItems.map(item =>'));
  assert.ok(home.includes('orderedWorkItems.length > projectsPerPage'));
  assert.ok(home.includes('Page {activeProjectPage} of {selectedWorkPageCount}'));
  assert.ok(homeCss.includes('.ms-work-pagination'));
});

test('Changing category resets pagination and All Projects remains an explicit choice', () => {
  assert.ok(home.includes('const selectWorkCategory = (category: string) => { setActiveProjectCategory(category); setActiveProjectPage(1); }'));
  assert.ok(home.includes('aria-pressed={activeProjectCategory === category.id}'));
  assert.ok(home.includes('aria-pressed={activeProjectCategory === \'All Projects\'}'));
});

test('Empty categories are clearly labelled without inventing sample client projects', () => {
  assert.ok(home.includes("'COMING SOON'"));
  assert.ok(home.includes('Selected work is being prepared'));
  assert.ok(home.includes('New projects will appear here when published.'));
  assert.ok(!home.includes('Reference moodboard only'));
});

test('Category tabs and pagination remain usable on mobile and respect reduced motion', () => {
  assert.ok(homeCss.includes('@media(max-width:760px)'));
  assert.ok(homeCss.includes('@media(prefers-reduced-motion:reduce)'));
  assert.ok(home.includes('aria-label="Project gallery pages"'));
});


test('All six category choices are arranged in a three-column, two-row grid', () => {
  assert.ok(homeCss.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'));
  assert.ok(homeCss.includes('.ms-work-page .work-category-tabs'));
  assert.ok(homeCss.includes('overflow: visible'));
});


test('Selected Work scroll layout keeps tabs, results, project media and pagination in normal document flow', () => {
  assert.match(homeCss, /\.ms-work-page \.work-category-tabs\s*\{[^}]*position:\s*static/s);
  assert.match(homeCss, /\.ms-work-results-heading\s*\{[^}]*display:\s*flex/s);
  assert.match(homeCss, /\.ms-project-frame\s*\{[^}]*position:\s*relative/s);
  assert.match(homeCss, /\.ms-project-frame\s*\{[^}]*overflow:\s*hidden/s);
  assert.match(homeCss, /\.ms-work-pagination\s*\{[^}]*display:\s*flex/s);
  assert.ok(home.includes('<div className="ms-project-grid">'));
  assert.ok(home.includes('<ProjectPreview item={item}/>'));
});


test('responsive page arrows stay out of content on narrow desktop and tablet widths', () => {
  assert.match(homeCss, /@media\s*\(max-width:\s*1200px\)[\s\S]*?\.ms-controls \.ms-arrow\s*\{[^}]*display:\s*none\s*!important/s);
});

test('Contact form marks every required field and gives email more input room', () => {
  for (const label of ['Your name','Email','Phone','Service needed','Project details']) {
    assert.ok(home.includes('<span>' + label + ' <b className="ms-required-mark"'), label + ' required marker');
  }
  assert.match(homeCss, /\.ms-form-row\s*\{[^}]*minmax\(0,1\.2fr\)[^}]*minmax\(0,\.8fr\)/s);
  assert.ok(homeCss.includes('box-sizing: border-box'));
});

test('Portfolio cards and hero preview never expose legacy raw Drive paths', () => {
  assert.ok(home.includes('function projectDescription(item: PortfolioItem)'));
  assert.ok(home.includes('MAP132\\s+Portfolio'));
  assert.ok(home.includes('<p>{projectDescription(item)}</p>'));
  assert.ok(home.includes('projectDescription(heroDrivePreview)'));
});

test('Editor Workspace footer link has readable light-theme contrast', () => {
  assert.match(homeCss, /data-theme="light"\] \.ms-footer \.ms-studio-link\s*\{[^}]*color:\s*#624216[^}]*opacity:\s*1/s);
});
