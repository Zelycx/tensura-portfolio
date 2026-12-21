# Portfolio Code Guide

This guide follows the code that is in the project now. The site uses plain HTML, CSS, and JavaScript; it has no build step or framework.

## Project files

| File | What it does |
| --- | --- |
| `index.html` | Holds the page content, navigation, project and achievement entries, dialogs, and CV links. The About brand introduction is inside the About main section. |
| `styles.css` | Holds theme colors, layout, section styles, responsive rules, backgrounds, and animation styles, including the first-visit logo portal and brand composition. |
| `script.js` | Toggles the Hero profile image and controls its pointer reveal. |
| `loading.js` | Runs the first-visit logo portal and briefly waits for the logo, Hero portraits, and document structure. Returning visits skip it. |
| `sections.js` | Builds the About timeline and shared CIEL evidence gallery, builds achievement chapters, adds skills and icons, selects skill tabs, filters projects, shows project details, rotates Contact backgrounds, opens evidence images and the CV preview, and copies the phone number. |
| `navigation.js` | Shows one main section at a time and keeps the URL and navigation links in sync. Home uses `#hero` in the HTML and `#home` in the URL. |
| `motion.js` | Adds section and Hero entrances, rotates the professional title while Home is active, and starts the About brand reveal once. It respects the reduced-motion setting. |
| `package.json` | Project metadata. It has no build command, and its test command is only a placeholder. |
| `Assets/` | Images, icons, section backgrounds, and the CV PDF used by the page. Keep the existing folder names and file paths. |

## Find a website section

The main sections are in `index.html`, in page order. Each uses the `main-section` class so `navigation.js` can switch between them.

| Section | HTML ID | Where its styles are grouped |
| --- | --- | --- |
| Home / Hero | `hero` | Search `HOME / Hero` and `.hero` in `styles.css`. |
| About | `about` | Search `5. About` and `.about` in `styles.css`. |
| Projects | `projects` | Search `6. Projects`, `Other Projects`, and `#projects` in `styles.css`. Featured and Other Projects share this one main section. |
| Skills | `skills` | Search `7. Skills` and `.skills` in `styles.css`. |
| Achievements | `achievements` | Search `8. Achievements` and `.achievement` in `styles.css`. |
| Contact | `contact` | Search `9. Contact`, `#contact`, and `.contact` in `styles.css`. |

The footer is after `</main>` in `index.html`. Reusable project-detail and image-viewer markup follows the main sections; the footer comes after those dialogs.

To add a main section, add a section with a unique ID and the `main-section` class in `index.html`, add a navigation link whose `href` uses that ID, and add its styles in the matching part of `styles.css`. `navigation.js` discovers main sections automatically. Add JavaScript only if the new section needs an interaction.

## Add a project

Project cards are HTML entries in `index.html`, not objects in a separate data file. Copy a complete `<article class="project-card">` from the matching group in Other Projects, then edit its unique `id`, title, description, status, features, technologies, links, and any evidence image. The in-file examples and existing cards show the full structure.

Projects use two JavaScript maps in `sections.js`:

```js
"project-queenbee": "Assets/Project%20Images/Project%20Logos/queenbee%20logo.png"
```

Add a logo path to `PROJECT_LOGO_SOURCES` using the same project ID. The ID must match the card. The featured list is `FEATURED_PROJECT_IDS`; projects not in that list stay in Other Projects.

Project categories are assigned in `OTHER_PROJECT_CATEGORIES`, for example:

```js
"project-queenbee": ["web-development"]
```

To add a filter category, add a button in the Projects filter group in `index.html` with the same key in `data-filter` and `data-category`, then use that key in the category map for each matching project. The current filters are `agentic-ai`, `ai-applications`, `web-development`, and `mobile-development`. The JavaScript moves this filter group into the expanded Other Projects area when the page starts.

The Hero's Check CV and Download CV controls are in `index.html`. Check CV opens the local PDF in the `#cv-preview` dialog; `sections.js` loads the PDF on first open. Download CV saves the same file. Keep `Assets/CV/John_Ezekiel_M_Yorong_CV.pdf` at that path or update both references together.

## Add a skill or technology

The seven skill tabs and their lists are in the Skills section of `index.html`. Each tab matches a panel by order or `aria-controls`; each panel has a `.skills-list`.

The current JavaScript also adds a few entries during startup in the bottom `ready(...)` block of `sections.js`. Follow the same pattern there when adding a runtime entry:

```js
addSkill(panelBackend, "Requests"); // no icon: shown as text
addSkill(panelAI, "NumPy", "numpy.jpg"); // icon in Assets/Skills Icon
```

The first argument is the existing panel variable, such as `panelAI`, `panelBackend`, `panelTools`, or `panelGame`. With an icon, put the image in `Assets/Skills Icon` and pass its filename. Without an icon, leave off the third argument. Do not add the same skill both in the HTML and in this startup list. The technology conveyor reads icon images from the skill cards, so a new local icon is picked up there automatically.

## Add an achievement and its images

Achievement entries are in `#achievements-timeline` in `index.html`. Copy one complete `<li class="achievements-timeline__item">` and its `<article class="achievement-card">` into the matching group list. The groups are Competition Placements, Hackathon and Game Jam Participation, and Academic Recognition. Keep the existing classes and edit only the facts that apply.

Put image files in `Assets/Project Images`, then update the image `src` and descriptive `alt` text. A normal evidence image goes inside `<figure class="achievement-card__media">`. Multiple images in that figure form a horizontal gallery. To make images open in the shared lightbox, use the button pattern with `data-lightbox-trigger`, `data-lightbox-src`, `data-lightbox-alt`, and `data-lightbox-caption`. For a set of images, give the parent `data-lightbox-gallery` and put the buttons inside it. CIEL's five `#HACKLaguna` images are listed once in `CIEL_HACKLAGUNA_EVIDENCE` in `sections.js`; that same collection fills the achievement and CIEL project detail galleries.

## Change a background image

Background image paths are in `styles.css`, near the `SECTION BACKGROUNDS` comment. The current files are:

- Home: `Assets/Backgrounds/Background-Hero.jpeg`
- About: `Assets/Backgrounds/aboutbackground.png`
- Projects: `Assets/Backgrounds/projectsbackground.png`
- Skills: `Assets/Backgrounds/skillsbackground.png`
- Achievements: `Assets/Backgrounds/achievementbackground.png`
- Contact fallback: `Assets/Backgrounds/ContactBacgrounds/Github.jpg`

Contact also rotates through GitHub, Google, and LinkedIn images. To change that rotation, update the `themes` list in `initContactBackgrounds()` in `sections.js` and keep the CSS fallback in sync. The folder name `ContactBacgrounds` is spelled that way on disk; keep it exact.

## Edit an animation or interaction

- Profile image toggle and pointer reveal: `script.js`; matching reveal styles are near the Hero profile rules in `styles.css`.
- Main section switching, URL hashes, and Back/Forward: `navigation.js`.
- First-visit loading portal: `loading.js` plus `.site-loader` rules in `styles.css`.
- Hero title rotation, brand introduction entrance, and section reveals: `motion.js` plus the matching rules in `styles.css`.
- About biography route and its first-entry build animation: `initAboutBiography()` in `sections.js` and the `.timeline` rules in `styles.css`.
- Skills tabs, achievement chapters, projects, evidence galleries, lightbox, phone copy, and Contact background rotation: `sections.js`.
- Visual appearance, responsive behavior, and CSS transitions: `styles.css`.

## How the files work together

HTML provides the content and stable IDs, classes, and `data-*` hooks. CSS uses those hooks to style the page. JavaScript finds the same hooks to add interactions or build a view from existing content. For example, each project starts as an article in `index.html`; `sections.js` uses its ID and content to choose its thumbnail, category, featured placement, and detail view. When adding markup, preserve the existing IDs, classes, and data attributes that those files share.

The CSS keeps later section-specific overrides after the base section styles. Their position is part of how the current design works. Add new rules beside the matching section group when possible; if a rule must override a later refinement, add it to the matching refinement group near the bottom. Keep responsive changes inside the relevant `@media` blocks instead of moving existing rules, which could change the cascade.
