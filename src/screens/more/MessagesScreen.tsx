// src/screens/more/MessagesScreen.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Colors, Typography, Spacing, Radius, Shadow, TabBarMetrics, useTabBarLayout } from '../../theme';
import { useAppStore } from '../../store';
import { isMessageThreadOpen, messageService } from '../../services/firebase';
import { clinicianService } from '../../services/clinicianService';
import { format } from 'date-fns';
import type { Message, MessageThread } from '../../types';
import AppScreen from '../../components/common/AppScreen';
import EmojiIcon from '../../components/ui/EmojiIcon';
import DnaLoader from '../../components/ui/DnaLoader';

interface ClinicianInfo {
  clinicianId: string;
  clinicianName: string;
  specialty?: string;
}

export default function MessagesScreen() {
  // The composer must sit above the floating tab bar, wherever that bar is on this phone.
  const tabLayout = useTabBarLayout();
  const composerBottom = { paddingBottom: tabLayout.top + Spacing.sm };
  const navigation = useNavigation<any>();
  const { user, carePlan } = useAppStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [thread, setThread] = useState<MessageThread | null>(null);
  const [input, setInput] = useState('');
  const [clinician, setClinician] = useState<ClinicianInfo | null>(null);
  const [loadingClinician, setLoadingClinician] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const open =
    thread?.status !== 'closed' &&
    (isMessageThreadOpen(thread) || messages.length > 0);

  useEffect(() => {
    if (!user) return;
    if (carePlan) {
      setClinician({
        clinicianId: carePlan.clinicianId,
        clinicianName: carePlan.clinicianName,
        specialty: carePlan.specialty,
      });
      setLoadingClinician(false);
      return;
    }
    setLoadingClinician(true);
    clinicianService.getPatientClinicianInfo(user.uid).then((info) => {
      setClinician(info);
      setLoadingClinician(false);
    });
  }, [user, carePlan]);

  useEffect(() => {
    if (!user || !clinician) return;
    const unsubMsgs = messageService.watchMessages(user.uid, clinician.clinicianId, (msgs) => {
      setMessages(msgs);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    });
    const unsubThread = messageService.watchThread(user.uid, clinician.clinicianId, setThread);
    return () => {
      unsubMsgs();
      unsubThread();
    };
  }, [user, clinician]);

  useFocusEffect(
    useCallback(() => {
      if (!user || !clinician || !open) return;
      messageService.markMessagesRead(user.uid, clinician.clinicianId, user.uid).catch(() => {});
    }, [user, clinician, open])
  );

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || !user || !clinician || sending || !open) return;
    setInput('');
    setSending(true);
    try {
      await messageService.sendMessage(user.uid, clinician.clinicianId, {
        senderId: user.uid,
        senderName: user.displayName,
        receiverId: clinician.clinicianId,
        content: text,
        timestamp: new Date().toISOString(),
        isRead: false,
      });
    } catch (error) {
      Alert.alert(
        'Message not sent',
        error instanceof Error ? error.message : 'Please wait for your clinician to start the conversation.',
      );
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  if (loadingClinician) {
    return (
      <AppScreen style={[styles.safe, styles.centered]}>
        <DnaLoader size="large" color={Colors.primary} />
      </AppScreen>
    );
  }

  if (!clinician) {
    return (
      <AppScreen style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Messages</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyState}>
          <EmojiIcon emoji="💬" size={72} style={styles.emptyEmoji} />
          <Text style={styles.emptyTitle}>No clinician connected</Text>
          <Text style={styles.emptySub}>Connect with a clinician to receive messages.</Text>
        </View>
      </AppScreen>
    );
  }

  const emptyCopy = open
    ? 'Your clinician started this conversation. Reply below.'
    : thread?.status === 'closed'
      ? 'This conversation has ended. Your clinician can start a new one when needed.'
      : 'Waiting for your clinician to start a conversation. Only they can open the chat.';

  return (
    <AppScreen style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{clinician.clinicianName}</Text>
          <Text style={styles.headerSub}>
            {open
              ? (clinician.specialty ?? 'Conversation open')
              : thread?.status === 'closed'
                ? 'Conversation ended'
                : 'Waiting for clinician'}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>{emptyCopy}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMe = item.senderId === user?.uid;
            return (
              <View style={[styles.messageRow, isMe && styles.messageRowMe]}>
                <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
                  {!isMe && <Text style={styles.senderName}>{item.senderName}</Text>}
                  <Text style={[styles.messageText, isMe && styles.messageTextMe]}>{item.content}</Text>
                  <Text style={[styles.messageTime, isMe && styles.messageTimeMe]}>
                    {format(new Date(item.timestamp), 'HH:mm')}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {open ? (
          <View style={[styles.inputBar, composerBottom]}>
            <TextInput
              style={styles.input}
              placeholder="Reply to your clinician…"
              placeholderTextColor={Colors.textTertiary}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
              editable={!sending}
            />
            <TouchableOpacity accessibilityRole="button"
              style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!input.trim() || sending}
            >
              {sending ? (
                <DnaLoader color={Colors.white} size="small" />
              ) : (
                <Text style={styles.sendBtnText}>↑</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.waitingBar, composerBottom]}>
            <Text style={styles.waitingText}>{emptyCopy}</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  centered: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  backBtn: { width: 40 },
  backText: { fontSize: 32, color: Colors.primary, lineHeight: 38 },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: Typography.size.md, fontWeight: '700', color: Colors.text },
  headerSub: { fontSize: Typography.size.xs, color: Colors.textSecondary },
  messagesList: { padding: Spacing.base, gap: Spacing.sm, paddingBottom: Spacing.xl },
  messageRow: { flexDirection: 'row' },
  messageRowMe: { flexDirection: 'row-reverse' },
  bubble: { maxWidth: '78%', borderRadius: Radius.lg, padding: Spacing.md, gap: 2 },
  bubbleThem: { backgroundColor: Colors.white, borderBottomLeftRadius: 4, ...Shadow.sm },
  bubbleMe: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  senderName: { fontSize: Typography.size.xs, fontWeight: '700', color: Colors.primary, marginBottom: 2 },
  messageText: { fontSize: Typography.size.sm, color: Colors.text, lineHeight: 20 },
  messageTextMe: { color: Colors.white },
  messageTime: { fontSize: 10, color: Colors.textTertiary, alignSelf: 'flex-end', marginTop: 2 },
  messageTimeMe: { color: 'rgba(255,255,255,0.6)' },
  emptyChat: { alignItems: 'center', paddingTop: Spacing['3xl'], paddingHorizontal: Spacing.lg },
  emptyChatText: { fontSize: Typography.size.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    // Keep composer above the floating tab bar
    paddingBottom: Math.max(TabBarMetrics.contentInset - TabBarMetrics.height + Spacing.md, Spacing.lg),
    backgroundColor: Colors.white, borderTopWidth: 1, borderTopColor: Colors.border,
  },
  input: {
    flex: 1, borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.xl, paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm, fontSize: Typography.size.base,
    color: Colors.text, maxHeight: 100, backgroundColor: Colors.surfaceSecondary,
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: Colors.border },
  sendBtnText: { color: Colors.white, fontSize: 18, fontWeight: '700' },
  waitingBar: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.lg,
    paddingBottom: Math.max(TabBarMetrics.contentInset - TabBarMetrics.height + Spacing.md, Spacing.lg),
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  waitingText: {
    fontSize: Typography.size.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  emptyEmoji: { marginBottom: 8 },
  emptyTitle: { fontSize: Typography.size.xl, fontWeight: '700', color: Colors.text },
  emptySub: { fontSize: Typography.size.sm, color: Colors.textSecondary, textAlign: 'center' },
});
