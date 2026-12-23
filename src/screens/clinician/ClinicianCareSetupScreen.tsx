/**
 * Clinician booking profile + open times for video assessments.
 * A listing only shows to patients once an admin has checked the registration number.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { addDays, format, isSameDay, startOfDay } from 'date-fns';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Radius, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import { TRIAGE_AREAS } from '../../data/triage/content';
import type { TriageAreaId } from '../../data/triage/types';
import {
  addSlots, deleteOpenSlot, getMyDirectoryProfile, listMySlots, saveMyDirectoryProfile,
  type DirectoryProfile, type RegistrationBody, type Slot,
} from '../../services/careAccess';

const BODIES: RegistrationBody[] = ['HCPC', 'GMC', 'NMC', 'GPhC', 'BACP', 'UKCP', 'Other'];
const TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

export default function ClinicianCareSetupScreen() {
  const navigation = useNavigation<any>();
  const user = useAppStore((s) => s.user);
  const uid = user?.uid;
  const [p, setP] = useState<DirectoryProfile | null>(null);
  const [name, setName] = useState(user?.displayName ?? '');
  const [profession, setProfession] = useState('Physiotherapist');
  const [body, setBody] = useState<RegistrationBody>('HCPC');
  const [regNo, setRegNo] = useState('');
  const [bio, setBio] = useState('');
  const [areas, setAreas] = useState<TriageAreaId[]>([]);
  const [listed, setListed] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  const [slots, setSlots] = useState<Slot[]>([]);
  const [day, setDay] = useState(startOfDay(addDays(new Date(), 1)));
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('12:00');
  const [adding, setAdding] = useState(false);

  const reloadSlots = () => {
    if (uid) listMySlots(uid).then(setSlots).catch(() => {});
  };

  useEffect(() => {
    if (!uid) return;
    getMyDirectoryProfile(uid).then((d) => {
      if (!d) return;
      setP(d);
      setName(d.displayName);
      setProfession(d.profession);
      setBody(d.registrationBody);
      setRegNo(d.registrationNumber);
      setBio(d.bio);
      setAreas(d.areas ?? []);
      setListed(d.listed);
      setConfirmed(d.confirmedIndependent);
    });
    reloadSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const ready = name.trim() && profession.trim() && regNo.trim() && confirmed;

  const save = async () => {
    if (!uid || !ready) return;
    setSaving(true);
    try {
      await saveMyDirectoryProfile(uid, {
        displayName: name.trim(),
        profession: profession.trim(),
        registrationBody: body,
        registrationNumber: regNo.trim().toUpperCase(),
        bio: bio.trim(),
        areas,
        listed,
        confirmedIndependent: confirmed,
      });
      setP(await getMyDirectoryProfile(uid));
      Alert.alert('Saved', p?.verified ? 'Your listing is up to date.' : 'We’ll check your registration number. Your listing shows to patients once it’s verified.');
    } catch (e: any) {
      Alert.alert('Couldn’t save', e?.message ?? '');
    } finally {
      setSaving(false);
    }
  };

  const add = async () => {
    if (!uid) return;
    setAdding(true);
    try {
      const n = await addSlots(uid, day, from, to, 15);
      Alert.alert(n ? `Added ${n} times` : 'No times added', n ? undefined : 'Pick a later end time, or a time that hasn’t passed.');
      reloadSlots();
    } finally {
      setAdding(false);
    }
  };

  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => startOfDay(addDays(new Date(), i))), []);

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Booking profile" subtitle="Video assessments" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {p ? (
          <AppCard style={StyleSheet.flatten([styles.card, { backgroundColor: p.verified ? '#EEF7F1' : '#FFF1E6' }])}>
            <Text style={styles.body}>
              {p.verified ? (p.listed ? 'Verified · patients can book you.' : 'Verified · your listing is hidden.') : 'Waiting for registration check. Patients can’t see you yet.'}
            </Text>
          </AppCard>
        ) : null}

        <AppCard style={styles.card}>
          <Text style={styles.eyebrow}>YOUR LISTING</Text>
          <Field label="Name shown to patients" value={name} onChange={setName} />
          <Field label="Profession" value={profession} onChange={setProfession} placeholder="Physiotherapist" />
          <Text style={styles.label}>Registered with</Text>
          <View style={styles.chips}>
            {BODIES.map((b) => (
              <Pressable key={b} accessibilityRole="radio" accessibilityState={{ selected: body === b }} onPress={() => setBody(b)} style={[styles.chip, body === b && styles.chipOn]}>
                <Text style={[styles.chipText, body === b && { color: '#fff' }]}>{b}</Text>
              </Pressable>
            ))}
          </View>
          <Field label="Registration number" value={regNo} onChange={setRegNo} placeholder="e.g. PH123456" />
          <Field label="About you" value={bio} onChange={setBio} placeholder="Experience, what you help with" multiline />
          <Text style={styles.label}>Areas you assess</Text>
          <View style={styles.chips}>
            {TRIAGE_AREAS.map((a) => {
              const on = areas.includes(a.id);
              return (
                <Pressable
                  key={a.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => setAreas((x) => (on ? x.filter((y) => y !== a.id) : [...x, a.id]))}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: '#fff' }]}>{a.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.switchRow}>
            <Text style={[styles.body, { flex: 1 }]}>Show my listing to patients</Text>
            <Switch value={listed} onValueChange={setListed} accessibilityLabel="Show my listing to patients" />
          </View>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: confirmed }} onPress={() => setConfirmed((c) => !c)} style={styles.confirm}>
            <Ionicons name={confirmed ? 'checkbox' : 'square-outline'} size={22} color={confirmed ? Colors.primary : Colors.textSecondary} />
            <Text style={[styles.small, { flex: 1 }]}>
              I’m an independent practitioner. I hold current registration with the body above, my own professional
              indemnity insurance, and any CQC registration my practice needs. I’m responsible for the assessments,
              advice and referrals I give.
            </Text>
          </Pressable>
          <BrandButton label={p ? 'Save changes' : 'Save and send for checking'} onPress={save} disabled={!ready} loading={saving} />
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.eyebrow}>ADD OPEN TIMES</Text>
          <Text style={styles.small}>15-minute video assessments.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {days.map((d) => {
              const on = isSameDay(d, day);
              return (
                <Pressable key={d.toISOString()} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setDay(d)} style={[styles.dayChip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && { color: '#fff' }]}>{format(d, 'EEE')}</Text>
                  <Text style={[styles.dayNum, on && { color: '#fff' }]}>{format(d, 'd')}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <TimeRow label="From" value={from} onChange={setFrom} />
          <TimeRow label="Until" value={to} onChange={setTo} />
          <BrandButton label={`Add times on ${format(day, 'EEE d MMM')}`} onPress={add} loading={adding} disabled={!p} />
          {!p ? <Text style={styles.small}>Save your listing first.</Text> : null}
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.eyebrow}>YOUR NEXT TIMES</Text>
          {!slots.length ? <Text style={styles.small}>No open times yet.</Text> : null}
          {slots.slice(0, 60).map((s) => (
            <View key={s.id} style={styles.slotRow}>
              <Text style={[styles.body, { flex: 1 }]}>{format(s.start, 'EEE d MMM, HH:mm')}</Text>
              {s.status === 'booked' ? (
                <Text style={[styles.small, { color: Colors.primary, fontWeight: '700' }]}>Booked</Text>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${format(s.start, 'EEE d MMM HH:mm')}`}
                  onPress={() => {
                    if (uid) deleteOpenSlot(uid, s.id).then(reloadSlots);
                  }}
                  style={styles.remove}
                >
                  <Ionicons name="trash-outline" size={18} color={Colors.textSecondary} />
                </Pressable>
              )}
            </View>
          ))}
        </AppCard>
      </ScrollView>
    </AppScreen>
  );
}

function Field({ label, value, onChange, placeholder, multiline }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Colors.textTertiary}
        multiline={multiline}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
        accessibilityLabel={label}
      />
    </View>
  );
}

function TimeRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {TIMES.map((t) => (
          <Pressable key={t} accessibilityRole="radio" accessibilityState={{ selected: value === t }} onPress={() => onChange(t)} style={[styles.chip, value === t && styles.chipOn]}>
            <Text style={[styles.chipText, value === t && { color: '#fff' }]}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  card: { gap: Spacing.xs },
  eyebrow: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow },
  label: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 0.5, color: Colors.textSecondary, marginTop: 4 },
  body: { fontSize: Typography.size.base, lineHeight: 22, color: Colors.text },
  small: { fontSize: Typography.size.sm, lineHeight: 18, color: Colors.textSecondary },
  input: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, color: Colors.text, fontSize: Typography.size.base },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: Colors.border },
  chipOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.size.sm, color: Colors.text },
  dayChip: { width: 56, height: 60, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  confirm: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 6 },
  slotRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
