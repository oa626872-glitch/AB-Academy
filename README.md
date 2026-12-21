# AB Academy

Arabic student and class management app for chemistry lessons.

## Included
- Student and group management
- Attendance tracking by group and date
- Exams and grades
- Monthly fee tracking
- Student follow-up code and in-browser portal view
- JSON backup export and restore

## Current storage mode
The app currently uses browser localStorage so it can run without third-party credentials. This means data is saved only in the browser/device where it is entered. It is **not cloud-synced**, and parent/student access from a different phone will not see the teacher's data yet.

For secure multi-device operation, connect a cloud database (e.g. Supabase or Firebase), configure authentication and row-level access policies, then replace the local adapter. Do not put service-role/private keys in this public repository.

## Deploy
A GitHub Actions workflow deploys the repository root to GitHub Pages on pushes to main. If Pages is not already enabled, open Settings → Pages and select **GitHub Actions** as the build and deployment source.

