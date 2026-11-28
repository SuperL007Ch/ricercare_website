# Brinchi contact form setup

The browser posts to `/api/contact`. Firebase Hosting rewrites that path to the `contact` Cloud Function in `europe-west6`. The Function validates and rate-limits the request, writes it to `contactMessages/{messageId}`, and then attempts an email notification through Resend. A failed email does not remove the Firestore message.

## One-time setup

1. Ensure Firestore is enabled for the `ricercare-eu-website` Firebase project.
2. Create a Resend account, verify a sending domain, and create an API key.
3. Set the three Firebase secrets (the CLI prompts for each value):

   ```sh
   firebase functions:secrets:set RESEND_API_KEY
   firebase functions:secrets:set CONTACT_NOTIFICATION_EMAIL
   firebase functions:secrets:set CONTACT_FROM_EMAIL
   ```

   `CONTACT_NOTIFICATION_EMAIL` is the inbox that should receive new requests. `CONTACT_FROM_EMAIL` must be a sender accepted by the verified Resend domain, for example `Brinchi <contact@brinchi.com>`.

4. Install and test dependencies:

   ```sh
   npm --prefix functions install
   npm --prefix functions test
   npm --prefix functions run lint
   ```

5. Enable Firestore TTL for the short-lived rate-limit records (requires the Google Cloud CLI):

   ```sh
   gcloud firestore fields ttls update expiresAt --collection-group=contactRateLimits --enable --project=ricercare-eu-website
   ```

   This allows Firestore to remove expired hashed abuse-prevention records automatically. TTL deletion is asynchronous.

## Local end-to-end test

Run the Firebase emulators with the three secrets available in `functions/.secret.local`, then submit the form at the Hosting emulator URL. If this project has not previously configured the Firestore emulator, run `firebase init emulators` and select Firestore first:

```sh
firebase emulators:start --only hosting,functions,firestore
```

Confirm exactly one new document under `contactMessages` in the Emulator UI. Click Send twice quickly to confirm the disabled button prevents a duplicate; a second manual submission within 30 seconds should receive a rate-limit response.

## Deployment

After replacing legal placeholders and configuring secrets:

```sh
firebase deploy --only functions:contact,hosting
```

Do not put secret values in `public/`, source files, `.firebaserc`, or `firebase.json`.
