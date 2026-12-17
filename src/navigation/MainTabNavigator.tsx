// src/navigation/MainTabNavigator.tsx
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute, StackActions } from '@react-navigation/native';
import { Platform, StyleSheet, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { MainTabParamList } from '../types';
import { Colors, Typography, Shadow, TAB_ICONS, TabBarMetrics, useTabBarLayout, type IoniconName } from '../theme';
import { useAppStore } from '../store';

import CarePlanArrivalNotice from '../components/home/CarePlanArrivalNotice';
import HomeStackNavigator from './stacks/HomeStackNavigator';
import FitnessStackNavigator from './stacks/FitnessStackNavigator';
import AIInsightsStackNavigator from './stacks/AIInsightsStackNavigator';
import AnalyticsStackNavigator from './stacks/AnalyticsStackNavigator';
import MoreStackNavigator from './stacks/MoreStackNavigator';
import MyCareStackNavigator from './stacks/MyCareStackNavigator';
import { useHomeLook } from '../screens/home/homeLook';
import { Screen } from './screenNames';

const AI_INSIGHTS_HIDE_TAB: ReadonlySet<string> = new Set([Screen.aiHealthCoach, Screen.insightDetail]);

const Tab = createBottomTabNavigator<MainTabParamList>();

type TabIconName = IoniconName;

const TAB_ICON_MAP: Record<keyof MainTabParamList, { active: TabIconName; inactive: TabIconName }> = {
  [Screen.tabHome]: TAB_ICONS.home,
  [Screen.tabFitness]: TAB_ICONS.fitness,
  [Screen.tabAiInsights]: TAB_ICONS.insights,
  [Screen.tabAnalytics]: TAB_ICONS.analytics,
  [Screen.tabMore]: TAB_ICONS.more,
  [Screen.tabMyCare]: TAB_ICONS.myCare,
};

function TabIcon({
  focused,
  name,
  color,
  showDot,
}: {
  focused: boolean;
  name: TabIconName;
  color: string;
  showDot?: boolean;
}) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Ionicons name={name} size={focused ? 24 : 22} color={color} />
      {showDot ? <View style={styles.notifDot} /> : null}
    </View>
  );
}

export function MainTabNavigator() {
  const hasClinician = useAppStore((s) => !!s.user?.clinicianId);
  const hasUnseenCarePlan = useAppStore((s) => s.hasUnseenCarePlan);
  const homeLook = useHomeLook();
  // Lift the floating bar above the Android nav bar / iPhone home indicator on every device.
  const tabLayout = useTabBarLayout();
  const tabBar = [styles.tabBar, { bottom: tabLayout.bottom }];
  const sceneWithTab = [styles.scene, styles.sceneWithTab, { paddingBottom: tabLayout.contentInset }];

  return (
    <View style={styles.root}>
    {/* Hidden on Home (the plan is in the page) and on pushed screens. */}
    <CarePlanArrivalNotice />
    <Tab.Navigator
      // Keep visited tabs attached (hidden + frozen) so switching back never flashes an empty frame.
      detachInactiveScreens={false}
      backBehavior="history"
      // Tapping a tab always opens that tab's first page, not wherever you left it.
      screenListeners={({ navigation, route }) => ({
        tabPress: () => {
          const tab = navigation.getState().routes.find((r: { key: string }) => r.key === route.key);
          const nested = tab?.state as { key?: string; index?: number } | undefined;
          if (nested?.key && (nested.index ?? 0) > 0) {
            navigation.dispatch({ ...StackActions.popToTop(), target: nested.key });
          }
        },
      })}
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneContainerStyle: sceneWithTab,
        tabBarStyle: tabBar,
        tabBarActiveTintColor: Colors.tabActive,
        tabBarInactiveTintColor: Colors.tabInactive,
        tabBarShowLabel: true,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused, color }) => {
          const icons = TAB_ICON_MAP[route.name];
          const name = focused ? icons.active : icons.inactive;
          return (
            <TabIcon
              focused={focused}
              name={name}
              color={color}
              showDot={route.name === Screen.tabMyCare && hasUnseenCarePlan}
            />
          );
        },
      })}
    >
      <Tab.Screen
        name={Screen.tabHome}
        component={HomeStackNavigator}
        options={({ route }) => {
          // Home design #5 (Midnight glass): a dark tab bar while the Home page itself is showing.
          const inner = getFocusedRouteNameFromRoute(route) ?? Screen.homeDashboard;
          const dark = homeLook === 'glass' && inner === Screen.homeDashboard;
          return {
            tabBarLabel: 'Home',
            tabBarAccessibilityLabel: 'Home tab',
            ...(dark ? { tabBarStyle: [...tabBar, styles.tabBarDark], tabBarInactiveTintColor: '#9AA1AE' } : null),
          };
        }}
      />
      <Tab.Screen
        name={Screen.tabFitness}
        component={FitnessStackNavigator}
        options={{ tabBarLabel: 'Fitness', tabBarAccessibilityLabel: 'Fitness tab' }}
      />
      <Tab.Screen
        name={Screen.tabAiInsights}
        component={AIInsightsStackNavigator}
        options={({ route }) => {
          const focused = getFocusedRouteNameFromRoute(route) ?? Screen.aiInsightsFeed;
          const hideTab = AI_INSIGHTS_HIDE_TAB.has(focused);
          return {
            tabBarLabel: 'Coach',
            tabBarAccessibilityLabel: 'Wellness Coach tab',
            // Floating tab bar overlays chat/detail input — hide on those screens
            tabBarStyle: hideTab ? { display: 'none' } : tabBar,
            sceneContainerStyle: hideTab ? styles.scene : sceneWithTab,
          };
        }}
      />
      <Tab.Screen
        name={Screen.tabAnalytics}
        component={AnalyticsStackNavigator}
        options={{ tabBarLabel: 'Analytics', tabBarAccessibilityLabel: 'Analytics tab' }}
      />
      <Tab.Screen
        name={Screen.tabMore}
        component={MoreStackNavigator}
        options={{ tabBarLabel: 'More', tabBarAccessibilityLabel: 'More tab' }}
      />
      {hasClinician && (
        <Tab.Screen
          name={Screen.tabMyCare}
          component={MyCareStackNavigator}
          options={{ tabBarLabel: 'My Care', tabBarAccessibilityLabel: 'My Care tab' }}
        />
      )}
    </Tab.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scene: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  sceneWithTab: {
    paddingBottom: TabBarMetrics.contentInset,
  },
  tabBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: TabBarMetrics.bottom,
    height: TabBarMetrics.height,
    paddingBottom: Platform.OS === 'ios' ? 8 : 6,
    paddingTop: 8,
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.92)' : Colors.surface,
    borderTopWidth: 0,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassBorder,
    ...Shadow.lg,
    elevation: 12,
  },
  tabBarDark: {
    backgroundColor: 'rgba(24,26,38,0.94)',
    borderColor: 'rgba(255,255,255,0.08)',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: -0.1,
  },
  iconWrap: {
    width: 40,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  iconWrapActive: {
    backgroundColor: Colors.primaryLight,
  },
  notifDot: {
    position: 'absolute',
    top: 2,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
    borderWidth: 1.5,
    borderColor: Colors.white,
  },
});
