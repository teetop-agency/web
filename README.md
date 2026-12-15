# K/O Studio — GitHub Pages website + admin workspace

A responsive, image-led agency website built with plain HTML, CSS and JavaScript. It includes an admin workspace for branding, homepage content, services, multiple team profiles, multiple client reviews, portfolio items, FAQs and enquiries.

The working brand name **K/O STUDIO** is a placeholder and can be changed in Admin → Branding & settings.

## What is included

- Image-background hero with overlay copy and clear calls to action.
- Three different, complete marquee treatments.
- Focused sections for services, approach, work, team, optional reviews, FAQs and project enquiries.
- Responsive desktop, tablet and mobile layouts.
- Admin dashboard with branding, logo and colour settings.
- Create, edit and delete controls for services, team members, client reviews, projects and FAQs.
- Enquiry inbox with status management.
- Local preview mode, so the site can be explored and edited before backend setup.
- Optional Supabase integration for secure admin login, shared content, media uploads and persistent enquiries.
- No fake team profiles, client testimonials, project claims or business statistics are preloaded.

## 1. Preview it on your computer

Do not open `index.html` directly as a `file://` URL; the site uses JavaScript modules. From this folder, run:

```bash
python -m http.server 8000
```

Then open:

- Website: http://localhost:8000
- Admin: http://localhost:8000/admin/

In local preview mode, changes and test enquiries are saved in that browser's `localStorage` only. They do not sync to another browser or visitor device. The local preview does not provide production authentication.

## 2. Enable shared admin editing and image uploads (recommended)

GitHub Pages serves static files; it does not run a private server or database. This project uses Supabase for the parts that need secure persistence.

1. Create a Supabase project.
2. Open **SQL Editor** in Supabase.
3. Run the complete `supabase/schema.sql` file.
4. In **Project Settings → API**, copy the Project URL and the public `anon` key.
5. Open `js/config.js` and set:

```js
export const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
export const SUPABASE_ANON_KEY = "YOUR_PUBLIC_ANON_KEY";
```

Use only the public anon key in this browser app. **Never put a Supabase service-role key or other secret key in this repository.**

6. In Supabase **Authentication → Users**, create an administrator user with an email and password. Disable public sign-ups if you do not need them.
7. Copy that user's UUID and run this in the SQL Editor, replacing the value:

```sql
insert into public.admin_users (user_id)
values ('PASTE-AUTH-USER-UUID-HERE')
on conflict (user_id) do nothing;
```

8. Visit `/admin/` and sign in with that account.

Only user IDs explicitly added to `public.admin_users` can edit the website or access the enquiry inbox. The SQL policies allow public visitors to read public website content and submit an enquiry, but not to read enquiries or alter the website.

## 3. Publish with GitHub Pages

1. Create a GitHub repository for the website.
2. Upload the **contents** of this project folder to the repository root. Keep the `admin`, `assets`, `css`, `js` and `supabase` folders in their current locations.
3. Commit and push the files.
4. In GitHub, open **Settings → Pages**.
5. Under the build and deployment source, choose **Deploy from a branch**, select your main branch and `/ (root)`, then save.
6. Wait for GitHub Pages to publish the site, then open the URL shown in the Pages settings.

All internal links are relative so the project can run from a GitHub Pages project path as well as a custom domain.

## 4. Add your real brand content

After signing in, use the admin menu:

- **Branding & settings:** name, logo, colours, contact information, social links, booking URL, announcement and section visibility.
- **Homepage & hero:** headline, supporting copy, image, image description, buttons and marquee phrases.
- **Services:** add or edit each service category and its tags.
- **Portfolio / work:** publish real projects, images and approved project links.
- **Team management:** add any number of real team members or approved collaborators, with individual role, bio and photo.
- **Reviews management:** add any number of genuine client reviews. Publish only with permission.
- **FAQs:** keep answers short and useful.
- **Enquiries:** read incoming messages and move them through New, In progress and Closed.

Image uploads are available after Supabase is configured. Before then, paste a publicly accessible image URL into an image field.

## Important launch notes

- Update the placeholder business name, `hello@example.com`, social links and hero image before launch.
- Replace the default hero image with an image that represents the final brand. Use only images you own or are licensed to use.
- Do not add invented staff, client reviews, logos, project results or statistics.
- Legal document drafting support should not be described as legal representation or as a law firm unless the appropriate professional status is independently established.
- The enquiry form saves submissions to Supabase after backend setup. Email notifications, automated booking reminders, payment checkout and a newsletter provider require separate provider credentials and are intentionally not faked in this starter build.
- For a public launch, add an appropriate privacy policy, terms and any required consent notices before collecting personal data.

## Project files

```text
index.html                 Public website
admin/index.html           Admin dashboard
css/styles.css             Public site styling
css/admin.css              Admin styling
js/default-content.js      Starter site content
js/config.js               Supabase URL + public anon key
js/supabase-client.js      Content, auth storage and enquiry helpers
js/site.js                 Public website rendering and interactions
js/admin.js                Admin dashboard functionality
supabase/schema.sql        Database, RLS policies and media bucket
assets/mark.svg            Starter brand mark
```
