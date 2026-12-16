import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Colors, Typography, Spacing, Radius } from '../../theme';
import AnimatedPressable from './AnimatedPressable';

type Props = {
  title: string;
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export default function SectionHeader({ title, icon, actionLabel, onAction }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        {/* Clean header: just the title (icons kept as an optional prop for callers, not drawn). */}
        <Text style={styles.title}>{title}</Text>
      </View>
      {actionLabel && onAction ? (
        <AnimatedPressable style={styles.action} onPress={onAction} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={15} color={Colors.primary} />
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 22,
  },
  left: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  title: {
    fontSize: Typography.size.lg,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  titleWithIcon: { marginLeft: Spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionText: { fontSize: Typography.size.base, color: Colors.primary, fontWeight: '600' },
});
