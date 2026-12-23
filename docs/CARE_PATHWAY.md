# Get assessed — care pathway

How a patient gets from "something hurts" to a video assessment and a referral letter, in the app.

## The flow

1. **Questionnaire** (My Care → Get assessed): first the emergency questions, then up to 3 body/mind areas, then each area's warning signs, then common questions (onset, severity, impact), then area-specific questions.
2. **Safety result**: `src/services/triage/engine.ts` decides one of four outcomes:
   - *Emergency*: call 999. Booking is blocked.
   - *Urgent today*: NHS 111 or a GP today. Booking only after the patient confirms.
   - *See a GP soon*
   - *Routine*
   Crisis answers always show Samaritans (116 123) and NHS 111 option 2.
3. **Book**: verified clinicians who cover the chosen areas are listed first. The patient picks a 15-minute time and chooses whether to share their answers.
4. **Video call** (in the app): a private Daily.co room for 2 people, open from 15 minutes before to 60 minutes after the start.
5. **Write-up**: the clinician records findings, plan and advice, plus an optional referral (to, specialty, urgency, reason).
6. **Referral letter**: the patient sees the outcome and can save or share it as a PDF.

The clinician side is under Schedule: booking profile, open times, appointments, and the write-up. Admins verify clinicians at My Care → Verify clinicians.

## Model: independent clinicians

Clinicians practise under their own registration (HCPC, GMC, NMC and so on), their own indemnity insurance and, where needed, their own CQC registration. They tick a declaration saying so. An admin checks each registration number on the official register before the listing goes live. Clinicians can't verify themselves; Firestore rules enforce this.

## Before going public: must do

- **Clinical sign-off.** `src/data/triage/content.ts` is a DRAFT (`RULES_VERSION 2026-12-21-draft-1`). A registered clinician must review every warning sign and outcome. Until then `CARE_PATHWAY_PUBLIC = false` in `src/services/careAccess.ts`, so only admin accounts see it.
- **Regulation.** The MHRA treats symptom checkers as medical devices: at least Class I, and Class IIa if they lead to a diagnosis. Get regulatory advice before launch, covering UKCA registration, a clinical safety officer (DCB0129) and a DPIA (special category health data).
- Privacy policy and terms updates covering health data, video and the clinician relationship.

## Setup

1. Create a Daily.co account. The free tier includes 10,000 participant-minutes a month. Then:
   `firebase functions:secrets:set DAILY_API_KEY`
2. Deploy:
   `firebase deploy --only functions:bookCareAppointment,functions:cancelCareAppointment,functions:joinCareVideoCall,functions:onCareOutcomeAdded,firestore:rules,firestore:indexes`
3. Rebuild the iOS and Android apps. The microphone permission was added (Info.plist `NSMicrophoneUsageDescription`, Android `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS`).
4. Test: sign in as a clinician, then Schedule → Booking profile → save → add times. Next, as an admin, go to My Care → Verify clinicians → Mark as verified. Then, as a patient, go to My Care → Get assessed.

## Data

| Path | Who writes it |
|---|---|
| `users/{uid}/assessments/{id}` | Patient (create only) |
| `clinicianDirectory/{uid}` | Clinician; `verified*` fields admin only |
| `clinicianDirectory/{uid}/slots/{id}` | Clinician adds or removes open times; booking goes through a function |
| `appointments/{id}` | Cloud Functions; clinician may only add the outcome |

## Files

`src/data/triage/*`, `src/services/triage/*`, `src/services/careAccess.ts`, `src/services/referralLetter.ts`, `src/components/care/AssessmentSummary.tsx`, `src/screens/care/*`, `src/screens/clinician/ClinicianScheduleScreen.tsx`, `src/screens/clinician/ClinicianCareSetupScreen.tsx`, `functions/src/careAccess.ts`.
