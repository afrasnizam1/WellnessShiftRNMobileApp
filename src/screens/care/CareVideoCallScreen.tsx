/**
 * The video call itself: a private Daily room shown in a web view (camera + mic), so no extra
 * native video SDK is needed. The room and a personal token come from the joinCareVideoCall
 * Cloud Function, which only answers the two people on the appointment, inside the join window.
 */
import React, { useEffect, useState } from 'react';
import { Alert, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Spacing, Typography } from '../../theme';
import { joinVideoCall } from '../../services/careAccess';
import DnaLoader from '../../components/ui/DnaLoader';

async function askAndroidPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const res = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.CAMERA,
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  ]);
  return Object.values(res).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
}

export default function CareVideoCallScreen() {
  const navigation = useNavigation<any>();
  const { appointmentId } = useRoute().params as { appointmentId: string };
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!(await askAndroidPermissions())) throw new Error('Camera and microphone access are needed for the call.');
        const { url, token } = await joinVideoCall(appointmentId);
        if (alive) setUri(`${url}?t=${encodeURIComponent(token)}`);
      } catch (e: any) {
        if (alive) setError(e?.message?.replace(/^\[[^\]]+\]\s*/, '') ?? 'Couldn’t start the call.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [appointmentId]);

  const leave = () =>
    Alert.alert('Leave the call?', undefined, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => navigation.goBack() },
    ]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.bar}>
        <Text style={styles.title}>Video assessment</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Leave the call" onPress={leave} style={styles.leave}>
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>
      {error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : !uri ? (
        <View style={styles.center}><DnaLoader color="#fff" /></View>
      ) : (
        <WebView
          source={{ uri }}
          style={{ flex: 1, backgroundColor: '#000' }}
          originWhitelist={['https://*']}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grant"
          javaScriptEnabled
          domStorageEnabled
          onShouldStartLoadWithRequest={(r) => r.url.startsWith('about:') || (r.url.startsWith('https://') && r.url.includes('.daily.co'))}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0C16' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, height: 52 },
  title: { color: '#fff', fontSize: Typography.size.md, fontWeight: '700' },
  leave: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  error: { color: '#fff', fontSize: Typography.size.base, textAlign: 'center', lineHeight: 22 },
});
