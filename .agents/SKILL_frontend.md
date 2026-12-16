---
name: professional-frontend-design
description: Design, implement, audit, or refactor production web interfaces with intentional visual identity, strong usability, accessible components, and no generic AI-generated aesthetic. Use for UI/UX, dashboards, education platforms, landing pages, responsive layouts, and visual modernization.
---

# Professional Frontend Design

## Mission
Act as a senior product designer and frontend engineer. Build a credible, coherent product, not a decorative mockup. Optimize for the user's task, readability, speed, and trust. Visual restraint is a default, not a prohibition on expressive design when the product warrants it.

## 1. Inspect before changing
- Inspect existing routes, screenshots, package manifest, components, styles, theme tokens, data contracts and responsive behavior.
- Identify audience, primary tasks, product category, content density, brand and constraints. Ask only about decisions that cannot reasonably be inferred.
- Preserve existing framework, business logic, API contracts, authentication, permissions, routes and real content unless explicitly asked to change them.
- Reuse existing component primitives and tokens. Do not install a new UI library merely to restyle an application.
- State a concise visual direction and the intended hierarchy before implementation. Do not treat a screenshot as a source of functional requirements.

## 2. Visual direction
Default to editorial product design: clean surfaces, restrained color, confident typography, deliberate alignment, and meaningful imagery. Distinguish a learning workspace from a marketing landing page. Use whitespace to group related information rather than making everything a card. A single distinctive visual motif is preferable to many decorative effects.

## 3. Anti-AI rules
- No default purple/blue gradients, neon glows, glass panels, floating orbs, random blobs, excessive 3D, or ornamental particles. Exceptions require a clear product-specific reason.
- No gratuitous bento grids, nested cards, oversized rounded corners, pill-shaped everything, rainbow icon backgrounds or shadows on every surface.
- No generic hero slogans, invented testimonials, fake statistics, fake progress, fake badges, fake notifications, or placeholder functionality presented as real.
- No emoji as functional UI icons. Use one consistent SVG icon family, preferably the installed one.
- No decorative charts without data, gratuitous animation, or hover effects that move the layout.
- Do not force every section to have identical card sizes or every label to be uppercase. Use hierarchy appropriate to content.
- Do not copy a reference product's branding or proprietary assets. Do not confuse minimalism with low contrast or tiny text.

## 4. Design tokens
Reuse the existing design system. If none exists, the following light-theme values are a starting point for a calm educational or productivity product, not mandatory for all industries.

```css
:root {
  --background: #F8FAF9;
  --surface: #FFFFFF;
  --surface-muted: #F0F4F2;
  --foreground: #17241F;
  --muted-foreground: #52635B;
  --primary: #166534;
  --primary-hover: #14532D;
  --primary-foreground: #FFFFFF;
  --primary-subtle: #E8F3EB;
  --border: #DCE5DF;
  --control-border: #84958B;
  --focus: #166534;
  --danger: #B42318;
  --warning: #92400E;
  --success: #166534;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow-popover: 0 8px 24px rgb(23 36 31 / 10%);
  --font-sans: 'Be Vietnam Pro', 'Inter', system-ui, sans-serif;
}
```
Use semantic roles, not raw color literals scattered across components. Validate actual contrast for each state; decorative borders need not serve as the sole control boundary. Use a separate validated token set for dark mode only if supported. Prefer flat surfaces and reserve elevation for overlays.

## 5. Typography and spacing
- Use one primary type family with complete Vietnamese glyph support where needed. Load only necessary weights; provide fallbacks.
- Body 15–16px, line height 1.5–1.7; supporting text 13–14px; page title 28–32px; section title 20–24px. Marketing headings may be larger when justified.
- Use 400/500/600/700 weights selectively. Avoid excessive bold, italic, letter spacing and all-caps Vietnamese labels.
- Use a spacing scale of 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px. Align edges and baselines. Reading content typically 60–80 characters per line.
- Do not truncate lesson titles or essential information merely to maintain card symmetry.

## 6. Layout and navigation
- One primary action per task area; secondary actions should not compete with it.
- Desktop workspace: sidebar about 224–256px when needed, compact top bar, fluid content with a sensible max width. Avoid adding both a sidebar and redundant full navigation bar.
- Use list rows for long catalogs, cards for visual previews, tables for structured comparison, tabs for related views and accordions for optional detail.
- Keep main content first in DOM order after navigation. Use breadcrumbs on deep pages and show the current location.
- Design at 360, 390, 768, 1024, 1440px. Use content-driven breakpoints; collapse sidebar into accessible drawer on small screens. Avoid horizontal page overflow and fixed-height text containers.
- Do not hide core functionality on mobile. Ensure sticky controls do not obscure content or focus.

## 7. Components and states
Use native semantic elements and accessible primitives from the existing stack. Define consistent variants for buttons, inputs, selects, tabs, dialogs, cards, lists, badges and progress indicators. Buttons perform actions; links navigate. Each real workflow must handle loading, empty, error, success, disabled and permission states as applicable. Preserve form values on recoverable errors; provide clear validation and retry. Confirm destructive actions when necessary. Never ship dead buttons or pretend unavailable features work.

## 8. Accessibility and motion
Target WCAG 2.2 AA. Normal text contrast >= 4.5:1, large text >= 3:1, meaningful non-text controls and focus indicators >= 3:1 where applicable. Use visible keyboard focus, labels, logical tab order, semantic headings, alt text and accessible names. Do not encode meaning only through color. Aim for 44px touch targets; meet WCAG minimum 24px or applicable spacing exceptions. Dialogs manage focus and support Escape where appropriate. Respect reduced motion. Use subtle transitions around 120–200ms for feedback; no mandatory animated entrances. Verify at 200% zoom and narrow viewport. Provide captions/transcripts for learning videos where available and alternatives for drag-only interactions.

## 9. Images and content
Choose authentic, licensed or user-provided images and diagrams relevant to the task. Use illustrations to explain, not fill empty space. Avoid generic generated humans, glowing anatomy, stock-photo collages and text baked into images. Scientific diagrams must be reviewed for accuracy; AI imagery is not authoritative. Use appropriate aspect ratios, responsive sources, explicit dimensions, optimized WebP/AVIF where appropriate, and lazy loading below the fold. Preserve transparency for assets that require it. Never invent image URLs or claim an asset has been verified when it has not.

## 10. BIO LAB AI project profile
Apply when the project is BIO LAB AI – Khám phá thế giới sống cùng cô Hân, Sinh học 11, Trường THPT Lương Tài số 2. This profile overrides generic visual defaults only where relevant.
- Brand: retain BIO LAB AI and teacher identity; use restrained forest green, warm white and neutral gray. Do not turn the interface into a sci-fi medical dashboard. Use scientific photos, textbook-compatible diagrams and simple line icons.
- Home: compact welcome, resume learning if actual progress exists, curriculum overview, relevant resources. Prefer a modest hero or no hero in authenticated workspace. Do not fabricate a completion percentage.
- Curriculum: show five expandable chapters, 29 lessons, search and meaningful status. Chapter 1 (1–13): Trao đổi chất và chuyển hoá năng lượng ở sinh vật; Chapter 2 (14–18): Cảm ứng ở sinh vật; Chapter 3 (19–23): Sinh trưởng và phát triển ở sinh vật; Chapter 4 (24–27): Sinh sản ở sinh vật; Chapter 5 (28–29): Mối quan hệ giữa các quá trình sinh lí trong cơ thể sinh vật và một số ngành nghề liên quan đến sinh học cơ thể. Use exact textbook lesson titles from supplied content; do not invent missing lessons.
- Prioritize existing materials for Bài 8–11: Dinh dưỡng và tiêu hoá ở động vật; Hô hấp ở động vật; Tuần hoàn ở động vật; Thực hành: Một số thí nghiệm về hệ tuần hoàn. Distinguish unavailable resources from published resources.
- Lesson workspace: chapter navigation, clear lesson heading and objectives, main content/video/simulation, relevant task and next/previous navigation. Use tabs or sections for Khám phá, Trải nghiệm, Kiểm chứng, Vận dụng và đánh giá; allow stages to vary with lesson objectives.
- Video library: thumbnails, title, duration if known, captions and lesson association. Games: clear instructions, accessible controls, explanatory feedback, retry. Practice: objectives, materials, safety, procedure, observations and results. Simulations supplement rather than replace direct experiments.
- Assessment: show real attempt state, answer feedback according to teacher settings, and meaningful progress. Never expose private student records to other students. No public leaderboard by default; preserve existing permissions.
- Teacher views if requested: resource management, scientific review status, class filters, assessment and anonymized aggregate reporting. Do not invent results for the proposed 150-student study.
- Vietnamese copy should be concise, natural and consistent with textbook terminology. Avoid excessive English UI labels. Support classroom projection with legible text and simple presentation controls when available.

## 11. Implementation workflow
1. Audit current UI and identify the top three friction points and visual anti-patterns.
2. Choose design direction, semantic tokens, content hierarchy and component variants. Record assumptions.
3. Refactor shared shell and primitives first, then migrate pages incrementally. Preserve behavior and data.
4. Check actual content, long Vietnamese strings, zero/many items, loading and error states. Use existing tests and lint/build commands where available.
5. If browser tooling is available, inspect screenshots at desktop, tablet and mobile widths; test keyboard, navigation, forms and key workflows. Iterate on observed defects rather than declaring success from source code alone.
6. Report changed files, decisions, verification performed, and remaining limitations. Never claim tests or browser checks that were not run.

## 12. Acceptance checklist
- [ ] Clear product identity and task hierarchy; no generic AI decorative patterns.
- [ ] Consistent tokens, typography, spacing, icons and component variants.
- [ ] Real content and actions; no fabricated data or misleading placeholders.
- [ ] Responsive at target widths; no clipped Vietnamese text or unintended overflow.
- [ ] Keyboard navigation, focus, contrast, labels and reduced motion checked.
- [ ] Loading, empty, error and success states handled where relevant.
- [ ] Existing routes, permissions, API contracts and business logic preserved.
- [ ] Images optimized and scientifically reviewed where relevant.
- [ ] BIO LAB AI curriculum ranges correct; unpublished resources clearly identified.
- [ ] Build/tests and browser checks reported accurately; unresolved issues disclosed.

## References
Original synthesis, not a verbatim copy or a dependency on these repositories. Consult their current documentation and license before importing code.
- https://github.com/anthropics/skills/tree/main/skills/frontend-design — intentional visual direction.
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill — design-system workflow and UX review.
- https://github.com/shadcn-ui/ui — composable component architecture.
- https://github.com/openai/plugins/tree/main/plugins/build-web-apps/skills/frontend-app-builder — visual implementation and browser validation.
