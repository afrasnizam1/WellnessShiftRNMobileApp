/**
 * "What your clinician can see" — plain list of what a linked clinician can and can't access.
 * Lists match the Firestore security rules (see content/careValue.ts).
 */
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import AppScreen from '../../components/common/AppScreen';
import { ScreenHeader } from '../../components/ui';
import { Colors, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { CLINICIAN_CAN_SEE, CLINICIAN_CANNOT_SEE } from '../../content/careValue';

export default function ClinicianSharingScreen() {
  const navigation = useNavigation<any>();
  return (
    <AppScreen>
      <ScreenHeader title="What your clinician can see" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>
          Only clinicians you link with an invite code can see anything, and only while you stay
          connected. You can disconnect at any time from My Care.
        </Text>

        <List
          title="They can see"
          icon="checkmark-circle"
          color={Colors.success}
          items={CLINICIAN_CAN_SEE}
        />
        <List
          title="They can't see"
          icon="close-circle"
          color={Colors.textTertiary}
          items={CLINICIAN_CANNOT_SEE}
        />

        <Text style={styles.note}>
          Wellness Shift supports your care between visits. It doesn't replace your clinician's advice,
          and it isn't monitored for emergencies. If you need urgent help, call 999 or NHS 111.
        </Text>
      </ScrollView>
    </AppScreen>
  );
}

function List({
  title,
  icon,
  color,
  items,
}: {
  title: string;
  icon: string;
  color: string;
  items: readonly string[];
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {items.map((item) => (
        <View key={item} style={styles.row}>
          <Ionicons name={icon} size={18} color={color} style={styles.rowIcon} />
          <Text style={styles.rowText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.base, gap: 14, paddingBottom: tabBarScrollPadding },
  intro: { fontSize: 15, color: Colors.textSecondary, lineHeight: 21 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  cardTitle: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowIcon: { marginTop: 1 },
  rowText: { flex: 1, fontSize: 15, color: Colors.text, lineHeight: 21 },
  note: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
});
