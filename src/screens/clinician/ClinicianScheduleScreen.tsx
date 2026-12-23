/**
 * Clinician schedule: real video assessments booked by patients (replaces the old sample data),
 * plus the way into the booking profile and open times.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { format, isSameDay } from 'date-fns';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, ScreenHeader } from '../../components/ui';
import { Colors, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { Screen } from '../../navigation/screenNames';
import { useAppStore } from '../../store';
import { getMyDirectoryProfile, watchAppointments, type Appointment, type DirectoryProfile } from '../../services/careAccess';

export default function ClinicianScheduleScreen() {
  const navigation = useNavigation<any>();
  const uid = useAppStore((s) => s.user?.uid);
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [profile, setProfile] = useState<DirectoryProfile | null | undefined>(undefined);

  useEffect(() => (uid ? watchAppointments(uid, 'clinician', setItems) : undefined), [uid]);
  useEffect(() => {
    if (!uid) return;
    const unsub = navigation.addListener('focus', () => getMyDirectoryProfile(uid).then(setProfile).catch(() => setProfile(null)));
    getMyDirectoryProfile(uid).then(setProfile).catch(() => setProfile(null));
    return unsub;
  }, [uid, navigation]);

  const now = Date.now();
  const upcoming = (items ?? []).filter((a) => a.status === 'booked' && a.end.getTime() > now - 60 * 60000).reverse();
  const needsWriteUp = (items ?? []).filter((a) => a.status === 'booked' && a.end.getTime() <= now - 60 * 60000);
  const done = (items ?? []).filter((a) => a.status !== 'booked');

  const status =
    profile === undefined ? ''
      : !profile ? 'Set up your booking profile to take video assessments'
        : !profile.listed ? 'Your listing is hidden'
          : !profile.verified ? 'Waiting for registration check'
            : 'Taking bookings';

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Schedule" subtitle="Video assessments" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate(Screen.clinicianCareSetup)}>
          <AppCard style={styles.row}>
            <Ionicons name="calendar-outline" size={22} color={Colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Booking profile & open times</Text>
              <Text style={styles.small}>{status}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
          </AppCard>
        </Pressable>

        <Section title="Upcoming" items={upcoming} empty="No upcoming video assessments." nav={navigation} />
        {needsWriteUp.length ? <Section title="Waiting for your write-up" items={needsWriteUp} nav={navigation} /> : null}
        {done.length ? <Section title="Past" items={done} nav={navigation} /> : null}
      </ScrollView>
    </AppScreen>
  );
}

function Section({ title, items, empty, nav }: { title: string; items: Appointment[]; empty?: string; nav: any }) {
  return (
    <>
      <Text style={styles.section}>{title}</Text>
      {!items.length && empty ? <Text style={styles.small}>{empty}</Text> : null}
      {items.map((a, i) => {
        const showDay = i === 0 || !isSameDay(items[i - 1].start, a.start);
        const flags = a.assessment?.result.triggered.filter((t) => t.level !== 'flag').length ?? 0;
        return (
          <View key={a.id} style={{ gap: 6 }}>
            {showDay ? <Text style={styles.day}>{format(a.start, 'EEEE d MMMM')}</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => nav.navigate(Screen.careAppointment, { appointmentId: a.id })}>
              <AppCard style={styles.row}>
                <Text style={styles.time}>{format(a.start, 'HH:mm')}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{a.patientName}</Text>
                  <Text style={styles.small}>
                    {a.status === 'cancelled' ? 'Cancelled' : a.status === 'completed' ? 'Written up' : a.assessment ? 'Questionnaire shared' : 'No questionnaire'}
                    {flags ? ` · ${flags} warning sign${flags > 1 ? 's' : ''}` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
              </AppCard>
            </Pressable>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  section: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow, marginTop: 8 },
  day: { fontSize: Typography.size.sm, fontWeight: '700', color: Colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  time: { width: 52, fontSize: Typography.size.base, fontWeight: '700', color: Colors.primary, fontVariant: ['tabular-nums'] },
  title: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  small: { fontSize: Typography.size.sm, color: Colors.textSecondary, lineHeight: 18 },
});
