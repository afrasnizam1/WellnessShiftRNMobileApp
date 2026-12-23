# Wellness Shift: full launch review (prompt for Claude Code)

You are reviewing **Wellness Shift**, a React Native app (iOS first) that I plan to submit to the Apple App Store so it is **live in the first week of January 2027**. Review the whole app as a senior product engineer, QA lead and App Store reviewer at once. I need to know exactly what works, what needs fixing and what is left before I can submit.

**Do not add new features.** The feature set is frozen for v1. Your job is to understand, test, find problems and report. In the first pass, only read code and run checks. Do not change code until I have seen your report and picked which fixes to apply.

---

## 1. What the app is (read this first, then confirm it from the code)

Wellness Shift turns a person's whole life into one **Wellness Score out of 10**, shown as a 3D Wellness Orb with eight categories: Physical health, Nutrition, Mental health, Social, Environment, Fitness, Sleep and Mindfulness. It has two sides:

- **Patients:** take a wellness assessment and get a score, a daily plan and insights. They track check-ins, steps, sleep (Apple Health), habits, goals and body metrics. They learn through the Fitness Hub (workouts, guides, breathing, meditation, brain games, anatomy holograms, conditions, nutrition) and can connect to their clinician with an invite code to receive care plans and messages.
- **Clinicians:** a separate portal. They onboard, invite and add patients, see each patient's scores and progress, build care plans from templates, recommend fitness modules, message patients, keep notes and see analytics and an audit log.

Business model: free tier, with Premium subscriptions through Apple In-App Purchase (`com.wellnessshift.growth.monthly/yearly`, `com.wellnessshift.pro.monthly/yearly`).

Features shipping in v1 (decided):
- **Form Coach** (Fitness): uses the iPhone camera and on-device Apple Vision to count reps and give form cues. No video is recorded or uploaded. iPhone only.
- **Wellness Labs** (Analytics): an educational simulation on the phone. No quantum hardware, no health claims.
- **Get assessed** (My Care): a care-pathway questionnaire with safety triage, a clinician directory, booking, video consults and referral letters. It ships, but **only admin accounts can see it** (`CARE_PATHWAY_PUBLIC = false`). Check that ordinary patients and clinicians can never reach it.
- **Welcome film:** plays once per device. Then come the orb intro tour, and the training-mode "Live island" (dev demo only).

Stack: React Native 0.86, TypeScript, Zustand, React Navigation, Firebase (Auth, Firestore, Functions, Messaging, Crashlytics, App Check, Remote Config, Analytics), react-native-iap, react-native-health (HealthKit), Notifee, Contentsquare SDK, native Swift view managers (HologramSceneView, PoseCameraView), three.js in a WebView for the orb. Working branch: `feature/wellness-score-engine`. It has **a lot of uncommitted work**, so don't stash, reset or commit anything.

## 2. Ground rules

1. Read before you judge: `README.md`, `ARCHITECTURE_DIAGRAM.md`, `REPO_MAP.md`, `FIRESTORE_RULES.md`, `NATIVE_IOS_GAP_ANALYSIS.md`, everything in `docs/` (especially `LAUNCH_CHECKLIST.md`, `APP_STORE_SETUP.md`, `CARE_PATHWAY.md`, `QUANTUM_LABS.md`, `STORE_SUBSCRIPTIONS.md`, `LAUNCH_TO_9.md`), then `App.tsx`, `src/navigation/*` (start with `RootNavigator.tsx`, `MainTabNavigator.tsx`, `ClinicianTabNavigator.tsx`) and `src/config/appConfig.ts`.
2. No new features, no redesigns, no dependency upgrades unless one is needed to fix a crash or a store blocker.
3. Never commit, push, deploy to Firebase or change production data. Never print or move secrets or keys.
4. Cite every finding as `file:line` and say how you confirmed it: you ran it, a test showed it, or you read the code. Mark anything you only suspect as **unconfirmed**.
5. Be honest. If something works well, say so. If you couldn't test something, say why.

## 3. Phase A: understand the value

Write a short summary, max 10 lines each, from the code and the in-app copy:
- **For patients:** what problem it solves, the "aha" moment, and what they get in the first 60 seconds and in the first week.
- **For clinicians:** what problem it solves, and why they'd invite patients.
- Does the app itself say this clearly? Quote the actual on-screen copy on the splash, auth landing, role select, onboarding, paywall and clinician onboarding screens.

## 4. Phase B: map and walk every journey

Build a journey map. For each journey, list the screens in order, the data it reads and writes (Firestore paths, storage keys), the permissions it asks for, and its status: ✅ works / ⚠️ works with issues / ❌ broken / ❓ untested.

**Patient, first run:** splash → welcome film (once per device) → auth landing → role select → sign up (email + Sign in with Apple; Google is disabled for v1) → email verification → purpose → goals → wellness assessment quiz → results / enhanced results → building your plan → HealthKit permission → notification permission → paywall → Home → orb intro tour (4 screens) → quick start / day-one checklist. Check that each sheet shows **only once**, and that killing the app mid-onboarding resumes in the right place (`onboardingStorage`, `pendingOnboardingStorage`, `applyPendingOnboarding`).

**Patient, every day:** Home (Wellness Orb, score, orbit ring, daily plan, next best actions, streaks, care-plan banner) → check-in → daily plan and task detail → steps and activity → body metrics → virtual twin. Analytics: dashboard, category detail, progress tracking, wellness export to PDF, Wellness Labs. Insights: feed, insight detail, Wellness Coach chat (rule-based, not generative AI).

**Fitness Hub:** module grid and routing (`fitnessModuleRouter`), workout hub, detail and tracker, **Form Coach** (camera permission, start/stop, rep counting, voice cues, summary, saving a session), breathing, meditation timer, brain games, anatomy explorer, hologram viewers, calculators, meal planner, high-protein meals, health topics, condition hub and detail, learning guides. Open a sample of at least 30 modules. Every one must open real content, never a blank or stub screen.

**My Care:** connect a clinician with an invite code → care plan arrives (banner, unseen badge, "return to care plan" navigation) → messages → health records. **Get assessed** must be invisible to non-admins.

**More:** profile, subscription (purchase, cancel, **Restore Purchases**, "Plans unavailable" state, Terms and Privacy links), notifications, goals, habits, achievements, programs, social hub, feed, challenges and leaderboard, cycle tracking, women's health hub, help, privacy and legal documents, data rights, **Delete Account**, the single **Sign Out** at the bottom.

**Clinician:** role select → clinician sign-up and onboarding → dashboard → patients → add patient / invite → patient detail → create a care plan from templates → fitness recommendations → inbox and messages → clinical notes → schedule → between-visits → bulk actions → analytics → audit log → templates → settings → edit profile → legal.

**Edge cases for every journey:** no network or flaky network, first launch versus returning, **sign out then sign in as a different user** (no data may leak between accounts), account deletion, every permission denied (camera, Health, notifications, photos, microphone), no IAP products available, empty states with a brand-new account, very long names, the smallest supported iPhone (SE size), Dynamic Type at its largest, Reduce Motion, and a background → foreground cycle.

If you can, build and run it in the iOS Simulator (`npx react-native run-ios`, or the scripts in `scripts/`) and actually tap through the main journeys. Otherwise, trace them in code.

## 5. Phase C: is the message clear?

Review all user-facing copy, for patients and clinicians separately:
- Is the value obvious within the first three screens? Is the Wellness Score explained simply?
- Is the name consistent everywhere ("Wellness Shift", not "WellnessShift" or "Wellnesshift")? Check app strings, permission prompts, emails, the paywall and legal text.
- **Health claims (App Store guideline 1.4.1):** nothing may diagnose, treat or promise outcomes. A medical disclaimer must be present where needed. AI must be described as a rule-based coach. Labs must be described as a simulation. Form Coach must not be described as a medical device.
- Subscription copy (guideline 3.1.2): price, period, auto-renewal, how to cancel, and the Terms and Privacy links.
- Tone and clarity: list confusing, inconsistent or jargon-heavy copy, with a **suggested rewrite** for each.

## 6. Phase D: crashes, errors and code health

Run these and report the results:
- `npx tsc --noEmit`: there is a known baseline of about 40 pre-existing errors (navigator types, Animated JSX types). List each one, sort them into "harmless typing" versus "could crash at runtime", and flag any new ones.
- `npm test` (about 124 tests should pass) and `npm run lint`.
- `cd functions && npm run build`.

Then search the code for:
- Unhandled promise rejections, and Firebase or IAP or HealthKit calls without try/catch.
- Null or undefined access on `user`, `profile`, `patient`, `carePlan` or a score before it loads.
- `navigate()` to routes that aren't registered, and legacy screens such as `PostQuizActionPlanScreen` or stubs from `generate-stubs.js`.
- `console.error` and logs left in production paths.
- `TODO`, `FIXME`, "lorem", "dummy", "test@", hard-coded demo data in production paths (`mockWellnessHistory`, `demoUser`, `demoSession`, `guestSessionService`).
- **Dev flags that must be off for release:** `DEV_DEMO_TRAINING` in `useLiveSphere.ts` must be `false`; check `CARE_PATHWAY_PUBLIC`, `simulatorLaunch`, `enableGoogleSignIn` and the training-mode demo.
- Memory or performance risks: timers or listeners not cleaned up, Firestore listeners not unsubscribed, heavy WebView/three.js screens, the welcome film's size (about 36 MB in `src/assets/video/onboarding-film.mp4`) and the USDZ models' effect on app size.
- `AppErrorBoundary` coverage, Crashlytics wiring, and Contentsquare masking of sensitive fields (health data, messages, notes).
- That `firestore.rules` match how the app queries data: a patient only sees their own data, and a clinician only sees linked patients.

## 7. Phase E: App Store readiness

Check each item and mark it ✅ / ❌ / ⚠️:
- Info.plist usage strings that are clear and accurate: camera (Form Coach, food scan), microphone (clinician video calls), HealthKit read/write, photo library, notifications.
- HealthKit entitlement, and that health data is never used for ads (guideline 5.1.3).
- Sign in with Apple present and working. In-app account deletion (5.1.1(v)).
- **Privacy manifest** (`PrivacyInfo.xcprivacy`) for the app and third-party SDKs, including required-reason APIs. App Tracking Transparency: is it needed given Firebase Analytics and Contentsquare? Explain.
- IAP: product IDs match, restore works, the paywall shows real store prices (not the £6.99/£59.99 fallbacks), and the "Plans unavailable" state is handled.
- Export compliance (`ITSAppUsesNonExemptEncryption`), version and build numbers, app icon, launch screen, a Release build with no dev banners or simulator-only paths.
- A demo account for App Review that is already onboarded and linked to a demo clinician, plus draft **App Review notes**.
- Third-party content credits: the anatomy models in the welcome film come from **BodyParts3D (CC BY-SA 2.1 Japan)** and need an attribution line in the app's About or Credits page. Check that the credit exists.
- Website: wellnesshift.co.uk privacy and terms pages match the in-app legal text.

## 8. Output

Write the report to `docs/LAUNCH_REVIEW.md`, then give me a short summary in chat. Structure:

1. **Value summary:** patients and clinicians (Phase A).
2. **Journey map:** every journey with its status.
3. **✅ Works great:** what is solid and why. Be specific.
4. **🔧 Needs a fix or improvement:** a table with these columns: `#`, `Severity` (Blocker / High / Medium / Low), `Area`, `What happens`, `Where (file:line)`, `How confirmed`, `Suggested fix`, `Effort` (S/M/L). Blockers first. A **Blocker** means a crash, data leak, App Store rejection risk or broken core journey.
5. **Messaging:** current copy → suggested copy, for patients and clinicians.
6. **📋 Left to do before the App Store:** split into
   - **Code: Claude Code can do it** (with an estimate), and
   - **Owner: Affy must do it** (Apple Developer / App Store Connect, Firebase Blaze and deploys, TestFlight, sandbox purchase testing, screenshots, website).
7. **Day-by-day plan from today to launch.** Aim to **submit by 29 December** so there's time for one rejection and resubmission before the first week of January. Allow for slower App Review over the holidays.

Then stop and ask me which fixes to apply. Apply them one at a time, run tests after each, and don't commit until I say so.
