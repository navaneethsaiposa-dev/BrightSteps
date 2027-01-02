# BrightSteps (project 25SCP06)

Picture lessons, a friendly voice and calm games for children with intellectual disabilities,
with separate pages for parents, teachers and the school admin.

## Start it

You need [Node.js](https://nodejs.org) 20 or newer.

- **Windows:** double-click `start-brightsteps.bat`.
- **Any computer:** `npm install`, then `npm run dev`. It opens at http://localhost:5173

`npm run dev` uses the live Supabase project and sends real emails.
`npm run demo` uses sample accounts and shows codes on screen, so it needs no internet.
`npm test` runs the tests and `npm run build` makes the files to publish.

## What is inside

- **Learn:** 94 lessons in six subjects, each with a picture, a voice and a game. The path of
  stepping stones shows what is done and what comes next.
- **Games:** memory cards, letter and number tracing, and a calm breathing corner.
- **Rewards:** stars, badges and days in a row.
- **Levels:** games get harder or easier from the child's own answers. Teachers can switch this off.
- **Parents and teachers:** progress charts, history, download to Excel (CSV), print, and private notes.
- **Teachers:** add lessons with a picture picker, pause lessons or games, manage students.
- **Admin:** approve teachers and give each student a teacher.
- **Accounts:** emails are confirmed with a code, a parent confirms each student, and weak passwords
  are refused.
- **Languages:** the child's screens, lessons, games and voice work in English and Hindi. The words are
  in `src/i18n`, and a test fails if a new text has no Hindi. Sign-in and the adult portal are in English.
  Hindi speech needs a Hindi voice: Chrome and Edge usually have one online, or add one in Windows Speech
  settings. Without it the words are shown on screen.
- **Easier to use:** text size, day, warm, night and high-contrast colours, voice choice, less movement.
- **Offline:** a signed-in child can keep learning. Results are sent when the internet returns.

## Supabase

The email sender and the first admin are explained in [supabase/SETUP.md](supabase/SETUP.md).

## Credits

Pictures: Microsoft Fluent Emoji (MIT). Fonts: Baloo 2 and Atkinson Hyperlegible (OFL).
