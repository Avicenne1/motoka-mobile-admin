import {AgencyBadge} from '../../components/AgencyBrand';
import { BookLink } from '../../offline/OfflineHub';
import { roleNames } from '../../api/users';
import { useThemeStore } from '../../stores/themeStore';
import { useUnreadCount } from '../notifications/NotificationScreen';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { can } from '../../navigation/access';
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
interface MenuItem {
  icon: IconName;
  label: string;
  description: string;
  color: string;
  route: 'Loyalty' | 'SalesRules' | 'Branding' | 'Fleet' | 'Notifications' | 'Support' | 'DriverExpense' | 'Finance' | 'Parcels' | 'Itineraries' | 'MySalaries' | 'DriverProfile' | 'Users' | 'Profile' | 'Chauffeurs' | 'Succursales' | 'Abonnements';
  badge?: number;
}

const MoreMenuScreen = () => {
  const theme = useThemeColors();
  const dark = useThemeStore(state => state.isDark);
  const tint = (light:string, night:string) => dark ? night : light;
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { user, role } = useAuthStore();

  const unread = useUnreadCount();
  const items: MenuItem[] = [
    { icon:'clipboard-text-clock-outline',label:'Règles commerciales',description:'Réservations, acomptes et conditions',color:tint('#0369a1','#7dd3fc'),route:'SalesRules' },
    { icon:'star-circle-outline',label:'Fidélité voyageurs',description:'Statistiques, programme et récompenses',color:tint('#b45309','#fbbf24'),route:'Loyalty' },
    { icon:'palette-outline',label:'Identité de l’agence',description:'Logo, couleurs et avis des voyageurs',color:tint('#7c3aed','#c4b5fd'),route:'Branding' },
    { icon: 'bell-outline', label: 'Notifications', description: 'Alertes et activité récente', color: tint('#a16207', '#fde047'),
      route: 'Notifications', badge: unread || undefined },
    { icon: 'receipt', label: 'Nouvelle dépense', description: 'Enregistrer une dépense de service', color: tint('#be123c', '#fda4af'), route: 'DriverExpense' },
    { icon: 'headset', label: 'Support et réclamations', description: 'Créer et suivre les tickets', color: tint('#be185d', '#f9a8d4'), route: 'Support' },
    { icon: 'cash-multiple', label: 'Finances', description: 'Caisse, recettes et dépenses', color: tint('#047857', '#34d399'), route: 'Finance' },
    { icon: 'package-variant', label: 'Colis', description: 'Enregistrement, suivi et remise', color: tint('#b45309', '#fbbf24'), route: 'Parcels' },
    { icon: 'map-marker-radius', label: 'Flotte en circulation', description: 'Carte, arrêts et retards', color: tint('#0369a1', '#38bdf8'), route: 'Fleet' },
    { icon: 'map-marker-path', label: 'Itinéraires', description: 'Lignes, distances et tarifs', color: tint('#6d28d9', '#c4b5fd'), route: 'Itineraries' },
    { icon: 'card-account-details', label: 'Mon dossier chauffeur', description: 'Permis et coordonnées', color: tint('#0e7490', '#67e8f9'), route: 'DriverProfile' },
    { icon: 'cash', label: 'Mes salaires', description: 'Fiches de paie versées', color: tint('#047857', '#6ee7b7'), route: 'MySalaries' },
    {
      icon: 'account-cog', label: 'Utilisateurs', description: 'Comptes, rôles et affectations',
      color: tint('#4338ca', '#a5b4fc'), route: 'Users',
    },
    {
      icon: 'credit-card-outline', label: 'Abonnements', description: 'Formules, tarifs et quotas',
      color: tint('#a21caf', '#e879f9'), route: 'Abonnements',
    },
    {
      icon: 'account-group',
      label: 'Chauffeurs',
      description: 'Gérer les chauffeurs',
      color: tint('#0f766e', '#5eead4'),
      route: 'Chauffeurs',
    },
    {
      icon: 'office-building', label: 'Succursales', description: role === 'adminSuccursale' ? 'Consulter ma succursale' : 'Gérer les succursales',
      color: tint('#c2410c', '#fdba74'), route: 'Succursales',
    },
    {
      icon: 'account-circle',
      label: 'Mon profil',
      description: 'Paramètres et déconnexion',
      color: tint('#1d4ed8', '#93c5fd'),
      route: 'Profile',
    },
  ];

  const menuItems = items.filter(item => item.route === 'Profile' || can(role, item.route));

  const sections = [
    { title: 'Transport', routes: ['Parcels','Fleet','Itineraries','DriverExpense'] },
    { title: 'Gestion et équipe', routes: ['SalesRules','Loyalty','Branding','Finance','Users','Succursales','Chauffeurs','Abonnements','MySalaries','DriverProfile'] },
    { title: 'Compte et assistance', routes: ['Notifications','Support','Profile'] },
  ].map(group => ({ ...group, rows: menuItems.filter(item => group.routes.includes(item.route)) }));

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <View style={styles.headerLeft}>
          <AgencyBadge/>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Plus</Text>
          <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>

            {role ? roleNames[role] : 'Utilisateur'}
          </Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Mon profil" onPress={() => navigation.navigate("Profile")} style={[styles.headerAvatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.headerAvatarText}>
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>

      <BookLink/>
      {sections.filter(group => group.rows.length > 0).map(group => (
      <View key={group.title} style={[styles.section, { backgroundColor: theme.surface }]}>
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
          {group.title.toUpperCase()}
        </Text>
        {group.rows.map((item, index) => (
          <TouchableOpacity
            key={item.route}
            style={[
              styles.menuItem,
              index < group.rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }
            ]}
            onPress={() => item.route === 'DriverExpense' ? navigation.navigate('FinanceForm', { expense: true }) : navigation.navigate(item.route as never)}
            activeOpacity={0.7}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: item.color + '20' }]}>
                <MaterialCommunityIcons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={styles.menuItemContent}>
                <Text style={[styles.menuLabel, { color: theme.text }]}>
                  {item.label}
                </Text>
                <Text style={[styles.menuDescription, { color: theme.textMuted }]}>
                  {item.description}
                </Text>
              </View>
            </View>
            <View style={styles.menuItemRight}>
              {item.badge && (
                <View style={[styles.badge, { backgroundColor: theme.error }]}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              )}
              <MaterialCommunityIcons name="chevron-right" size={22} color={theme.textMuted} />
            </View>
          </TouchableOpacity>
        ))}
      </View>

      ))}
      {/* Info App */}
      <View style={styles.appInfo}>
        <Text style={[styles.appInfoText, { color: theme.textMuted }]}>
          Motoka Admin v1.0.0
        </Text>
        <Text style={[styles.appInfoSubtext, { color: theme.textMuted }]}>
          © 2026 TransportLogistique
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    marginBottom: 16,
  },
  headerLeft: { flex: 1 },
  headerTitle: { fontSize: 24, fontWeight: 'bold' },
  headerSubtitle: { fontSize: 14, marginTop: 4 },
  headerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  section: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    paddingVertical: 8,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  menuItemContent: { flex: 1 },
  menuLabel: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  menuDescription: { fontSize: 13 },
  menuItemRight: { flexDirection: 'row', alignItems: 'center' },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  quickActionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  quickAction: {
    width: '31%',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 12,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  quickActionLabel: { fontSize: 12, fontWeight: '500' },
  appInfo: { alignItems: 'center', paddingVertical: 24 },
  appInfoText: { fontSize: 12 },
  appInfoSubtext: { fontSize: 11, marginTop: 4 },
});

export default MoreMenuScreen;