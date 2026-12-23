// src/navigation/stacks/FitnessStackNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { FitnessStackParamList } from '../../types';
import FitnessHubScreen from '../../screens/fitness/FitnessHubScreen';
import FormCoachScreen from '../../screens/fitness/FormCoachScreen';
import FormCoachLiveScreen from '../../screens/fitness/FormCoachLiveScreen';
import ModuleDetailScreen from '../../screens/fitness/ModuleDetailScreen';
import BreathingExerciseScreen from '../../screens/fitness/BreathingExerciseScreen';
import MeditationTimerScreen from '../../screens/fitness/MeditationTimerScreen';
import BrainGameScreen from '../../screens/fitness/BrainGameScreen';
import CalculatorScreen from '../../screens/fitness/CalculatorScreen';
import HealthTrackerScreen from '../../screens/fitness/HealthTrackerScreen';
import AnatomyViewerScreen from '../../screens/fitness/AnatomyViewerScreen';
import HealthTopicScreen from '../../screens/fitness/HealthTopicScreen';
import VitaminsLearningScreen from '../../screens/fitness/VitaminsLearningScreen';
import NutritionBasicsLearningScreen from '../../screens/fitness/NutritionBasicsLearningScreen';
import LearningGuideDetailScreen from '../../screens/fitness/LearningGuideDetailScreen';
import LearningGuidesScreen from '../../screens/fitness/LearningGuidesScreen';
import LungHealthScreen from '../../screens/fitness/LungHealthScreen';
import TargetedTreatmentScreen from '../../screens/fitness/TargetedTreatmentScreen';
import MultipleMyelomaScreen from '../../screens/fitness/MultipleMyelomaScreen';
import GuidedProgramScreen from '../../screens/fitness/GuidedProgramScreen';
import MealPlannerScreen from '../../screens/fitness/MealPlannerScreen';
import HighProteinMealsScreen from '../../screens/fitness/HighProteinMealsScreen';
import ActivityDashboardScreen from '../../screens/home/ActivityDashboardScreen';
import StepsDetailScreen from '../../screens/home/StepsDetailScreen';
import OrganHealthNutritionScreen from '../../screens/fitness/OrganHealthNutritionScreen';
import FoodScanScreen from '../../screens/home/FoodScanScreen';
import BodyMetricsScreen from '../../screens/home/BodyMetricsScreen';
import HealthRecordsScreen from '../../screens/home/HealthRecordsScreen';
import WorkoutHubScreen from '../../screens/workout/WorkoutHubScreen';
import WorkoutDetailScreen from '../../screens/workout/WorkoutDetailScreen';
import WorkoutTrackerScreen from '../../screens/workout/WorkoutTrackerScreen';
import { Screen } from '../screenNames';
import { carePlanReturnListeners } from '../carePlanReturn';

const Stack = createNativeStackNavigator<FitnessStackParamList>();

export default function FitnessStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: true, gestureResponseDistance: { start: 80 } }}
      screenListeners={carePlanReturnListeners}
    >
      <Stack.Screen name={Screen.fitnessHub} component={FitnessHubScreen} />
      <Stack.Screen name={Screen.formCoach} component={FormCoachScreen} />
      <Stack.Screen
        name={Screen.formCoachLive}
        component={FormCoachLiveScreen}
        options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
      />
      <Stack.Screen name={Screen.moduleDetail} component={ModuleDetailScreen} />
      <Stack.Screen name={Screen.breathingExercise} component={BreathingExerciseScreen} />
      <Stack.Screen name={Screen.meditationTimer} component={MeditationTimerScreen} />
      <Stack.Screen name={Screen.brainGame} component={BrainGameScreen} />
      <Stack.Screen name={Screen.healthCalculator} component={CalculatorScreen} />
      <Stack.Screen name={Screen.healthTracker} component={HealthTrackerScreen} />
      <Stack.Screen name={Screen.anatomyViewer} component={AnatomyViewerScreen} />
      <Stack.Screen name={Screen.healthTopic} component={HealthTopicScreen} />
      <Stack.Screen name={Screen.vitaminsLearning} component={VitaminsLearningScreen} />
      <Stack.Screen name={Screen.nutritionBasics} component={NutritionBasicsLearningScreen} />
      <Stack.Screen name={Screen.learningGuide} component={LearningGuideDetailScreen} />
      <Stack.Screen name={Screen.learningGuides} component={LearningGuidesScreen} />
      <Stack.Screen name={Screen.lungHealth} component={LungHealthScreen} />
      <Stack.Screen name={Screen.targetedTreatment} component={TargetedTreatmentScreen} />
      <Stack.Screen name={Screen.multipleMyeloma} component={MultipleMyelomaScreen} />
      <Stack.Screen name={Screen.guidedProgram} component={GuidedProgramScreen} />
      <Stack.Screen name={Screen.mealPlanner} component={MealPlannerScreen} />
      <Stack.Screen name={Screen.highProteinMeals} component={HighProteinMealsScreen} />
      <Stack.Screen name={Screen.foodScan} component={FoodScanScreen} />
      <Stack.Screen name={Screen.workoutHub} component={WorkoutHubScreen} />
      <Stack.Screen name={Screen.workoutDetail} component={WorkoutDetailScreen} />
      <Stack.Screen name={Screen.workoutTracker} component={WorkoutTrackerScreen} />
      <Stack.Screen name={Screen.bodyMetrics} component={BodyMetricsScreen} />
      <Stack.Screen name={Screen.healthRecords} component={HealthRecordsScreen} />
      <Stack.Screen name={Screen.activityDashboard} component={ActivityDashboardScreen} />
      <Stack.Screen name={Screen.stepsDetail} component={StepsDetailScreen} />
      <Stack.Screen name={Screen.organHealthNutrition} component={OrganHealthNutritionScreen} />
    </Stack.Navigator>
  );
}
