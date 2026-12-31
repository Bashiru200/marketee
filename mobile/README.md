# Marketee mobile apps

| Directory | App | iOS and Android identifier |
| --- | --- | --- |
| `customer` | Markeetee | `com.marketee.customer` |
| `business` | Marketee Business | `com.marketee.business` |

Each directory is an independent Expo project. Each app uses the same Supabase project as the website. The customer app reads public listings and the business app uses the signed-in owner's permissions to update listings linked to their account.

## Run locally

Expo SDK 58 requires Node.js 22.13 or newer on the 22 line, 24.3 or newer on the 24 line, or 26 and later. [Expo SDK 58 release notes](https://expo.dev/changelog/sdk-58#tool-version-bumps)

1. In each app directory, install dependencies with `npm ci`.
2. Create a `.env.local` in each app directory. Set `EXPO_PUBLIC_SUPABASE_URL` to the website's Supabase URL and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to its public anon key. Expo bundles these values into the app.
3. From the repo root, run the apps in separate terminals.

   ```sh
   npm --prefix mobile/customer start
   npm --prefix mobile/business start -- --port 8082
   ```

4. Scan the chosen app's QR code from a phone running a compatible Expo Go client on the same network. Both projects use Expo SDK 58 and require an SDK 58-compatible Expo Go client. Use `npm run android` or `npm run ios` in an app directory to launch a configured emulator or simulator.

## Customer app services

- Set `EXPO_PUBLIC_ALGOLIA_APP_ID` and `EXPO_PUBLIC_ALGOLIA_SEARCH_KEY` to target the website’s `businesses` index. The app reads listings and applies the directory’s visibility rules in Supabase. It falls back to Supabase text search if Algolia is unavailable.
- The Map tab works in SDK 58-compatible Expo Go. Set `GOOGLE_MAPS_ANDROID_API_KEY` for standalone Android builds. Set `GOOGLE_MAPS_IOS_API_KEY` to opt into Google Maps on standalone iOS builds. The default iOS provider is Apple Maps. [Expo map deployment guide](https://docs.expo.dev/versions/v58.0.0/sdk/map-view/#deploy-app-with-google-maps)
- Sign-in, saved businesses, reviews, and profile updates use Supabase. Listing creation runs in the app. Claim verification and dashboard management continue on the Markeetee website, where a separate browser session may require sign-in. The mobile app displays plan badges from existing account records. Billing and email delivery use the website’s existing configuration.
- Apply the [customer activity migration](../supabase/migrations/20261128190000_unique_customer_business_activity.sql) to the target Supabase database before release. It enforces one save and one business review per user and business. If duplicate legacy rows exist, the migration requires resolving them before applying the indexes. Apply the listing and marketing preference migrations in the same directory and deploy the website marketing endpoint before testing those flows.

## Verify the first flow

Use a test owner account with a listing in a test Supabase project. Sign in with email and password, edit the listing description or hours, and save. Search for the listing by name in the customer app and open the profile to see the saved change. Owner sessions are held in memory, so reopening the app requires signing in again.

In the customer app, check the city selector and denied location permission, switch between Map and List, open and return from a listing, and sign in from a heart to complete a pending save. Verify the same heart on Discover, Search, Details, and Saved. Remove a saved business and tap Undo. With a test customer, submit a review, then open it from Profile and edit it.
