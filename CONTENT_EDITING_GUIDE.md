# Content Editing Guide — Six Months, Kylah

Everything personal in **The Enchanted Winter Garden** is stored in one file so you can update messages, photographs, 3D models, audio, and the anniversary letter without touching any component code:

**File:** `src/config.ts`

---

## 1. Editing the Six Monthly Memories & Dates
Open `src/config.ts` and locate the `chapters` array (`july`, `august`, `september`, `october`, `november`, `december`).
For each chapter you can edit:
- `date`: Display date (e.g. `'17 JULY'`)
- `month`: Month name (e.g. `'JULY'`)
- `title`: Chapter heading
- `flowerName`: Display flower name (`Rose`, `Peony`, `Tulip`, `Lily`, `Ranunculus`, `Dahlia`)
- `petalColor` / `petalHighlight` / `centerColor`: Hex colors for the 3D flower petals
- `message`: Array of paragraphs shown in Kylah's handwritten memory card

## 2. Adding the Six Personal Photographs
You have two options:

### Option A — Permanent Photos for Deployment (Recommended)
1. Place your six photos inside `public/photos/` (for example: `public/photos/july.jpg`, `public/photos/august.jpg`, etc.). These files must be committed and deployed with the site so every device can load them.
2. In `src/config.ts`, set each chapter's `photoUrl` to a site URL (omit the `public` folder):
   ```ts
   photoUrl: `${import.meta.env.BASE_URL}photos/july.jpg`,
   photoCaption: '17 July · Our first photo',
   ```

### Option B — Instant In-Browser Upload
On any chapter's keepsake frame, click **Add photo** to select an image directly from your device. These uploads are stored only in that browser's `localStorage`; they do not sync to another phone or become part of the deployed site. To show a photo to everyone, put it in `public/photos/`, set its `photoUrl` as in Option A, and deploy the project.

## 3. Customizing the Six 3D Flower Models & Textures (Optional)
All six flowers (Rose, Peony, Tulip, Lily, Ranunculus, Dahlia) are built as full multi-layered 3D botanical models in Three.js out of the box.
If you later export custom `.glb` / `.gltf` models or textures:
1. Place them under `public/models/` or `public/textures/`.
2. Set `flowerModelUrl` and `flowerTextureUrl` inside the corresponding chapter in `src/config.ts`.

## 4. Adding the Piano Soundtrack (*Rewrite the Stars: Piano Instrumental*)
The website stays politely in **silent mode** until you add your licensed audio file:
1. Place your authorized MP3 file at:
   `public/audio/rewrite-the-stars-piano.mp3`
2. If you choose a different filename, update `soundtrack.audioUrl` in `src/config.ts`.
3. Adjust `soundtrack.initialVolume` (`0.25` by default), `loop`, or `fadeInDurationMs` (`2000` ms) in `src/config.ts`.

## 5. Editing the Anniversary Letter
In `src/config.ts`, locate `anniversaryLetter`:
- `salutation`: Opening line (`'My love,'`)
- `paragraphs`: Array of paragraphs revealed line-by-line when the chest opens
- `closing` & `signature`: Closing sentiment (`'I love you. ❤️'`, `'— Nick'`)

## 6. Editing the Opening, Chest Prompts & Christmas Finale
- Opening titles, subtitle, and button copy live under `general` in `src/config.ts`.
- Snow-clearing microphone/swipe prompts live under `interactions.snowClearing` in `src/config.ts`.
- Finale copy lives under `finale` in `src/config.ts`.

## 7. Building & Deploying
- Run `npm install` then `npm run build` to produce the static production bundle in `dist/`.
- Deploy the `dist/` directory (together with everything in `public/`) to any static host such as Vercel, Netlify, Cloudflare Pages, or Firebase Hosting.
