# MAP132 Photo & Poster Studio (M20)

## Scope
A separate, browser-local creative module for quick photo and poster editing. It supplements the video-first Editor Workspace; it does not replace Cinematic Lab, SFX, fonts, My Drive, or the public portfolio.

Supported design categories in the first MVP:
- YouTube thumbnails
- Birthday frames
- Album layouts
- Business promotions
- Real-estate promotions
- General promotions
- Political/public-campaign posters
- All-purpose festival and social posters

Language scope is deliberately limited to Telugu and English.

## First isolated implementation
- Entry page: \`/photo-studio.html\` (source: \`public/photo-studio.html\`)
- Template selection with category filtering and editable title/subtitle
- 22 distinct composition directions with separate layout treatments: cinematic drama, gaming impact, editorial type, layered collage, pop celebration, tactile paper, vintage film, neo-minimal business, glass architecture, zine promotion, heritage campaign, rangoli-inspired festival, and more
- Trend inspiration grounded in 2026 design forecasts: cinematic drama, Indian heritage/cultural flavour, expressive typography, collage/layering, tactile/imperfect textures, saturated colour, and restrained minimalism. These are creative directions, not a claim that every design trend is covered.
- Local photo upload and placement
- Background, accent and text colour controls
- Telugu/English font choices
- 16:9, 4:5, 1:1, 9:16 and 4:3 canvas presets
- High-resolution PNG export\n- Layered Photoshop PSD export using the MIT-licensed `ag-psd` writer, loaded on demand from a pinned CDN version; exports separate background, decorative graphic, photo and typography pixel layers plus a composite preview. Text layers are rasterized pixels rather than live Photoshop type layers.
- Passport photo print-sheet utility with custom dimensions, A4/4×6/5×7 paper choices, requested copy count, and automatic full-size fit calculation

## Safety and accuracy notes
- The uploaded image is loaded with a browser object URL and drawn locally; the image is not uploaded to MAP132.
- Passport dimensions must be checked against the current issuing authority. The preset 35 × 45 mm is not universally valid.
- Print sheet generation never scales a requested photo dimension down to force a copy count. The browser print dialog must use actual size / 100% and printer scaling must be checked.
- Do not apply beauty filters, face retouching, or edits to official document photos where the authority prohibits alterations.
- Google Fonts are loaded from Google's public font service; no paid font API or paid editor SDK is used.
- This MVP does not yet include full in-app layer management, undo/redo, background removal, detailed retouching, multi-page album export, or editable vector project files. PSD typography is rasterized, not live editable Photoshop text; Photoshop compatibility must be visually checked with real exported files.

## Trend research references
- Adobe Express, 2026 design trends: https://www.adobe.com/in/express/learn/blog/design-trends-2026
- Canva, 2026 design trends: https://www.canva.com/newsroom/news/design-trends-2026/

## Integration and release gates
- This first page is isolated and is not yet linked from the static Editor Workspace navigation.
- Next step: integrate a discreet Photo & Poster Studio entry in both workspace mirror files after the active workspace PR is resolved.
- Add browser-based Playwright coverage for category switching, photo upload, canvas export and passport sheet calculations before merge.
- Run the complete existing unit, Playwright, build and Worker dry-run checks.
- Keep production untouched until all checks pass and the isolated preview is reviewed.
