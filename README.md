# Quran Studio

Create Quran lesson videos, complete Surahs, reflection shorts and nature videos. The responsive editor includes Arabic, the English meaning, reciter selection, scenery uploads, typography, logos, captions, full downloads and social publishing.

## Direct social posting is paused

Posting to YouTube, Facebook, Instagram and TikTok from inside the app is switched off for now. Video creation, export, download and "Share video file" are unchanged. All the posting code is still here. To bring it back, build with `VITE_DIRECT_POSTING=true` (on GitHub Pages: set the repository variable `VITE_DIRECT_POSTING` to `true`; on Render: add the environment variable of the same name and redeploy).

## GitHub Pages: create and download

GitHub Pages cannot run Express, FFmpeg or social OAuth endpoints. Sending a video-processing POST to Pages caused the original `405` failure. The default export now records the entire selection in the browser instead.

1. In the repository's **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source.
2. Merge the source changes into `main`. **Build and deploy Quran Studio** installs dependencies, bundles the Quran dataset and deploys `dist/` with the correct repository path.
3. Open <https://arvin8786.github.io/Quran-Video-Studio/>. Choose a lesson or Surah, preview it, then choose **Export video**. The complete file downloads automatically; **Download full video** downloads it again.

In Chrome and Edge, export renders faster than real time with WebCodecs and [Mediabunny](https://mediabunny.dev/): each verse's audio is decoded once, its frames are drawn at full size and encoded straight into an MP4, so the preview and the source video never stall and the tab can be in the background. Choose **Video size** 1080p, 1440p or 4K; sizes the browser cannot encode are disabled, and 4K takes about four times as long as 1080p. Long videos are written to browser storage instead of memory. Browsers without WebCodecs (and the fallback if the fast export fails) record the live preview at playback speed at 1080p; keep that tab open. Cancelling or losing recitation audio never produces a partial download.

All 114 Surahs / 6,236 verses are bundled at build time from pinned `quran-json@3.1.2`, so Quran text does not depend on a live API. Recitation audio still needs access to EveryAyah; a connected service supplies a proxy fallback. **Studio gradient** needs no background download; uploaded videos also work when external scenery is unavailable. The build preserves the dataset's upstream license and attribution in `quran/LICENSE.txt` and `quran/ATTRIBUTION.md`. The Arabic text comes from [The Noble Quran Encyclopedia](https://quranenc.com/), distributed by [Quran JSON](https://github.com/risan/quran-json) (CC BY 4.0). The English meaning is Saheeh International from [QuranEnc.com](https://quranenc.com/), saved in `data/translations/en.json` with its version; QuranEnc allows republishing with credit and the version number. Its footnote numbers are hidden on screen because a video cannot show the footnotes; the words are unchanged. Nothing from Tanzil is used, because Tanzil's texts are for non-commercial use only.

## Post to YouTube from GitHub Pages (no server)

YouTube uploads run straight from the browser with Google sign-in, so the Pages site can publish without any server. Facebook, Instagram and TikTok need a server to post; on a phone, **Share video file** sends the finished video straight to their apps.

One-time setup in [Google Cloud Console](https://console.cloud.google.com/):

1. Create a project and enable **YouTube Data API v3** (APIs & Services → Library).
2. **OAuth consent screen**: choose External and add your own Google account as a test user.
3. **Credentials → Create credentials → OAuth client ID → Web application.** Under *Authorized JavaScript origins* add `https://arvin8786.github.io`. No redirect URL or client secret is needed.
4. In the app, open **Connected channels → YouTube → Connect**, paste the client ID and choose **Sign in with Google**. Optionally save it as the public repository variable `VITE_GOOGLE_CLIENT_ID` so every build has it.

Google sign-ins from the browser last about an hour; when you publish after that, Google shows a quick sign-in popup. There is no 70 MB limit for these uploads. Until your Google project passes YouTube's API audit, YouTube keeps videos uploaded through the API **private**; switch them to public in YouTube Studio, or apply for the audit.

## Connect a publishing service

Direct publishing from the Pages interface needs a separate private Node service. Credentials must never be placed in frontend code, GitHub Pages files or `VITE_*` variables.

The included `Dockerfile` installs FFmpeg and runs the Express app. `render.yaml` is a Render blueprint on the **free plan**:

- It costs nothing, but sleeps after about 15 idle minutes and takes up to a minute to wake. The Studio shows "Waking up your free publishing server" meanwhile; posts simply take longer to start.
- It has no permanent disk, so connections would vanish on each restart. The service gives the signed-in Studio an encrypted copy of its connections (AES-256-GCM with the generated `STUDIO_SESSION_KEY`); the browser hands it back after a restart and the accounts reconnect automatically. Only this service can open the copy. Disconnecting an account deletes it.
- Exporting stays in the browser. The free server's CPU is too small for server-side rendering, so keep **Create video with: This browser**.
- For an always-on server, change `plan: free` to `starter` and add a disk mounted at `/data` (paid).

1. [Deploy the prepared service on Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2FArvin8786%2FQuran-Video-Studio), or deploy the Docker image on your own host. Set a strong `STUDIO_ACCESS_KEY`, `STUDIO_ALLOWED_ORIGINS=https://arvin8786.github.io`, and `STUDIO_SESSION_KEY`. The Render blueprint generates both keys. `APP_URL` must be the public HTTPS service origin; on Render it is detected automatically.
   The service URL is its server origin, such as `https://your-studio.onrender.com`. A GitHub Pages URL or `/auth/callback` URL is not a service origin. Do not register the GitHub Pages address as this app’s OAuth callback.

2. Add credentials only for platforms you want to use (see `.env.example`). In each provider's developer console, register `https://YOUR-SERVICE/auth/callback` as the exact OAuth redirect URL.
3. In the GitHub Pages app, open **Publishing service settings**. Enter the service's HTTPS origin and Studio access key, then **Save connection**. The URL persists on the device; tick **Remember on this device** to keep the key too. An optional public GitHub repository variable `VITE_API_BASE_URL` can prefill the origin for future builds.
4. Open **Social Accounts → Connect account**. Use **OAuth sign-in**, or verify a suitable OAuth access token. API keys cannot authorize uploads.
5. Select the connected destinations, export a video, review its captions and choose **Publish video**. **Publish after export** is optional and off by default. TikTok requires an explicit visibility choice.

| Platform | Required account / permissions | Behavior |
| --- | --- | --- |
| YouTube | Google OAuth client, YouTube Data API enabled, channel, `youtube.upload` and `youtube.readonly` | Authenticated resumable upload, refresh tokens, public/private/unlisted visibility. |
| Facebook | Meta app, Facebook Page, Page token, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` | Posts the complete video to the Page, or saves a draft. Personal profile publishing is not supported by this API. |
| Instagram | Meta app, Instagram professional account linked to a Page, `instagram_basic`, `instagram_content_publish`, Page discovery permissions | Resumable Reel upload, processing-status checks, then publication. Browser WebM is converted to MP4 by the service. |
| TikTok | TikTok developer app, Login Kit / Content Posting API, `user.info.basic`, `video.publish` | Loads creator permissions, requires visibility choice, checks duration, uploads bytes and tracks publication. |

Provider app review/audit, account eligibility and quotas apply. An unaudited TikTok client is restricted to private visibility. Google/Meta development-mode accounts must be permitted testers, and public app access may require review. Code changes cannot grant those approvals. No platform is shown as connected until its token and account identity are verified.

For Meta OAuth, a single available Page can be connected automatically. With multiple Pages, use Direct Token with the intended Page token and Page ID (or Instagram professional account ID). This avoids publishing to an arbitrary Page.

Completed videos retain their own captions when you change the editor. Retries skip confirmed destinations. Instagram/TikTok uploads remain **processing** until the platform confirms publication; **Refresh post status** checks the existing upload without uploading it again. Lost final publication responses require review of the platform before another upload. Only confirmed posts increase statistics or appear in history.

Social uploads support files up to **70 MB**. Larger completed videos can still be downloaded in full and uploaded through the platform's own interface. Publication operation IDs and duplicate-request protection last 24 hours in the running process; this is not a durable queue. After a service restart or an expired operation, check your account before repeating a post.

This is a single-owner studio. All service account APIs and publishing operations require the private Studio key in production. CORS permits only the configured origins. Sessions/history use private files in `.data/` or `PROEASE_DATA_DIR`; neither is committed. Keep the service and key private to people allowed to post to your accounts. The service only downloads recitation audio from EveryAyah and scenery from Pexels/Vimeo links; other remote URLs are refused, so it cannot be used as an open proxy.

## Local development and validation

Requires Node.js 22+ and `ffmpeg` / `ffprobe` on `PATH` for service exports and tests.

```sh
npm ci
cp .env.example .env
npm run dev
```

Set `STUDIO_ACCESS_KEY` in `.env`, then enter that same key in the app's publishing service settings for local account/API access. Browser video creation works without a key. For production: `npm run build` then `NODE_ENV=production npm start`. Docker runs this setup automatically.

### Sign in with Google instead of an access key

Set `OWNER_EMAILS` (your Google address; separate several with commas) on the server and make sure `GOOGLE_CLIENT_ID` is a Google OAuth **Web application** client ID. In Google Cloud, add the Studio's address (for example `https://quran-studio-publishing.onrender.com`) under **Authorized JavaScript origins**. The settings dialog then shows a Google button. Signing in keeps you in for 90 days on that device, and only the listed accounts are accepted. The access key still works as a fallback.

```sh
npm run lint          # TypeScript check
npm test              # Dataset, access, OAuth, providers, failures and real FFmpeg exports
npm run test:browser  # Real app/browser workflows, service export and publication fixtures
npm run test:pages    # Static project-path build and real complete browser recording/download
```

Browser checks require Chromium on `PATH` or `CHROME_BIN` pointing to Chrome. They use local media and simulated provider responses; they never log in or publish to real accounts. Live platform publication remains an account-configuration check after deployment.

## Nature scenery videos

Nature Loop makes calm scenery videos from 15 seconds to 1 hour, with ocean, rain, stream, birdsong, wind or a calm tone, and a volume setting.

- **Fast:** the scene is encoded once and repeated, and a 48-second piece of sound is encoded once and repeated, so an hour takes about as long as a minute or two.
- **No jumps:** the scene's last second fades into its first, and the sound's last four seconds into its first four.
- **Size:** about 1.1 GB an hour at 720p and 2 GB at 1080p. The estimate shows before you export. Browsers that can write to their private disk in pieces (Chrome, Edge, recent Safari) keep it on disk; others hold it in memory, so a phone without that can make about 20 minutes at 720p, and the studio says so before you start.
- **Sounds:** all are made by code, with no recordings. See [docs/SOUNDS.md](docs/SOUNDS.md).
- **Recitations** get a nature sound underneath only when you turn on "Nature sound under the recitation".

## Lesson library

**Quran Lessons** has 982 passages (2,711 verses, from all 114 Surahs) in 43 themes. Search by title, Surah, theme, a reference such as `2:255`, or the words of the translation. The library lives in `src/quran-lessons.js` and holds only references, themes and titles; the Arabic and the English meaning always come from the bundled texts, and captions quote the whole passage word for word with the translation's name.

To add a passage, put `[surah, first ayah, last ayah, title]` under its theme and run `npm test`. The tests check that every reference exists, that no verse is used twice, that a passage does not start or stop in the middle of a sentence, and that it fits a short video. They cannot judge meaning: read the passage and the verses around it first.

## Background scenes and search keys

**Scenery → Curated** has 80 free clips from Pexels and Mixkit (sea, forest, river, rain, mountain, meadow, sky, desert and snow). Every curated scene has a backup clip: if a clip does not load within 15 seconds, the next one is used, and if all fail the studio says so and you can pick another scene or **Studio gradient**.

**Scenery → Search** uses free libraries only. Two need no key and are always searched:

| Library | Key | Notes |
| --- | --- | --- |
| NASA Image and Video Library | none | Space and Earth footage; generally not under copyright, and must not suggest NASA endorses the video |
| Wikimedia Commons | none | Only public-domain and CC0 clips (no credit needed). Commons serves WebM, so it is searched only in browsers that play WebM |

Two more give a free key, entered under **Search keys** and kept only in that browser:

| Library | Get a key | Free limit |
| --- | --- | --- |
| Pixabay | <https://pixabay.com/api/docs/> (sign in, the key is shown on that page) | 100 searches a minute |
| Pexels | <https://www.pexels.com/api/new/> | Pexels has paused new keys; an existing key still works |

Keys can also be set at build time as `VITE_PEXELS_API_KEY` and `VITE_PIXABAY_API_KEY`, but anything in a `VITE_*` variable is public in the published site, so only use keys you are happy to share. Videos over 70 MB download in full; upload those through the platform's own site.

Reflection voiceover uses browser speech synthesis for preview only; exported reflections use a 15-second calm tone. It does not silently claim to include synthesized narration.

## Keeping accounts connected

- Use **OAuth sign-in** rather than pasted tokens where you can. Pasted YouTube tokens stop working within about an hour and TikTok tokens within a day, because they cannot renew themselves. OAuth sign-in stores a refresh token and renews automatically.
- Facebook and Instagram tokens are exchanged for long-lived ones when `META_APP_ID` and `META_APP_SECRET` are set, so Page posting keeps working.
- If your Google OAuth app is in **Testing** status, Google expires its refresh tokens after 7 days. Publish the app (OAuth consent screen → Publish app) to keep YouTube connected.
- Tick **Remember on this device** in the publishing service settings, or the access key is forgotten when the tab or app closes.
- Keep `PROEASE_DATA_DIR` on persistent storage (the Render blueprint's `/data` disk). Without it, connected accounts are lost whenever the service restarts or redeploys.
