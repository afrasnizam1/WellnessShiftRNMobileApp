/**
 * Choose a clinician and a time for a video assessment.
 * Only verified, listed clinicians appear. Clinicians covering the chosen areas come first.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { format, isSameDay } from 'date-fns';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Radius, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { Screen } from '../../navigation/screenNames';
import { AREA_BY_ID } from '../../data/triage/content';
import type { TriageAreaId } from '../../data/triage/types';
import { bookAppointment, getOpenSlots, listDirectory, type DirectoryProfile, type Slot } from '../../services/careAccess';
import DnaLoader from '../../components/ui/DnaLoader';

export default function CareFindClinicianScreen() {
  const navigation = useNavigation<any>();
  const params = (useRoute().params ?? {}) as { assessmentId?: string; areas?: TriageAreaId[] };
  const areas = params.areas ?? [];
  const [loading, setLoading] = useState(true);
  const [clinicians, setClinicians] = useState<DirectoryProfile[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [slots, setSlots] = useState<Record<string, Slot[] | undefined>>({});
  const [picked, setPicked] = useState<{ clinician: DirectoryProfile; slot: Slot } | null>(null);
  const [share, setShare] = useState(true);
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    listDirectory(areas)
      .then(setClinicians)
      .catch(() => setClinicians([]))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const expand = async (c: DirectoryProfile) => {
    setPicked(null);
    setOpen(open === c.clinicianId ? null : c.clinicianId);
    if (!slots[c.clinicianId]) {
      const s = await getOpenSlots(c.clinicianId).catch(() => []);
      setSlots((m) => ({ ...m, [c.clinicianId]: s }));
    }
  };

  const book = async () => {
    if (!picked) return;
    setBooking(true);
    try {
      const { appointmentId } = await bookAppointment({
        clinicianId: picked.clinician.clinicianId,
        slotId: picked.slot.id,
        assessmentId: params.assessmentId,
        shareAssessment: share && !!params.assessmentId,
      });
      navigation.replace(Screen.careAppointment, { appointmentId });
    } catch (e: any) {
      Alert.alert('Couldn’t book', e?.message?.replace(/^\[[^\]]+\]\s*/, '') ?? 'Please try another time.');
      setSlots((m) => ({ ...m, [picked.clinician.clinicianId]: undefined }));
      setPicked(null);
      setOpen(null);
    } finally {
      setBooking(false);
    }
  };

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Book a video assessment" subtitle="15 minutes with a registered clinician" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? <DnaLoader style={{ marginTop: 40 }} color={Colors.primary} /> : null}
        {!loading && !clinicians.length ? (
          <AppCard style={styles.card}>
            <Text style={styles.h2}>No clinicians are taking bookings yet</Text>
            <Text style={styles.body}>
              Your answers are saved. Please check back soon, or speak to your GP or NHS 111 if you need help sooner.
            </Text>
          </AppCard>
        ) : null}
        {clinicians.map((c) => {
          const covers = areas.filter((a) => c.areas?.includes(a));
          const list = slots[c.clinicianId];
          const isOpen = open === c.clinicianId;
          return (
            <AppCard key={c.clinicianId} style={styles.card}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => expand(c)} style={styles.clinRow}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{c.displayName.slice(0, 1)}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.h2}>{c.displayName}</Text>
                  <Text style={styles.small}>{c.profession} · {c.registrationBody} {c.registrationNumber}</Text>
                  {covers.length ? (
                    <Text style={[styles.small, { color: Colors.primary }]}>Helps with {covers.map((a) => AREA_BY_ID[a].label.toLowerCase()).join(', ')}</Text>
                  ) : null}
                </View>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={Colors.textSecondary} />
              </Pressable>
              {isOpen ? (
                <>
                  {c.bio ? <Text style={styles.body}>{c.bio}</Text> : null}
                  {!list ? <DnaLoader color={Colors.primary} /> : null}
                  {list && !list.length ? <Text style={styles.small}>No free times in the next 2 weeks.</Text> : null}
                  {list ? <SlotPicker slots={list} selected={picked?.slot.id} onPick={(slot) => setPicked({ clinician: c, slot })} /> : null}
                </>
              ) : null}
            </AppCard>
          );
        })}

        {picked ? (
          <AppCard style={StyleSheet.flatten([styles.card, { borderColor: Colors.primary, borderWidth: 1 }])}>
            <Text style={styles.h2}>{format(picked.slot.start, 'EEEE d MMMM, HH:mm')}</Text>
            <Text style={styles.body}>Video assessment with {picked.clinician.displayName}</Text>
            {params.assessmentId ? (
              <View style={styles.shareRow}>
                <Text style={[styles.body, { flex: 1 }]}>Share my questionnaire answers with {picked.clinician.displayName}</Text>
                <Switch value={share} onValueChange={setShare} accessibilityLabel="Share my questionnaire answers" />
              </View>
            ) : null}
            <Text style={styles.small}>
              {picked.clinician.displayName} is an independent clinician registered with the {picked.clinician.registrationBody}.
              They are responsible for your assessment and any advice or referral.
            </Text>
            <BrandButton label="Confirm booking" onPress={book} loading={booking} />
          </AppCard>
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

function SlotPicker({ slots, selected, onPick }: { slots: Slot[]; selected?: string; onPick: (s: Slot) => void }) {
  const days = useMemo(() => {
    const out: { day: Date; slots: Slot[] }[] = [];
    for (const s of slots) {
      const last = out[out.length - 1];
      if (last && isSameDay(last.day, s.start)) last.slots.push(s);
      else out.push({ day: s.start, slots: [s] });
    }
    return out;
  }, [slots]);
  return (
    <View style={{ gap: 10 }}>
      {days.map(({ day, slots: list }) => (
        <View key={day.toISOString()} style={{ gap: 6 }}>
          <Text style={styles.dayLabel}>{format(day, 'EEEE d MMM')}</Text>
          <View style={styles.chips}>
            {list.map((s) => {
              const on = s.id === selected;
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={format(s.start, 'EEEE d MMMM, HH:mm')}
                  onPress={() => onPick(s)}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: '#fff' }]}>{format(s.start, 'HH:mm')}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  card: { gap: Spacing.xs },
  h2: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  body: { fontSize: Typography.size.base, lineHeight: 22, color: Colors.text },
  small: { fontSize: Typography.size.sm, lineHeight: 18, color: Colors.textSecondary },
  clinRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.primary },
  dayLabel: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minWidth: 72, height: 44, borderRadius: 22, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.size.sm, fontWeight: '600', color: Colors.text },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
