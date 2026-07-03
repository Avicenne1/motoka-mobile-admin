// src/navigation/AppNavigator.tsx
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuthStore } from '../stores/authStore';
import { useThemeColors } from '../stores/themeStore';
import LoginScreen from '../screens/auth/LoginScreen';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import AgenceListScreen from '../screens/agences/AgenceListScreen';
import AgenceDetailScreen from '../screens/agences/AgenceDetailScreen';
import VehiculeListScreen from '../screens/vehicules/VehiculeListScreen';
import VehiculeDetailScreen from '../screens/vehicules/VehiculeDetailScreen';
import VehiculeFormScreen from '../screens/vehicules/VehiculeFormScreen';
import CourseListScreen from '../screens/courses/CourseListScreen';
import ChauffeurListScreen from '../screens/chauffeurs/ChauffeurListScreen';
import ChauffeurFormScreen from '../screens/chauffeurs/ChauffeurFormScreen';
import NotificationScreen from '../screens/notifications/NotificationScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import CourseDetailScreen from '../screens/courses/CourseDetailScreen';
import ChauffeurDetailScreen from '../screens/chauffeurs/ChauffeurDetailScreen';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MoreMenuScreen from '../screens/navig/MoreMenuScreen';
import AgenceFormScreen from '../screens/agences/AgenceFormScreen';
import { Agence, Vehicule, Chauffeur, Course} from '../types/models';
import CourseFormScreen from '../screens/courses/CourseFormScreen';


type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];


export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Agences: undefined;
  Vehicules: undefined;
  Courses: undefined;
  More: undefined;
};

export type MoreStackParamList = {
  MoreMenu: undefined;
  Chauffeurs: undefined;
  Notifications: undefined;
  Profile: undefined;
};

export type AgenceStackParamList = {
  AgenceList: undefined;
  AgenceDetail: { agenceId: number; ville?: string };
  AgenceForm: {agence? : Agence;} | undefined;
};

export type VehiculeStackParamList = {
  VehiculeList: undefined;
  VehiculeDetail: { vehiculeId: number };
  VehiculeForm:{vehicule?: Vehicule} | undefined;
};
export type CourseStackParamList = {
  CourseList: undefined;
  CourseDetail: { courseId: number };
  CourseForm:{course?:Course} | undefined;
};

export type ChauffeurStackParamList = {
  ChauffeurList: undefined;
  ChauffeurDetail: { chauffeurId: number };
  ChauffeurForm: { chauffeur?: Chauffeur } | undefined;
};



const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTab = createBottomTabNavigator<MainTabParamList>();
const MoreStackNav = createNativeStackNavigator<MoreStackParamList>();
const AgenceStack = createNativeStackNavigator<AgenceStackParamList>();
const VehiculeStack = createNativeStackNavigator<VehiculeStackParamList>();
const CourseStack = createNativeStackNavigator<CourseStackParamList>();
const ChauffeurStack = createNativeStackNavigator<ChauffeurStackParamList>();
const ProfileStack = createNativeStackNavigator<{ ProfileMain: undefined }>();
const NotificationStack = createNativeStackNavigator<{ NotificationsNavigator: undefined }>();


// Stack pour l'authentification
const AuthNavigator = () => (
  <AuthStack.Navigator screenOptions={{ headerShown: false }}>
    <AuthStack.Screen name="Login" component={LoginScreen} />
  </AuthStack.Navigator>
);

const MoreNavigator = () => {
  const theme = useThemeColors();
  return (
    <MoreStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <MoreStackNav.Screen name="MoreMenu" component={MoreMenuScreen} options={{ headerShown: false }} />
      <MoreStackNav.Screen name="Profile" component={ProfileNavigator} options={{ headerShown: false }} />
      <MoreStackNav.Screen name="Notifications" component={NotificationNavigator} options={{ headerShown: false }} />
      <MoreStackNav.Screen name="Chauffeurs" component={ChauffeurNavigator} options={{ headerShown: false }} />
    </MoreStackNav.Navigator>
  );
};

// 🧭 Stack pour les agences
const AgenceNavigator = () => {
  const theme = useThemeColors();
  return (
    <AgenceStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <AgenceStack.Screen name="AgenceList" component={AgenceListScreen} options={{ headerShown: false }} />
      <AgenceStack.Screen name="AgenceDetail" component={AgenceDetailScreen} options={{headerShown: false }} />
      <AgenceStack.Screen name="AgenceForm" component={AgenceFormScreen} options = {{headerShown: false}} />
    </AgenceStack.Navigator>
  );
};

// 🚗 Stack pour les véhicules
const VehiculeNavigator = () => {
  const theme = useThemeColors();
  return (
    <VehiculeStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <VehiculeStack.Screen name="VehiculeList" component={VehiculeListScreen} options={{ headerShown: false }} />
      <VehiculeStack.Screen name="VehiculeDetail" component={VehiculeDetailScreen} options={{ headerShown: false }} />
      <VehiculeStack.Screen name="VehiculeForm" component={VehiculeFormScreen} options={{ headerShown: false }} />
    </VehiculeStack.Navigator>
  );
};
const CourseNavigator = () => {
  const theme = useThemeColors();
  return (
    <CourseStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <CourseStack.Screen name="CourseList" component={CourseListScreen} options={{ headerShown: false }} />
      <CourseStack.Screen name="CourseDetail" component={CourseDetailScreen} options={{ headerShown: false,  }} />
      <CourseStack.Screen name="CourseForm" component={CourseFormScreen} options={{ title: 'Nouvelle course', headerShown: false }} />
    </CourseStack.Navigator>
  );
};

const ChauffeurNavigator = () => {
  const theme = useThemeColors();
  return (
    <ChauffeurStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <ChauffeurStack.Screen name="ChauffeurList" component={ChauffeurListScreen} options={{ headerShown: false }} />
      <ChauffeurStack.Screen name="ChauffeurDetail" component={ChauffeurDetailScreen} options={{ headerShown: false }} />
      <ChauffeurStack.Screen name="ChauffeurForm" component={ChauffeurFormScreen} options={{title: 'Nouveau chauffeur',headerShown: false}} />
    </ChauffeurStack.Navigator>
  );
};

const ProfileNavigator = () => {
  const theme = useThemeColors();
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <ProfileStack.Screen
        name="ProfileMain"
        component={ProfileScreen}
        options={{ title: 'Mon profil' }}
      />
    </ProfileStack.Navigator>
  );
};

const NotificationNavigator = () => {
  const theme = useThemeColors();
  return (
    <NotificationStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <NotificationStack.Screen
        name="NotificationsNavigator"
        component={NotificationScreen}
        options={{ title: 'Notifications' }}
      />
    </NotificationStack.Navigator>
  );
};


// ✅ Mapping route → icône
const tabIcons: Record<keyof MainTabParamList, IconName> = {
  Dashboard: 'view-dashboard',
  Agences: 'office-building',
  Vehicules: 'truck',
  Courses: 'map-marker-path',
  More: 'dots-horizontal',
};

const MainNavigator = () => {
  const theme = useThemeColors();

  return (
    <MainTab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => (
          <MaterialCommunityIcons name={tabIcons[route.name]} size={size} color={color} />
        ),
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      })}
    >
      <MainTab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Tableau de bord' }} />
      <MainTab.Screen name="Agences" component={AgenceNavigator} options={{ title: 'Agences' }} />
      <MainTab.Screen name="Vehicules" component={VehiculeNavigator} options={{ title: 'Véhicules'}} />
      <MainTab.Screen name="Courses" component={CourseNavigator} options={{ title: 'Courses'}} />
      <MainTab.Screen name="More" component={MoreNavigator} options={{ title: 'Plus', headerShown: true }} />
    </MainTab.Navigator>
  );
};

const AppNavigator = () => {
  const { isAuthenticated } = useAuthStore();

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <Stack.Screen name="Main" component={MainNavigator} />
        ) : (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
