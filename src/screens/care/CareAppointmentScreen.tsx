/**
 * One video assessment, for either side.
 *  - Patient: time, clinician, join the call, cancel, and afterwards the summary / referral letter.
 *  - Clinician: the patient's questionnaire, join the call, and the outcome + referral form.
 */
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format } from 'date-fns';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Radius, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { Screen } from '../../navigation/screenNames';
import { useAppStore } from '../../store';
import AssessmentSummary from '../../components/care/AssessmentSummary';
import {
  cancelAppointment, saveOutcome, watchAppointment, type Appointment, type AppointmentOutcome,
} from '../../services/careAccess';
import { shareReferralLetter } from '../../services/referralLetter';
import DnaLoader from '../../components/ui/DnaLoader';

const JOIN_EARLY_MS = 15 * 60000;
const JOIN_LATE_MS = 60 * 60000;

const PLANS: { id: AppointmentOutcome['plan']; label: string }[] = [
  { id: 'self_management', label: 'Self-management plan' },
  { id: 'physio', label: 'Course of physiotherapy' },
  { id: 'gp', label: 'Follow up with GP' },
  { id: 'specialist', label: 'Refer to a specialist' },
  { id: 'urgent', label: 'Urgent care' },
];

const SPECIALTIES = ['MSK physiotherapy', 'Orthopaedics', 'Spinal surgery', 'Neurology', 'Rheumatology', 'Pain clinic', 'Imaging (MRI / X-ray)', 'Mental health', 'Other'];

export default function CareAppointmentScreen() {
  const navigation = useNavigation<any>();
  const { appointmentId } = useRoute().params as { appointmentId: string };
  const uid = useAppStore((s) => s.user?.uid);
  const [a, setA] = useState<Appointment | null | undefined>(undefined);
  const [now, setNow] = useState(Date.now());

  useEffect(() => watchAppointment(appointmentId, setA), [appointmentId]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  if (a === undefined) return <AppScreen><DnaLoader style={{ marginTop: 80 }} color={Colors.primary} /></AppScreen>;
  if (!a) {
    return (
      <AppScreen>
        <View style={styles.header}><ScreenHeader title="Appointment" onBack={() => navigation.goBack()} /></View>
        <Text style={[styles.body, { padding: Spacing.md }]}>This appointment isn’t available.</Text>
      </AppScreen>
    );
  }

  const isClinician = a.clinicianId === uid;
  const canJoin = a.status === 'booked' && now >= a.start.getTime() - JOIN_EARLY_MS && now <= a.end.getTime() + JOIN_LATE_MS;
  const joinsAt = format(new Date(a.start.getTime() - JOIN_EARLY_MS), 'HH:mm');

  const cancel = () =>
    Alert.alert('Cancel this appointment?', undefined, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel appointment',
        style: 'destructive',
        onPress: () => cancelAppointment(a.id).catch((e) => Alert.alert('Couldn’t cancel', e?.message ?? '')),
      },
    ]);

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader
          title={isClinician ? a.patientName : 'Video assessment'}
          subtitle={format(a.start, 'EEEE d MMMM, HH:mm')}
          onBack={() => navigation.goBack()}
        />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppCard style={styles.card}>
          <Text style={styles.label}>{isClinician ? 'Patient' : 'Clinician'}</Text>
          <Text style={styles.h2}>{isClinician ? a.patientName : a.clinicianName}</Text>
          {!isClinician && a.clinicianProfession ? (
            <Text style={styles.small}>{a.clinicianProfession}{a.clinicianRegistration ? ` · ${a.clinicianRegistration}` : ''}</Text>
          ) : null}
          <Text style={styles.small}>
            {a.status === 'cancelled' ? 'Cancelled' : a.status === 'completed' ? 'Completed' : `15-minute video call · ${format(a.start, 'HH:mm')}–${format(a.end, 'HH:mm')}`}
          </Text>
        </AppCard>

        {a.status === 'booked' ? (
          <>
            <BrandButton
              label={canJoin ? 'Join video call' : `You can join from ${joinsAt}`}
              disabled={!canJoin}
              onPress={() => navigation.navigate(Screen.careVideoCall, { appointmentId: a.id })}
            />
            <Pressable accessibilityRole="button" onPress={cancel} style={styles.linkBtn}>
              <Text style={[styles.link, { color: Colors.error }]}>Cancel appointment</Text>
            </Pressable>
          </>
        ) : null}

        {isClinician ? (
          <>
            <AppCard style={styles.card}>
              <Text style={styles.eyebrow}>PATIENT QUESTIONNAIRE</Text>
              {a.assessment ? (
                <AssessmentSummary answers={a.assessment.answers} result={a.assessment.result} screens={a.assessment.screens} />
              ) : (
                <Text style={styles.body}>The patient didn’t share a questionnaire.</Text>
              )}
            </AppCard>
            {a.status !== 'cancelled' ? <OutcomeForm a={a} /> : null}
          </>
        ) : (
          <>
            {a.outcome ? (
              <AppCard style={styles.card}>
                <Text style={styles.eyebrow}>{a.outcome.referral ? 'YOUR REFERRAL' : 'YOUR ASSESSMENT'}</Text>
                <Text style={styles.body}>{a.outcome.summary}</Text>
                {a.outcome.advice ? <Text style={styles.body}>{a.outcome.advice}</Text> : null}
                {a.outcome.referral ? (
                  <Text style={styles.body}>
                    Referred to {a.outcome.referral.to}{a.outcome.referral.specialty ? ` (${a.outcome.referral.specialty})` : ''}
                    {a.outcome.referral.urgency === 'urgent' ? ' · urgent' : ''}.
                  </Text>
                ) : null}
                <BrandButton
                  label={a.outcome.referral ? 'View referral letter' : 'View summary'}
                  variant="outline"
                  onPress={() => shareReferralLetter(a)}
                />
                {a.outcome.referral ? (
                  <Text style={styles.small}>
                    Send this letter to the hospital or service, or to your insurer or GP, to arrange the next step.
                  </Text>
                ) : null}
              </AppCard>
            ) : a.status === 'completed' ? null : null}
          </>
        )}
      </ScrollView>
    </AppScreen>
  );
}

function OutcomeForm({ a }: { a: Appointment }) {
  const existing = a.outcome;
  const [summary, setSummary] = useState(existing?.summary ?? '');
  const [findings, setFindings] = useState(existing?.findings ?? '');
  const [plan, setPlan] = useState<AppointmentOutcome['plan'] | null>(existing?.plan ?? null);
  const [advice, setAdvice] = useState(existing?.advice ?? '');
  const [to, setTo] = useState(existing?.referral?.to ?? '');
  const [specialty, setSpecialty] = useState(existing?.referral?.specialty ?? '');
  const [urgency, setUrgency] = useState<'routine' | 'urgent'>(existing?.referral?.urgency ?? 'routine');
  const [reason, setReason] = useState(existing?.referral?.reason ?? '');
  const [saving, setSaving] = useState(false);
  const refer = plan === 'specialist' || plan === 'urgent';
  const ready = summary.trim() && plan && (!refer || (to.trim() && reason.trim()));

  const save = async () => {
    if (!ready || !plan) return;
    setSaving(true);
    try {
      await saveOutcome(a.id, {
        summary: summary.trim(),
        findings: findings.trim(),
        plan,
        advice: advice.trim(),
        ...(refer ? { referral: { to: to.trim(), specialty, urgency, reason: reason.trim() } } : {}),
      });
      Alert.alert('Saved', 'The patient has been notified.');
    } catch (e: any) {
      Alert.alert('Couldn’t save', e?.message ?? '');
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, placeholder: string, multiline = true) => (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={Colors.textTertiary}
        multiline={multiline}
        style={[styles.input, !multiline && { minHeight: 44 }]}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <AppCard style={styles.card}>
      <Text style={styles.eyebrow}>OUTCOME {existing ? '· SAVED' : ''}</Text>
      {field('Assessment (shared with the patient)', summary, setSummary, 'What you found and what it means, in plain language')}
      {field('Clinical findings (for the letter)', findings, setFindings, 'Observations, tests, impression')}
      <Text style={styles.label}>Plan</Text>
      <View style={styles.chips}>
        {PLANS.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: plan === p.id }}
            onPress={() => setPlan(p.id)}
            style={[styles.chip, plan === p.id && styles.chipOn]}
          >
            <Text style={[styles.chipText, plan === p.id && { color: '#fff' }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      {field('Advice for the patient', advice, setAdvice, 'Exercises, self-care, what to watch for, when to seek help')}
      {refer ? (
        <>
          <Text style={styles.label}>Specialty</Text>
          <View style={styles.chips}>
            {SPECIALTIES.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="radio"
                accessibilityState={{ selected: specialty === s }}
                onPress={() => setSpecialty(s)}
                style={[styles.chip, specialty === s && styles.chipOn]}
              >
                <Text style={[styles.chipText, specialty === s && { color: '#fff' }]}>{s}</Text>
              </Pressable>
            ))}
          </View>
          {field('Refer to', to, setTo, 'Hospital, clinic or consultant', false)}
          {field('Reason for referral', reason, setReason, 'Why you are referring and what you are asking for')}
          <View style={styles.chips}>
            {(['routine', 'urgent'] as const).map((u) => (
              <Pressable
                key={u}
                accessibilityRole="radio"
                accessibilityState={{ selected: urgency === u }}
                onPress={() => setUrgency(u)}
                style={[styles.chip, urgency === u && styles.chipOn]}
              >
                <Text style={[styles.chipText, urgency === u && { color: '#fff' }]}>{u === 'routine' ? 'Routine' : 'Urgent'}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      <BrandButton label={existing ? 'Update outcome' : 'Save and send to patient'} onPress={save} disabled={!ready} loading={saving} />
      {existing ? <BrandButton label="Preview letter" variant="outline" onPress={() => shareReferralLetter(a)} /> : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  card: { gap: Spacing.xs },
  eyebrow: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow },
  label: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 0.5, color: Colors.textSecondary },
  h2: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  body: { fontSize: Typography.size.base, lineHeight: 22, color: Colors.text },
  small: { fontSize: Typography.size.sm, lineHeight: 18, color: Colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: Colors.border },
  chipOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.size.sm, color: Colors.text },
  input: {
    minHeight: 80, padding: 12, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
    color: Colors.text, fontSize: Typography.size.base, textAlignVertical: 'top',
  },
  linkBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { color: Colors.primary, fontSize: Typography.size.base, fontWeight: '600' },
});
