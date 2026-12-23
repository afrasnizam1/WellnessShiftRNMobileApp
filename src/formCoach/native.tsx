import React from 'react';
import { NativeModules, Platform, UIManager, requireNativeComponent, type ViewStyle } from 'react-native';
import type { Pose } from './types';

type NativeProps = {
  style?: ViewStyle;
  active: boolean;
  cameraPosition: 'front' | 'back';
  onPose?: (e: { nativeEvent: Pose & { width: number; height: number } }) => void;
  onCameraError?: (e: { nativeEvent: { code: string; message: string } }) => void;
};

/** iOS only for now (Apple Vision body tracking). */
export const FORM_COACH_SUPPORTED =
  Platform.OS === 'ios' && !!UIManager.getViewManagerConfig?.('PoseCameraView');

const NativePoseCamera = FORM_COACH_SUPPORTED ? requireNativeComponent<NativeProps>('PoseCameraView') : null;

export function PoseCamera(props: NativeProps) {
  if (!NativePoseCamera) return null;
  return <NativePoseCamera {...props} />;
}

const Speech = NativeModules.FormCoachSpeech as { speak?: (t: string) => void; stop?: () => void } | undefined;

export function speak(text: string) {
  try {
    Speech?.speak?.(text);
  } catch {
    // speech is a nice-to-have
  }
}

export function stopSpeaking() {
  try {
    Speech?.stop?.();
  } catch {
    // ignore
  }
}
