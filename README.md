# art-gallery

art-gallery is a free, open-source virtual art museum that runs in the web browser. Visitors walk through classical museum rooms in 3D and look at artworks up close. Whoever runs the museum arranges rooms and hangs works in a simple top-down editor.

It is made for artists, art teachers and schools that want their own online museum. Most tools for presenting art online are paid subscriptions, which shuts out student artists and small schools. art-gallery aims to be a free alternative you can host yourself.

> **Note:** The user interface is currently in German only, because the first museum built with it is for a school in Austria.

## Status: early development

art-gallery is a work in progress and not ready for production yet. Things will change, and some features are still missing.

### What works now

**For visitors**
- A start screen with a slow, blurred flight through the museum in the background, an "about" panel and visitor settings (image quality, look sensitivity, smooth camera, control hints). Settings are saved in the browser.
- Walking through the museum with the keyboard (W A S D or arrow keys, Shift to walk faster) and looking around with the mouse. There is no jumping. Clicking the floor walks you there and steers around benches and pedestals.
- Clicking a painting shows it large. Clicking the plaque next to it shows the title, the artist's initials, the year and further details.
- Eight room presets in a classical museum style (entrance hall, domed hall, grand hall, gallery, cabinets, passage and more), with framed pictures, spotlights and long benches. Doors are created automatically wherever two rooms share a wall.

**For the museum admin (editor)**
- A password-protected admin area at `/admin/` (one admin password, 12-hour session). The password is never stored in the code, only a salted hash kept as a Cloudflare secret.
- A top-down floor plan without a ceiling: add rooms from the presets, move them on a grid, rename, rotate and remove them.
- An artwork collection: upload images (several at once or by drag and drop; iPhone HEIC photos are converted to JPG in the browser) or add YouTube videos by link. Each work has a title, initials, year and free categories such as class.
- Hanging works by clicking a free spot on a wall or dragging a work onto it, plus undo and a 3D preview of the tour right inside the editor.

### Known limitations

- **Saving is browser-only for now.** The editor stores the museum in the admin's own browser (localStorage for data, IndexedDB for images). Other visitors do not see those changes yet. Server storage (Cloudflare R2) is planned but not built.
- The artworks shown by default are generated placeholder images, not real works.
- Room geometry is built in code and is a placeholder for proper 3D models.
- Phones and tablets work in a basic way (tap to walk, swipe to look), but are not polished yet.
- No imprint or privacy pages yet.

### Planned

- Saving the museum on the server (Cloudflare Pages Functions and R2), so everyone sees what the admin built
- Legal pages (imprint, privacy policy) and a way to request removal of a work
- Optional calm background music and slow visitor figures, both switchable
- 3D sculptures (`.glb` files, for example scanned with a phone)
- Better phone and tablet support

## Tech stack

- [Three.js](https://threejs.org/) for the 3D museum
- Plain JavaScript (ES modules), HTML and CSS, no UI framework
- [Vite](https://vitejs.dev/) for development and builds
- [Cloudflare Pages](https://pages.cloudflare.com/) for hosting, with [Pages Functions](https://developers.cloudflare.com/pages/functions/) for the admin login (`functions/`)
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/) to run the login locally
- [libheif-js](https://github.com/catdad-experiments/libheif-js) to convert HEIC photos in the browser
- Cormorant Garamond font via [Fontsource](https://fontsource.org/)

## Running it locally

You need [Node.js](https://nodejs.org/) 18 or newer (20 or newer recommended) and Git.

1. Clone the repository and install the dependencies:

   ```bash
   git clone https://github.com/turbokarlis/art-gallery.git
   cd art-gallery
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Open the museum at http://localhost:5173/.

4. Open the editor at http://localhost:5173/admin/. On `localhost` it starts in a **test mode** without a password, so you can try everything. Your changes are saved in your browser.

### Testing the login locally

The real login runs as a Cloudflare Pages Function, so it needs Wrangler (installed with the other dependencies):

1. Run `npm run passwort` and choose a password. It prints two lines, `ADMIN_PASSWORD_HASH=...` and `SESSION_SECRET=...`.
2. Create a file named `.dev.vars` in the project folder and paste both lines into it (no spaces around `=`). This file is ignored by Git.
3. Run `npm run dev:server` and open http://localhost:8788/admin/.

### All scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload (museum and editor in test mode) |
| `npm run build` | Builds the website into `dist/` for hosting |
| `npm run preview` | Serves the built `dist/` folder locally |
| `npm run dev:server` | Builds and runs the site with the login via Wrangler on port 8788 |
| `npm run passwort` | Creates the password hash and session secret for the admin login |
| `npm run build:single` | Builds the museum as one single HTML file into `dist-single/` |
| `npm run build:preview` | Builds the editor in test mode as one single HTML file into `dist-preview/` |

The placeholder images in `src/samples/` are generated with `python3 scripts/make_samples.py` (needs Pillow). You only need this if you want to change them.

## Self-hosting on Cloudflare Pages

art-gallery is built to run on the free tier of Cloudflare Pages.

1. Fork this repository on GitHub.
2. In the Cloudflare dashboard, go to **Workers & Pages**, create a **Pages** project and connect it to your fork.
3. Set the build command to `npm run build` and the output folder to `dist`. Cloudflare finds the `functions/` folder on its own.
4. On your computer, run `npm install` and then `npm run passwort` to create the two secrets.
5. In the Pages project, open **Settings > Variables and Secrets** and add `ADMIN_PASSWORD_HASH` and `SESSION_SECRET` as secrets for production.
6. Redeploy. Your museum is now at `https://<your-project>.pages.dev/` and the editor at `/admin/`.

To change the password, repeat steps 4 to 6. All existing sessions end.

Remember that the editor still saves only in your own browser (see Known limitations), so visitors will see the default museum until server storage is built.

## Project structure

```
index.html          public museum page
admin/index.html    admin area (login and editor)
src/main.js         public site: start screen and museum
src/viewer.js       the 3D tour (controls, close-up view), also used as preview in the editor
src/rooms.js        room presets, automatic doors, hanging spots (no 3D code)
src/room.js         builds a room in 3D (walls, ceiling, benches, ...)
src/museum.js       puts all rooms together
src/artworks.js     frames, plaques and spotlights
src/player.js       walking, collisions, click-to-walk
src/store.js        loading and saving (browser storage for now)
src/editor/         the editor
src/start.js        start screen, about panel and settings
functions/          Cloudflare Pages Functions for the admin login
scripts/            password tool and placeholder image generator
docs/               German guide and the development history with old room versions
```

More documentation (in German): [docs/anleitung.md](docs/anleitung.md) is a guide for the museum admin and setup, and [docs/Entwicklung.md](docs/Entwicklung.md) shows how the rooms evolved, with screenshots of every earlier version.

## Contributing

Contributions are welcome, whether you are an experienced developer, a student, or an art teacher with ideas.

- **Found a bug or have an idea?** [Open an issue](https://github.com/turbokarlis/art-gallery/issues) and describe what you expected and what happened. Screenshots help a lot.
- **Want to change code?** Fork the repository, create a branch, make your change and open a pull request. Please keep pull requests small and focused, and describe what you changed and how you tested it.
- For larger changes, please open an issue first so we can talk about the idea before you spend time on it.

Code comments and the user interface are currently in German. Issues and pull requests in English or German are both fine.

## License

art-gallery is released under the [MIT License](LICENSE). You can use, change and share it freely, including for your own school or gallery.

Artworks that people upload to their own museum belong to their creators and are not covered by this license.
