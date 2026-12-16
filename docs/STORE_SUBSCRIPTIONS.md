# Subscription products — ASC + Play (manual console)

IDs must match `src/services/iap.ts` exactly.

| Product ID | Tier | Period | Suggested display name |
|------------|------|--------|------------------------|
| `com.wellnessshift.growth.monthly` | Plus | Monthly | Wellness Shift Plus (Monthly) |
| `com.wellnessshift.growth.yearly` | Plus | Yearly | Wellness Shift Plus (Yearly) |
| `com.wellnessshift.pro.monthly` | Premium | Monthly | Wellness Shift Premium (Monthly) |
| `com.wellnessshift.pro.yearly` | Premium | Yearly | Wellness Shift Premium (Yearly) |

## App Store Connect

1. Agreements, Tax, and Banking → Paid Applications active.
2. App (`afras.wellnessshiftrn.ios`) → Subscriptions → create group **Wellness Shift Premium**.
3. Add all four products (EN-GB), pricing, **Cleared for Sale**.
4. Attach the group to the version you submit.
5. Users and Access → Sandbox → create Sandbox Apple ID.
6. On device: Paywall purchase → Metro should log `[IAP] All subscription product IDs resolved`.
7. Restore after reinstall / sign-out of subscription.

## Google Play Console

1. App (`afras.wellnessshiftrn.android`) → Monetize → Subscriptions.
2. Create the same four product IDs (base plans monthly/yearly as appropriate).
3. Activate; license-test with a license tester account.
4. Enroll **Play App Signing**; upload AAB signed with `android/upload-keystore.jks` (see `scripts/create-android-upload-keystore.sh`).

## 7-day free trial

The app reads the trial from the store and shows "Start 7-day free trial" / "7 days free" automatically. Nothing appears until the offer exists in the store consoles:

- **App Store Connect:** Subscriptions → Wellness Shift Premium → each product → Subscription Prices → Introductory Offers → Create → Free, duration 1 week, all territories, no end date. Do this for all four products (or at least the two yearly ones).
- **Google Play Console:** Monetize → Subscriptions → each product → base plan → Add offer → eligibility "New customer acquisition", phase "Free trial", 7 days.
- Apple and Google allow one trial per person per subscription group; the app checks eligibility on iOS and hides the trial wording when someone has already used it.

## After console setup

Mark the checkboxes in `docs/APP_STORE_SETUP.md` §§2 and 8.

This cannot be automated from the app repo without App Store Connect API / Play Console API credentials.

## Owner / admin accounts

`afrasnizam@gmail.com` and `afras.nizam@contentsquare.com` always get Premium with everything unlocked, whatever the store says: `appConfig.maxPlanEmails` in the app and `MAX_PLAN_EMAILS` in `functions/src/launchHardening.ts` (keep both lists the same).
