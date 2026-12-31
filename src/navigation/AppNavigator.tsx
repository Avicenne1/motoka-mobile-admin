import LoyaltyScreen from '../screens/navig/LoyaltyScreen';
import {AgencyDirectory,AgencyPage} from '../screens/auth/AgencyDirectory';
import SalesRulesScreen from '../screens/navig/SalesRulesScreen';
import DocumentSettingsScreen from '../screens/navig/DocumentSettingsScreen';
import BrandingScreen from '../screens/navig/BrandingScreen';
import PublicVerification from '../screens/auth/PublicVerification';
import TravellerScreen from '../screens/auth/TravellerScreen';
import PublicTrips from '../screens/auth/PublicTrips';
import PushSettingsScreen from '../screens/notifications/PushSettingsScreen';
import { usePushNavigation } from '../screens/notifications/push';
import { DiscoverScreen, WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { shouldWelcome } from '../utils/welcome';
import { SafeAreaView } from 'react-native-safe-area-context';
import ControlScreen from '../screens/dashboard/ControlScreen';
import DueScreen from '../screens/dashboard/DueScreen';
import BudgetScreen from '../screens/dashboard/BudgetScreen';
import CashDayScreen from '../screens/dashboard/CashDayScreen';
import Fleet from '../screens/courses/Fleet';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { SupportList, SupportDetail, NewTicket } from '../screens/support/Support';
import { MySalariesScreen } from '../screens/chauffeurs/Payroll';
import { FinanceScreen, FinanceForm } from '../screens/dashboard/FinanceScreen';
import { ParcelList } from '../screens/courses/Parcels';
import TicketsScreen from '../screens/courses/TicketsScreen';
import { ItineraryList, ItineraryForm } from '../screens/courses/Itineraries';
import UserListScreen from '../screens/users/UserListScreen';
import UserDetailScreen from '../screens/users/UserDetailScreen';
import UserFormScreen from '../screens/users/UserFormScreen';
import ChangePasswordScreen from '../screens/users/ChangePasswordScreen';
import type { Account } from '../api/users';
import AbonnementsScreen from '../screens/AbonnementsScreen';
import { can } from './access';
import OperationsScreen from '../screens/dashboard/OperationsScreen';
// src/navigation/AppNavigator.tsx
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuthStore } from '../stores/authStore';
import { useThemeColors } from '../stores/themeStore';
import RegisterAgencyScreen from '../screens/auth/RegisterAgencyScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import AdminAgenceDashboardScreen from '../screens/dashboard/AdminAgenceDashboardScreen';
import AgenceListScreen from '../screens/agences/AgenceListScreen';
import AgenceDetailScreen from '../screens/agences/AgenceDetailScreen';
import VehiculeListScreen from '../screens/vehicules/VehiculeListScreen';
import VehiculeDetailScreen from '../screens/vehicules/VehiculeDetailScreen';
import VehiculeFormScreen from '../screens/vehicules/VehiculeFormScreen';
import CourseListScreen from '../screens/courses/CourseListScreen';
import ChauffeurListScreen from '../screens/chauffeurs/ChauffeurListScreen';
import ChauffeurFormScreen, { MyDriverScreen } from '../screens/chauffeurs/ChauffeurFormScreen';
import NotificationScreen, { useUnreadCount } from '../screens/notifications/NotificationScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import CourseDetailScreen from '../screens/courses/CourseDetailScreen';
import ChauffeurDetailScreen from '../screens/chauffeurs/ChauffeurDetailScreen';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MoreMenuScreen from '../screens/navig/MoreMenuScreen';
import SuccursaleListScreen from '../screens/succursales/SuccursaleListScreen';
import SuccursaleFormScreen from '../screens/succursales/SuccursaleFormScreen';
import SuccursaleDetailScreen from '../screens/succursales/SuccursaleDetailScreen';
import AgenceFormScreen from '../screens/agences/AgenceFormScreen';
import { Agence, Vehicule, Chauffeur, Course, ChauffeurUser, Succursale } from '../types/models';
import CourseFormScreen from '../screens/courses/CourseFormScreen';


type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];


export type RootStackParamList = {
  Auth: undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
};

export type AuthStackParamList = {
  Welcome: undefined;
  Verification: undefined;
  AgencyDirectory: undefined;
  AgencyPage: {id:number};
  PublicTrips: undefined;
  Traveller: {trip?:number} | undefined;
  Login: undefined;
  RegisterAgency: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Agences: NavigatorScreenParams<AgenceStackParamList> | undefined;
  Vehicules: NavigatorScreenParams<VehiculeStackParamList> | undefined;
  Courses: NavigatorScreenParams<CourseStackParamList> | undefined;
  More: NavigatorScreenParams<MoreStackParamList> | undefined;
};

export type MoreStackParamList = {
  Loyalty: undefined;
  SalesRules: {agency?:number}|undefined;
  DocumentSettings: {agency:number};
  Branding: {agency?:number} | undefined;
  MoreMenu: undefined;
  Users: undefined;
  UserDetail: { id: number };
  UserForm: { account?: Account } | undefined;
  Abonnements: undefined;
  Control: {pending?:boolean;agency?:number;devise?:string} | undefined;
  Dues: {late?:boolean;agency?:number;branch?:number;devise?:string} | undefined;
  Budgets: {id?:number;agency?:number;branch?:number;devise?:string} | undefined;
  CashDay: {transfers?:boolean;agency?:number;branch?:number;devise?:string} | undefined;
  Finance: undefined;
  FinanceForm: { expense: boolean; courseId?: number; agency?: number; branch?: number; devise?: string };
  Support: undefined;
  NewTicket: { niveau: 'interne' | 'motoka'; source?: number };
  SupportDetail: { id: number };
  Parcels: { draftAt?: number; status: 'recupere' | 'recu' | ''; code?: string } | undefined;
  Fleet: undefined;
  Itineraries: undefined;
  ItineraryForm: { id: number } | undefined;
  MySalaries: undefined;
  DriverProfile: undefined;
  Chauffeurs: NavigatorScreenParams<ChauffeurStackParamList> | undefined;
  Notifications: { openId?: number; identifier?: string } | undefined;
  PushSettings: undefined;
  Profile: undefined;
  Succursales: NavigatorScreenParams<SuccursaleStackParamList> | undefined;
  SuccursaleDetail: { succursaleId: number };
  SuccursaleForm: { succursale?: Succursale } | undefined;
};


export type AgenceStackParamList = {
  AgenceList: undefined;
  Abonnements: { agenceId: number };
  AgenceDetail: { agenceId: number };
  AgenceForm: {agence? : Agence;} | undefined;
};

export type VehiculeStackParamList = {
  VehiculeList: undefined;
  VehiculeDetail: { vehiculeId: number; alerts?: boolean };
  VehiculeForm:{vehicule?: Vehicule} | undefined;
};
export type CourseStackParamList = {
  CourseList: undefined;
  Tickets: { courseId: number; reserve?: boolean };
  CourseDetail: { courseId: number; draftAt?: number };
  CourseForm:{course?:Course; draftAt?: number} | undefined;
};

export type SuccursaleStackParamList = {  SuccursaleList: undefined;  SuccursaleDetail: { succursaleId: number };  SuccursaleForm: { succursale?: Succursale } | undefined;};
export type ChauffeurStackParamList = {
  ChauffeurList: undefined;
  ChauffeurDetail: { chauffeurId: number };
  ChauffeurForm: { chauffeur?: ChauffeurUser } | undefined;
};


const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainTab = createBottomTabNavigator<MainTabParamList>();
const MoreStackNav = createNativeStackNavigator<MoreStackParamList>();
const AgenceStack = createNativeStackNavigator<AgenceStackParamList>();
const VehiculeStack = createNativeStackNavigator<VehiculeStackParamList>();
const CourseStack = createNativeStackNavigator<CourseStackParamList>();
const ChauffeurStack = createNativeStackNavigator<ChauffeurStackParamList>();
const SuccursaleStack = createNativeStackNavigator<{
  SuccursaleList: undefined;
  SuccursaleDetail: { succursaleId: number };
  SuccursaleForm: { succursale?: Succursale } | undefined;
}>();
const ProfileStack = createNativeStackNavigator<{ ProfileMain: undefined; Discover: undefined; ChangePassword: undefined }>();


// Stack pour l'authentification
const AuthNavigator = () => {
  const [first, setFirst] = React.useState<boolean>();
  React.useEffect(() => {
    let mounted = true;
    void shouldWelcome(false).then(show => { if (mounted) setFirst(show); });
    return () => { mounted = false; };
  }, []);
  if (first === undefined) return null;
  return <AuthStack.Navigator initialRouteName={first ? 'Welcome' : 'Login'} screenOptions={{ headerShown: false }}>
    <AuthStack.Screen name="Traveller" component={TravellerScreen}/>
    <AuthStack.Screen name="Verification" component={PublicVerification}/>
    <AuthStack.Screen name="AgencyDirectory" component={AgencyDirectory} />
    <AuthStack.Screen name="AgencyPage" component={AgencyPage} />
    <AuthStack.Screen name="PublicTrips" component={PublicTrips} />
    <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
    <AuthStack.Screen name="Login" component={LoginScreen} />
    <AuthStack.Screen name="RegisterAgency" component={RegisterAgencyScreen} />
  </AuthStack.Navigator>;
};

const MoreNavigator = () => {
  const role = useAuthStore(state => state.role);
  const theme = useThemeColors();
  return (
    <MoreStackNav.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <MoreStackNav.Screen name="MoreMenu" component={MoreMenuScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />
      <MoreStackNav.Screen name="Profile" component={ProfileNavigator} options={{ headerShown: false }} />
      {can(role,'Branding') && <MoreStackNav.Screen name="DocumentSettings" component={DocumentSettingsScreen} options={{title:'Documents commerciaux'}}/>}
      {can(role,'Loyalty') && <MoreStackNav.Screen name="Loyalty" component={LoyaltyScreen} options={{title:'Fidélité voyageurs'}}/>}
      {can(role,'SalesRules') && <MoreStackNav.Screen name="SalesRules" component={SalesRulesScreen} options={{title:'Règles commerciales'}}/>}
      {can(role,'Branding') && <MoreStackNav.Screen name="Branding" component={BrandingScreen} options={{title:'Identité de l’agence'}}/>}
      {can(role, 'CashDay') && <MoreStackNav.Screen name="Control" component={ControlScreen} options={{ title: 'Contrôle financier' }} />}
      {can(role, 'CashDay') && <MoreStackNav.Screen name="Dues" component={DueScreen} options={{ title: 'Créances et dettes' }} />}
      {can(role, 'CashDay') && <MoreStackNav.Screen name="Budgets" component={BudgetScreen} options={{ title: 'Budgets mensuels' }} />}
      {can(role, 'CashDay') && <MoreStackNav.Screen name="CashDay" component={CashDayScreen} options={{ title: 'Caisse journalière' }} />}
      {can(role, 'Finance') && <MoreStackNav.Screen name="Finance" component={FinanceScreen} options={{ title: 'Finances' }} />}
      {(can(role, 'FinanceForm') || can(role, 'DriverExpense')) && <MoreStackNav.Screen name="FinanceForm" component={FinanceForm}
        options={({ route }) => ({ title: route.params.expense ? 'Nouvelle dépense' : 'Nouvelle recette' })} />}
      <MoreStackNav.Screen name="PushSettings" component={PushSettingsScreen} options={{ title: 'Notifications push' }}/>
      <MoreStackNav.Screen name="Notifications" component={NotificationScreen} options={{ title: 'Notifications' }} />
      {can(role, 'Support') && <MoreStackNav.Group>
        <MoreStackNav.Screen name="Support" component={SupportList} options={{ title: 'Support et réclamations' }} />
        {role !== 'superAdmin' && <MoreStackNav.Screen name="NewTicket" component={NewTicket} options={{ title: 'Nouveau ticket' }} />}
        <MoreStackNav.Screen name="SupportDetail" component={SupportDetail} options={{ title: 'Suivi du ticket' }} />
      </MoreStackNav.Group>}
      {can(role, 'Parcels') && <MoreStackNav.Screen name="Parcels" component={ParcelList} options={{ title: 'Colis' }} />}
      {can(role, 'Fleet') && <MoreStackNav.Screen name="Fleet" component={Fleet} options={{ title: 'Flotte en circulation' }} />}
      {can(role, 'Itineraries') && <MoreStackNav.Screen name="Itineraries" component={ItineraryList} options={{ title: 'Itinéraires' }} />}
      {can(role, 'ItineraryForm') && <MoreStackNav.Screen name="ItineraryForm" component={ItineraryForm}
        options={({ route }) => ({ title: route.params?.id ? 'Modifier la ligne' : 'Nouvelle ligne' })} />}
      {can(role, 'MySalaries') && <MoreStackNav.Screen name="MySalaries" component={MySalariesScreen} options={{ title: 'Mes salaires' }} />}
      {can(role, 'DriverProfile') && <MoreStackNav.Screen name="DriverProfile" component={MyDriverScreen} options={{ title: 'Mon dossier chauffeur' }} />}
      {can(role, 'Chauffeurs') && <MoreStackNav.Screen name="Chauffeurs" component={ChauffeurNavigator} options={{ headerShown: false }} />}
      {can(role, 'Succursales') && <MoreStackNav.Screen name="Succursales" component={SuccursaleNavigator} options={{ headerShown: false }} />}
      {can(role, 'Abonnements') && <MoreStackNav.Screen name="Abonnements" component={AbonnementsScreen} options={{ title: 'Abonnements' }} />}
      {can(role, 'Users') && <MoreStackNav.Group>
        <MoreStackNav.Screen name="Users" component={UserListScreen} options={{ title: 'Utilisateurs' }} />
        <MoreStackNav.Screen name="UserDetail" component={UserDetailScreen} options={{ title: 'Compte utilisateur' }} />
        <MoreStackNav.Screen name="UserForm" component={UserFormScreen}
          options={({ route }) => ({ title: route.params?.account ? 'Modifier le compte' : 'Nouvel utilisateur' })} />
      </MoreStackNav.Group>}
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
      <AgenceStack.Screen name="AgenceList" component={AgenceListScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />
      <AgenceStack.Screen name="AgenceDetail" component={AgenceDetailScreen} options={{title: 'Détail de l’agence',headerShown: true }} />
      <AgenceStack.Screen name="AgenceForm" component={AgenceFormScreen} options = {{header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} />}} />
      <AgenceStack.Screen name="Abonnements" component={AbonnementsScreen} options={{ title: 'Abonnement', headerShown: true }} />
    </AgenceStack.Navigator>
  );
};

// 🚗 Stack pour les véhicules
const VehiculeNavigator = () => {
  const role = useAuthStore(state => state.role);
  const theme = useThemeColors();
  return (
    <VehiculeStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <VehiculeStack.Screen name="VehiculeList" component={VehiculeListScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />
      <VehiculeStack.Screen name="VehiculeDetail" component={VehiculeDetailScreen} options={{ headerShown: true, title:'Détail du véhicule' }} />
      {can(role, 'VehiculeForm') && <VehiculeStack.Screen name="VehiculeForm" component={VehiculeFormScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />}
    </VehiculeStack.Navigator>
  );
};
const CourseNavigator = () => {
  const role = useAuthStore(state => state.role);
  const theme = useThemeColors();
  return (
    <CourseStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <CourseStack.Screen name="CourseList" component={CourseListScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />
      {can(role,'Tickets') && <CourseStack.Screen name="Tickets" component={TicketsScreen} options={{ title: 'Passagers et billets', headerShown: true }} />}
      <CourseStack.Screen name="CourseDetail" component={CourseDetailScreen} options={{ headerShown: true, title: "Détail de la course" }} />
      {can(role, 'CourseForm') && <CourseStack.Screen name="CourseForm" component={CourseFormScreen} options={{ title: 'Nouvelle course', header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />}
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
      <ChauffeurStack.Screen name="ChauffeurList" component={ChauffeurListScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />
      <ChauffeurStack.Screen name="ChauffeurDetail" component={ChauffeurDetailScreen} options={{ title: "Fiche chauffeur", headerShown: true }} />
      <ChauffeurStack.Screen name="ChauffeurForm" component={ChauffeurFormScreen} options={({ route }) => ({ title: route.params?.chauffeur ? 'Dossier chauffeur' : 'Nouveau chauffeur', headerShown: true })} />
    </ChauffeurStack.Navigator>
  );
};

const SuccursaleNavigator = () => {
  const role = useAuthStore(state => state.role);
  const theme = useThemeColors();
  return (
    <SuccursaleStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <SuccursaleStack.Screen name="SuccursaleList" component={SuccursaleListScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />
      <SuccursaleStack.Screen name="SuccursaleDetail" component={SuccursaleDetailScreen} options={{ title: "Succursale" }} />
      {can(role, 'SuccursaleForm') && <SuccursaleStack.Screen name="SuccursaleForm" component={SuccursaleFormScreen} options={{ header: () => <SafeAreaView edges={['top']} style={{ backgroundColor: theme.surface }} /> }} />}
    </SuccursaleStack.Navigator>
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
      <ProfileStack.Screen name="Discover" component={DiscoverScreen} options={{ headerShown: false }}/>
      <ProfileStack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Mot de passe' }} />
    </ProfileStack.Navigator>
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
  const unread = useUnreadCount();
  const theme = useThemeColors();
  const role = useAuthStore(state => state.role);
  const DashboardComponent = (role === 'adminAgence' || role === 'adminSuccursale') ? AdminAgenceDashboardScreen : role === 'superAdmin' ? DashboardScreen : OperationsScreen;

  const allTabs = [
    { name: 'Dashboard' as const, component: DashboardComponent, icon: 'view-dashboard', title: 'Tableau de bord' },
    { name: 'Agences' as const, component: AgenceNavigator, icon: 'office-building', title: 'Agences' },
    { name: 'Vehicules' as const, component: VehiculeNavigator, icon: 'truck', title: 'Véhicules' },
    { name: 'Courses' as const, component: CourseNavigator, icon: 'map-marker-path', title: 'Courses' },
    { name: 'More' as const, component: MoreNavigator, icon: 'dots-horizontal', title: 'Plus' },
  ];

  const visibleTabs = allTabs.filter(tab => can(role, tab.name));

  // Garder la déconnexion accessible sans accorder de droits supplémentaires.
  if (visibleTabs.length === 0) {
    return <ProfileScreen />;
  }

  return (
    <MainTab.Navigator
      screenOptions={({ route }) => ({
        headerShown: route.name === 'Dashboard',
        tabBarHideOnKeyboard: true,
        tabBarLabel: route.name === 'Dashboard' ? 'Accueil' : undefined,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ color, size }) => (
          <MaterialCommunityIcons name={tabIcons[route.name]} size={size} color={color} />
        ),
        tabBarBadge: route.name === 'More' && unread ? (unread > 99 ? '99+' : unread) : undefined,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '600' },
      })}
    >
      {visibleTabs.map(tab => (
        <MainTab.Screen key={tab.name} name={tab.name} component={tab.component} options={{ title: tab.title }} />
      ))} 
    </MainTab.Navigator>
  );
};

const AppNavigator = ({ navigationRef }: { navigationRef: ReturnType<typeof usePushNavigation> }) => {
  usePushNavigation(navigationRef);
  const { isAuthenticated } = useAuthStore();
  React.useEffect(() => {
    if (isAuthenticated) void shouldWelcome(true);
  }, [isAuthenticated]);

  return (
    <NavigationContainer ref={navigationRef}>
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
