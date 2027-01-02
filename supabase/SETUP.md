# Turn on real email verification

Do this once. The BrightSteps project already has step 1 done and its keys are in the app,
so only steps 2, 3, 4 and 6 are left. Until then, use `npm run demo` to try the app.

## 1. Create the database
1. Create a **new** project at https://supabase.com.
2. Open **SQL Editor > New query**, paste all of `supabase/schema.sql`, and press **Run**.
   (An older version of this schema does not match the app. Use a new project.)
3. Do the same with `supabase/goals.sql`, which adds learning goals.

## 2. Connect an email sender (SMTP)
Supabase's built-in sender only reaches members of your own Supabase team, so students and
parents would get nothing. Use your own sender, for example Gmail:

1. Turn on 2-Step Verification for the Gmail account.
2. Create an app password at https://myaccount.google.com/apppasswords
3. In Supabase, open **Authentication > Emails > SMTP Settings** and turn on custom SMTP:
   - Host `smtp.gmail.com`, port `465`
   - Username and sender email: your Gmail address
   - Password: the app password (never put it in the code or in `.env`)

## 3. Send codes instead of links
In **Authentication > Emails > Templates**, replace the body of **Confirm signup**,
**Magic link** and **Reset password** with:

```html
<h2>Your BrightSteps code</h2>
<p style="font-size:28px"><strong>{{ .Token }}</strong></p>
<p>If you are a parent, sharing this code allows the student who named you to use BrightSteps.</p>
<p>If you did not expect this email, ignore it and do not share the code.</p>
```

## 4. Make Supabase check the same rules
In **Authentication > Sign In / Providers > Email**:
- **Confirm email**: on
- Minimum password length: `8`
- Password requirements: lowercase, uppercase, digits and symbols

## 5. Keys
Already built into `src/lib/supabase.ts`. To use a different project, copy `.env.example` to
`.env` and fill in its URL and **publishable** key (never a secret or `service_role` key).

## 6. Create the admin
1. In the app, register as a teacher with the admin's email and enter the code.
2. In the Supabase SQL Editor, run this with that email:

```sql
update public.users set role = 'admin', approved = true where email = 'you@gmail.com';
```

3. Sign in on the **Admin & Teacher** page. The **Accounts** tab approves teachers and gives
   each student a teacher.

**Before the email sender is connected (step 2):** Supabase only emails members of your own
Supabase team. Register with the same email you use for Supabase. If that email has a link instead of a
code, open the link once (the page it opens may not load, which is fine), then run the SQL above
and sign in with your password.

## Phone numbers
Phone numbers are checked for the right format only. SMS codes need a paid SMS provider
connected to Supabase, so the app verifies by email.
