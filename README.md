# Simpson Singing School website

A simple, responsive one-page website built with plain HTML, CSS and JavaScript. It works well with GitHub, Visual Studio Code and GitHub Pages, with no build tools required.

## Morag's website editor

The editor at `/admin/` lets Morag change the welcome message, the opening About
paragraph, lessons introduction, gallery heading and introduction, and contact
introduction. It adds, changes and removes updates in the existing gallery; the
original gallery is unchanged. Other website wording still needs a code edit.

**The editor will not work until a helper configures Supabase and Vercel.** Until
then the original site remains visible. Do not send passwords, secret keys or
service-role keys in GitHub or commit them to the repository.

### One-time setup

1. In Supabase, create a project in a suitable region. Check the pricing and data
   processing arrangements, and review the privacy/cookie notices before publishing.
2. In Authentication, disable public sign-ups. Create Morag's confirmed user in
   **Authentication → Users** with her email and a strong password. Give it to her
   privately, not in GitHub. Set up email delivery and add
   `https://simpson-singing.school/admin/` to the allowed redirect URLs for
   password recovery. Test the reset email. Supabase's default email delivery has
   restrictions and may require custom SMTP for production.
3. Run `supabase/setup.sql` in the SQL editor **once**. Copy Morag's user UUID
   from Authentication, then run the commented-out `insert` at the bottom of the
   script with her UUID. This grants only that user editor access.
4. In Storage settings, set the global file size limit to **50 MB**. The gallery
   bucket is public: uploaded pictures and videos are visible to anyone with their
   URL. The database and bucket policies only let an authorised editor change them.
5. In Vercel's project environment, set `SUPABASE_URL` to the project's HTTPS API
   URL and `SUPABASE_PUBLISHABLE_KEY` to its **publishable** key (or legacy **anon**
   key). These values are deliberately public. **Never use a secret or service-role
   key.** Redeploy after setting the variables.
6. Confirm the domain is actually served by this Vercel project. The existing
   GitHub Pages workflow does not provide `/api/config` and cannot run the editor;
   if the domain uses GitHub Pages instead, move the domain to Vercel before
   enabling the editor. Do not change DNS without first verifying the live host.
7. Test on the live site: log in, change and restore some wording, add a picture
   and a video, edit and delete them, verify the gallery as a signed-out visitor,
   log out and test password recovery. Check that unauthorised accounts and signed-out
   visitors cannot edit via the Supabase API.

The editor resizes JPEG, PNG and WebP pictures to JPEG and removes photo metadata.
Videos are uploaded unchanged and may contain location or other metadata. Uploads
larger than 6 MB are sent in one request, so poor connections can fail; retry or
use a shorter video. Videos are limited to 50 MB. Check Supabase storage and egress
allowances and costs, and arrange backups. Deleted media may remain in external
caches; in case of deletion failure the editor asks the helper to remove it in
Supabase Storage. Only publish photos or recordings after obtaining permission
from everyone shown, including a parent or guardian for children.

The editor uses necessary browser session storage for login, cleared on logout.
Protect Morag's device, use a unique password, and remove her user from
`site_admins` if access must be revoked. Password reset is by email; it depends on
the configured Supabase mail service. For local checks, run `npm test` and
`npm run build`; real authentication, RLS and uploads need a configured project.

## Open and edit in Visual Studio Code

1. Unzip the package.
2. Open Visual Studio Code.
3. Choose **File → Open Folder** and select `simpson-singing-school`.
4. Open `index.html` and edit the wording.
5. Edit colours and layout in `styles.css`.
6. Replace images in `assets/images` while keeping the same filenames, or update the image paths in `index.html`.

For an easy local preview, install the **Live Server** extension in Visual Studio Code, right-click `index.html`, then choose **Open with Live Server**.

## Main files

- `index.html` — all page wording and sections
- `styles.css` — colours, layout, fonts and mobile design
- `script.js` — mobile menu, current year and subtle reveal effects
- `CNAME` — GitHub Pages custom domain (`simpson-singing.school`)
- `robots.txt` and `sitemap.xml` — search crawler discovery
- `llms.txt` — concise, verified facts for AI systems and other machine readers
- `assets/icons/logo.svg` — editable vector logo
- `assets/icons/favicon.svg` — browser tab icon
- `assets/images/morag-portrait.jpg` — main portrait
- `assets/images/morag-piano.jpg` — piano image
- `assets/images/white-grand-piano.jpg` and `assets/images/yamaha-piano.jpg` — gallery images
- `assets/images/musical-midgies-badge.jpg` — children’s choir badge
- `assets/images/bella-singing-lesson.jpg` — singing scholarship photo
- `assets/videos/music-making.mp4` — self-hosted gallery video

## Details to check before publishing

- Contact email: `Simpsonmorag@gmail.com`.
- Confirm whether displaying the full postcode is appropriate. It currently gives the general location as Westhill, Aberdeen AB32 6PY.
- Confirm written permission to publish identifiable people shown in photographs and video.
- Review the privacy and cookie policies before adding a hosted form, analytics, embedded media or other third-party services.

## Contact form

The included form prepares a pre-addressed message and opens the visitor’s email application. If that is unavailable, the visitor can copy the complete enquiry and send it manually. The website does not store or transmit form data itself.

## Policies and cookies

The footer links to the privacy notice, cookie policy, website terms, safeguarding policy and accessibility statement. The editor uses essential browser session storage; the public site does not use analytics or advertising pixels. Update the policies and add consent controls before introducing non-essential tracking technology.

A better hosted option is Formspree, Basin or Netlify Forms. After choosing a provider, add its form action in `index.html` and update the submit handler in `script.js`:

```html
<form class="contact-form reveal" id="enquiry-form">
```

## Publish with GitHub Pages

1. Create a new GitHub repository, for example `simpson-singing-school`.
2. Upload all files from this folder, ensuring `index.html` is at the repository root.
3. As a repository administrator, open **Settings → Pages**.
4. Under **Build and deployment → Source**, select **GitHub Actions**. This one-time setup enables Pages; the workflow cannot enable it with its default token.
5. Push to `main` or run **Deploy website to GitHub Pages** from the **Actions** tab.
6. GitHub will provide the public website address after deployment.

## Custom domain

The configured public domain is `https://simpson-singing.school/`. The root `CNAME` file preserves this setting during GitHub Pages deployments. The domain’s DNS should point to GitHub Pages and **Enforce HTTPS** should be enabled in the repository’s Pages settings.

## Search and AI discovery

The homepage includes canonical, Open Graph and Schema.org `MusicSchool` metadata. `robots.txt` permits crawling, `sitemap.xml` lists all public pages, and `llms.txt` provides a concise factual summary. Update the schema, sitemap dates and `llms.txt` whenever prices, contact details, services or choir schedules change.

## Brand colours

- Deep teal: `#073f51`
- Teal: `#0c6270`
- Gold: `#d19a39`
- Pale gold: `#f1d89a`
- Cream: `#fffaf0`

These are defined at the top of `styles.css` under `:root` for quick editing.
