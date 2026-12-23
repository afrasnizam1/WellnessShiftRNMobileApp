/**
 * A patient's video assessments: upcoming first, then past (with summaries and referral letters).
 * Also the entry point to a new assessment.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { format } from 'date-fns';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { Screen } from '../../navigation/screenNames';
import { useAppStore } from '../../store';
import { watchAppointments, type Appointment } from '../../services/careAccess';

export default function CareAppointmentsScreen() {
  const navigation = useNavigation<any>();
  const uid = useAppStore((s) => s.user?.uid);
  const [items, setItems] = useState<Appointment[] | null>(null);

  useEffect(() => (uid ? watchAppointments(uid, 'patient', setItems) : undefined), [uid]);

  const now = Date.now();
  const upcoming = (items ?? []).filter((a) => a.status === 'booked' && a.end.getTime() > now - 60 * 60000).reverse();
  const past = (items ?? []).filter((a) => !upcoming.includes(a));

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Video assessments" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <BrandButton label="Start a new assessment" onPress={() => navigation.navigate(Screen.careAssessment)} />
        {upcoming.length ? <Text style={styles.section}>Upcoming</Text> : null}
        {upcoming.map((a) => <Row key={a.id} a={a} onPress={() => navigation.navigate(Screen.careAppointment, { appointmentId: a.id })} />)}
        {past.length ? <Text style={styles.section}>Past</Text> : null}
        {past.map((a) => <Row key={a.id} a={a} onPress={() => navigation.navigate(Screen.careAppointment, { appointmentId: a.id })} />)}
        {items && !items.length ? (
          <Text style={styles.small}>You haven’t booked a video assessment yet.</Text>
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

function Row({ a, onPress }: { a: Appointment; onPress: () => void }) {
  const status =
    a.status === 'cancelled' ? 'Cancelled'
      : a.status === 'completed' ? (a.outcome?.referral ? 'Referral letter ready' : 'Summary ready')
        : 'Booked';
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <AppCard style={styles.row}>
        <Ionicons name="videocam-outline" size={22} color={Colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{format(a.start, 'EEE d MMM, HH:mm')}</Text>
          <Text style={styles.small}>{a.clinicianName} · {status}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
      </AppCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  section: { fontSize: Typography.size.xs, fontWeight: '700', letterSpacing: 1, color: Colors.eyebrow, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: Typography.size.base, fontWeight: '700', color: Colors.text },
  small: { fontSize: Typography.size.sm, color: Colors.textSecondary },
});
