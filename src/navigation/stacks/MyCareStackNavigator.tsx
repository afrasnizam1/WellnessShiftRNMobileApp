// src/navigation/stacks/MyCareStackNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { MyCareStackParamList } from '../../types';
import MyCareHubScreen from '../../screens/more/MyCareHubScreen';
import SymptomAssessmentScreen from '../../screens/care/SymptomAssessmentScreen';
import CareFindClinicianScreen from '../../screens/care/CareFindClinicianScreen';
import CareAppointmentsScreen from '../../screens/care/CareAppointmentsScreen';
import CareAppointmentScreen from '../../screens/care/CareAppointmentScreen';
import CareVideoCallScreen from '../../screens/care/CareVideoCallScreen';
import AdminClinicianVerificationScreen from '../../screens/care/AdminClinicianVerificationScreen';
import ConnectClinicianScreen from '../../screens/more/ConnectClinicianScreen';
import ClinicianSharingScreen from '../../screens/more/ClinicianSharingScreen';
import CarePlanScreen from '../../screens/more/CarePlanScreen';
import MessagesScreen from '../../screens/more/MessagesScreen';
import ProgramsScreen from '../../screens/more/ProgramsScreen';
import ProgramDetailScreen from '../../screens/more/ProgramDetailScreen';
import ScanCustomPlanScreen from '../../screens/more/ScanCustomPlanScreen';
import HealthRecordsScreen from '../../screens/home/HealthRecordsScreen';
import PaywallScreen from '../../screens/auth/PaywallScreen';
import { Screen } from '../screenNames';

const Stack = createNativeStackNavigator<MyCareStackParamList>();

export default function MyCareStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: true, gestureResponseDistance: { start: 80 } }}>
      <Stack.Screen name={Screen.myCare} component={MyCareHubScreen} />
      <Stack.Screen name={Screen.connectClinician} component={ConnectClinicianScreen} />
      <Stack.Screen name={Screen.clinicianSharing} component={ClinicianSharingScreen} />
      <Stack.Screen name={Screen.carePlan} component={CarePlanScreen} />
      <Stack.Screen name={Screen.messages} component={MessagesScreen} />
      <Stack.Screen name={Screen.programs} component={ProgramsScreen} />
      <Stack.Screen name={Screen.programDetail} component={ProgramDetailScreen} />
      <Stack.Screen name={Screen.scanCustomPlan} component={ScanCustomPlanScreen} />
      <Stack.Screen name={Screen.healthRecords} component={HealthRecordsScreen} />
      <Stack.Screen name={Screen.careAssessment} component={SymptomAssessmentScreen} />
      <Stack.Screen name={Screen.careFindClinician} component={CareFindClinicianScreen} />
      <Stack.Screen name={Screen.careAppointments} component={CareAppointmentsScreen} />
      <Stack.Screen name={Screen.careAppointment} component={CareAppointmentScreen} />
      <Stack.Screen name={Screen.careVideoCall} component={CareVideoCallScreen} options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
      <Stack.Screen name={Screen.adminClinicianVerification} component={AdminClinicianVerificationScreen} />
      <Stack.Screen
        name={Screen.subscriptionPaywall}
        component={PaywallScreen}
        options={{ presentation: 'modal' }}
      />
    </Stack.Navigator>
  );
}
