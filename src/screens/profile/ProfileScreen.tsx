import { useNavigation, type NavigationProp } from '@react-navigation/native';
// src/screens/profile/ProfileScreen.tsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { useAuthStore } from '../../stores/authStore';
import { useThemeStore, useThemeColors } from '../../stores/themeStore';
//import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

type MenuItem = {
  icon: IconName;
  label: string;
  color: string;
};


const ProfileScreen = () => {
  const theme = useThemeColors();
  const navigation = useNavigation<NavigationProp<{ ChangePassword: undefined }>>();
  const { user, logout } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();

  const menuItems : MenuItem[] = [
    { icon: 'account-edit', label: 'Modifier profil', color: theme.primary },
    { icon: 'shield-check', label: 'Modifier mon mot de passe', color: theme.success },
    { icon: 'bell' as any, label: 'Paramètres notifications', color: theme.warning },
    { icon: 'help-circle', label: 'Aide & Support', color: theme.info },
    { icon: 'information', label: 'À propos', color: theme.secondary },
  ];

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Profile Header */}
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.avatarText}>
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.name, { color: theme.text }]}>
          {user?.name || 'Utilisateur'}
        </Text>
        <Text style={[styles.email, { color: theme.textSecondary }]}>
          {user?.email || 'email@example.com'}
        </Text>
        <View style={[styles.roleBadge, { backgroundColor: theme.primary + '20' }]}>
          <Text style={[styles.roleText, { color: theme.primary }]}>
            {user?.role_enum === 'superAdmin' ? 'Super Administrateur' : user?.role_enum}
          </Text>
        </View>
      </View>

      {/* Dark Mode Toggle */}
      <View style={[styles.section, { backgroundColor: theme.surface }]}>
        <View style={styles.menuItem}>
          <View style={styles.menuItemLeft}>
            <View style={[styles.menuIcon, { backgroundColor: isDark ? theme.warning + '20' : theme.primary + '20' }]}>
              <MaterialCommunityIcons name={isDark ? 'weather-night' : 'white-balance-sunny'} size={20} color={isDark ? theme.warning : theme.primary} />
            </View>
            <Text style={[styles.menuLabel, { color: theme.text }]}>
              Mode sombre
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: theme.border, true: theme.primary }}
            thumbColor={isDark ? theme.primaryDark : '#f4f3f4'}
          />
        </View>
      </View>

      {/* Menu Items */}
      <View style={[styles.section, { backgroundColor: theme.surface }]}>
        {menuItems.map((item, index) => (
          <TouchableOpacity 
            key={index}
            onPress={item.icon === 'shield-check' ? () => navigation.navigate('ChangePassword') : undefined}
            style={[
              styles.menuItem, 
              index < menuItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }
            ]}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIcon, { backgroundColor: item.color + '20' }]}>
                <MaterialCommunityIcons name={item.icon} size={20} color={item.color} />
              </View>
              <Text style={[styles.menuLabel, { color: theme.text }]}>
                {item.label}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      {/* Logout */}
      <TouchableOpacity 
        style={[styles.logoutButton, { backgroundColor: theme.error + '15' }]} 
        onPress={logout}
      >
        <MaterialCommunityIcons name="logout" size={20} color={theme.error} />
        <Text style={[styles.logoutText, { color: theme.error }]}>
          Se déconnecter
        </Text>
      </TouchableOpacity>

      <Text style={[styles.version, { color: theme.textMuted }]}>
        Motoka Admin v1.0.0
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { alignItems: 'center', padding: 24, marginBottom: 16 },
  avatar: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  avatarText: { color: '#fff', fontSize: 32, fontWeight: 'bold' },
  name: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  email: { fontSize: 14, marginBottom: 8 },
  roleBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  roleText: { fontSize: 12, fontWeight: '600' },
  section: { marginHorizontal: 16, marginBottom: 16, borderRadius: 12, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center' },
  menuIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  menuLabel: { fontSize: 15 },
  logoutButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    marginHorizontal: 16, 
    padding: 16, 
    borderRadius: 12, 
    marginBottom: 16 
  },
  logoutText: { fontSize: 16, fontWeight: '600', marginLeft: 8 },
  version: { textAlign: 'center', fontSize: 12, marginBottom: 24 },
});

export default ProfileScreen;