import React, { useContext } from 'react';
import { View, StatusBar, StyleSheet, type StatusBarStyle, type ViewStyle } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { Colors, Gradients } from '../../theme';
import { useSurfaceTone } from '../../theme/surfaceTone';

const MESH_START = { x: 0, y: 0 };
const MESH_END = { x: 1, y: 1 };
const MESH_COLORS = [...Gradients.mesh];

type Props = {
  children: React.ReactNode;
  edges?: Edge[];
  statusBarStyle?: StatusBarStyle;
  backgroundColor?: string;
  mesh?: boolean;
  style?: ViewStyle;
};

/** Full-bleed screen shell with optional soft gradient mesh background. */
export default function AppScreen({
  children,
  edges,
  statusBarStyle = 'dark-content',
  backgroundColor = Colors.background,
  mesh = true,
  style,
}: Props) {
  // On a dark app-wide design (Starlight) the status bar must be light.
  const tone = useSurfaceTone();
  // Screens shown with the floating tab bar get their bottom room from the tab scene.
  // Every other screen (sign-in, onboarding, pushed details, modals) must keep its
  // bottom buttons clear of the iPhone home indicator / Android navigation bar.
  const insideTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const safeEdges: Edge[] = edges ?? (insideTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']);
  return (
    <View style={[styles.root, { backgroundColor: mesh ? Colors.background : backgroundColor }, style]}>
      <StatusBar barStyle={tone === 'dark' ? 'light-content' : statusBarStyle} backgroundColor="transparent" translucent />
      {mesh && (
        <LinearGradient
          colors={MESH_COLORS}
          start={MESH_START}
          end={MESH_END}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <SafeAreaView style={styles.safe} edges={safeEdges}>
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
});
