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
  route: string;
  badge?: number;
}

const MoreMenuScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation();
  const { user } = useAuthStore();

  const menuItems: MenuItem[] = [
    {
      icon: 'account-group',
      label: 'Chauffeurs',
      description: 'Gérer les chauffeurs',
      color: theme.info,
      route: 'Chauffeurs',
    },
    {
      icon: 'bell',
      label: 'Notifications',
      description: 'Alertes et messages',
      color: theme.warning,
      route: 'Notifications',
      badge: 3, // TODO: Remplacer par vraie donnée API
    },
    {
      icon: 'account-circle',
      label: 'Mon profil',
      description: 'Paramètres et déconnexion',
      color: theme.primary,
      route: 'Profile',
    },
  ];

  const quickActions  = [
    {
      icon: 'file-document' as IconName,
      label: 'Rapports',
      color: theme.success,
      route: 'Reports',
    },
    {
      icon: 'cog' as IconName,
      label: 'Paramètres',
      color: theme.secondary,
      route: 'Settings',
    },
    {
      icon: 'help-circle' as IconName,
      label: 'Support',
      color: theme.info,
      route: 'Support',
    },
  ];

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Plus</Text>
          <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
            {user?.role_enum === 'superAdmin' ? 'Super Administrateur' : 'Administrateur'}
          </Text>
        </View>
        <View style={[styles.headerAvatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.headerAvatarText}>
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Menu Principal */}
      <View style={[styles.section, { backgroundColor: theme.surface }]}>
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
          MENU PRINCIPAL
        </Text>
        {menuItems.map((item, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.menuItem,
              index < menuItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }
            ]}
            onPress={() => navigation.navigate(item.route as never)}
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

      {/* Actions Rapides */}
      <View style={[styles.section, { backgroundColor: theme.surface }]}>
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
          ACTIONS RAPIDES
        </Text>
        <View style={styles.quickActionsGrid}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.quickAction, { backgroundColor: theme.surfaceVariant }]}
              onPress={() => {}}
              activeOpacity={0.7}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: action.color + '20' }]}>
                <MaterialCommunityIcons name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={[styles.quickActionLabel, { color: theme.text }]}>
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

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