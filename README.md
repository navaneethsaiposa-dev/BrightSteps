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
- **Goals:** teachers set goals for each child, either lessons to finish in a subject or something in their
  own words. Parents follow them, and the child sees subject goals on the home page.
- **Teachers:** add lessons with a picture picker, pause lessons or games, manage students.
- **Admin:** approve teachers and give each student a teacher.
- **Accounts:** emails are confirmed with a code, a parent confirms each student, and weak passwords
  are refused.
- **Languages:** the child's screens, lessons, games and voice work in English, Hindi, Telugu and Kannada. The words are
  in `src/i18n`, and a test fails if a text is missing in any language. Sign-in and the adult portal are in English.
  Hindi, Telugu and Kannada speech is recorded and comes with the app, so it works on any device; see
  `scripts/voice`. Lessons a teacher writes in those languages need a voice on the device, or the words are shown.
- **Easier to use:** text size, day, warm, night and high-contrast colours, voice choice, less movement.
- **Offline:** a signed-in child can keep learning. Results are sent when the internet returns.

## Supabase

The email sender and the first admin are explained in [supabase/SETUP.md](supabase/SETUP.md).

## Credits

Photos: Wikimedia Commons; each photographer and licence is listed in `public/photos/credits.html`.
Drawn pictures: Microsoft Fluent Emoji (MIT). Fonts: Baloo 2, Baloo Tammudu 2, Baloo Tamma 2 and Atkinson Hyperlegible (OFL).
Hindi and Telugu voices: Piper, trained on AI4Bharat Rasa and IndicVoices-R (CC BY 4.0).
Kannada voice: Piper, trained on OpenSLR 79 by Google (CC BY-SA 4.0).
