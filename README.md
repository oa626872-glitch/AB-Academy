# AB Academy

Arabic student and class management app for chemistry lessons.

## Included
- Student and group management
- Attendance tracking by group and date
- Exams and grades
- Monthly fee tracking
- Student follow-up code and parent portal
- JSON backup export and restore
- Cloud database storage through Supabase
- Teacher email magic-link sign-in

## Cloud setup
The app uses the Supabase project configured in `index.html` with a browser-safe publishable key. All teacher records are stored in `public.records` and protected by Row Level Security, scoped to the signed-in teacher's Auth user ID. Parent portal lookups return only the published student summary for the supplied follow-up code.

The Supabase schema and RLS are provisioned by the migration `ab_academy_cloud_records`. The first teacher should open the deployed app and sign in using an email address they can access. Supabase sends a one-time sign-in link.

Do not add a Supabase secret or service-role key to this repository. The publishable key is intended for browser use and is protected by RLS.

## Current limitations
- Parent portal data is refreshed when the teacher uses the portal update action.
- The teacher must sign in on each new device/browser.
- Existing data from the previous local-only version is not automatically copied to the cloud. Export a JSON backup from the old browser and restore it after signing in to the cloud version.
- For public use, share each student's follow-up code privately with their parent/guardian.

## Deploy
GitHub Actions deploys the repository root to GitHub Pages on pushes to main. If Pages is not enabled, open Settings → Pages and select GitHub Actions as the build and deployment source.
