/**
 * Admin only: check clinicians' registration numbers on the official register, then mark the
 * listing verified so patients can book them. Firestore rules only let admin accounts change
 * `verified`.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import firestore from '@react-native-firebase/firestore';
import AppScreen from '../../components/common/AppScreen';
import { AppCard, BrandButton, ScreenHeader } from '../../components/ui';
import { Colors, Spacing, Typography, tabBarScrollPadding } from '../../theme';
import { useAppStore } from '../../store';
import type { DirectoryProfile } from '../../services/careAccess';

const REGISTERS: Record<string, string> = {
  HCPC: 'https://www.hcpc-uk.org/check-the-register/',
  GMC: 'https://www.gmc-uk.org/registration-and-licensing/the-medical-register',
  NMC: 'https://www.nmc.org.uk/registration/search-the-register/',
  GPhC: 'https://www.pharmacyregulation.org/registers',
  BACP: 'https://www.bacp.co.uk/search/Register',
  UKCP: 'https://www.psychotherapy.org.uk/find-a-therapist/',
};

export default function AdminClinicianVerificationScreen() {
  const navigation = useNavigation<any>();
  const email = useAppStore((s) => s.user?.email);
  const [items, setItems] = useState<DirectoryProfile[]>([]);

  const load = useCallback(async () => {
    const snap = await firestore().collection('clinicianDirectory').limit(100).get();
    setItems(snap.docs.map((d) => ({ ...(d.data() as DirectoryProfile), clinicianId: d.id })).sort((a, b) => Number(a.verified) - Number(b.verified)));
  }, []);
  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const setVerified = async (p: DirectoryProfile, verified: boolean) => {
    try {
      await firestore().collection('clinicianDirectory').doc(p.clinicianId).update({
        verified,
        verifiedAt: new Date().toISOString(),
        verifiedBy: email ?? 'admin',
      });
      load();
    } catch (e: any) {
      Alert.alert('Couldn’t update', e?.message ?? '');
    }
  };

  return (
    <AppScreen>
      <View style={styles.header}>
        <ScreenHeader title="Verify clinicians" subtitle="Admin" onBack={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {!items.length ? <Text style={styles.small}>No clinician listings yet.</Text> : null}
        {items.map((p) => (
          <AppCard key={p.clinicianId} style={styles.card}>
            <Text style={styles.title}>{p.displayName}</Text>
            <Text style={styles.body}>{p.profession} · {p.registrationBody} {p.registrationNumber}</Text>
            <Text style={styles.small}>
              {p.verified ? 'Verified' : 'Not verified'} · {p.listed ? 'listed' : 'hidden'} · {p.confirmedIndependent ? 'declaration signed' : 'no declaration'}
            </Text>
            {REGISTERS[p.registrationBody] ? (
              <BrandButton label={`Check the ${p.registrationBody} register`} variant="outline" onPress={() => Linking.openURL(REGISTERS[p.registrationBody])} />
            ) : null}
            <BrandButton
              label={p.verified ? 'Remove verification' : 'Mark as verified'}
              variant={p.verified ? 'outline' : 'brand'}
              onPress={() => setVerified(p, !p.verified)}
            />
          </AppCard>
        ))}
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.md },
  content: { padding: Spacing.md, paddingBottom: tabBarScrollPadding, gap: Spacing.sm },
  card: { gap: Spacing.xs },
  title: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  body: { fontSize: Typography.size.base, color: Colors.text },
  small: { fontSize: Typography.size.sm, color: Colors.textSecondary },
});
