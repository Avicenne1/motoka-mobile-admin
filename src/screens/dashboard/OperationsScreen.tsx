import {AgencyBadge} from '../../components/AgencyBrand';
import DriverDashboard from './DriverDashboard';
import React from 'react';
import { View, Text, Button } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { MainTabParamList } from '../../navigation/AppNavigator';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import { can } from '../../navigation/access';

export default function OperationsScreen() {
  const { user, role } = useAuthStore();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const theme = useThemeColors();
  if (role === 'chauffeur') return <DriverDashboard/>;
  return (
    <View style={{ flex: 1, padding: 24, gap: 16, backgroundColor: theme.background }}>
      <AgencyBadge/>
      <Text style={{ fontSize: 22, fontWeight: '600', color: theme.text }}>Bonjour {user?.name}</Text>
      <Text style={{ color: theme.textSecondary }}>
        {role === 'adminSuccursale' ? 'Administration de succursale' : 'Dispatcher'}
      </Text>
      {can(role, 'Courses') && <Button title="Courses" onPress={() => navigation.navigate('Courses')} />}
      {can(role, 'Vehicules') && <Button title="Véhicules" onPress={() => navigation.navigate('Vehicules')} />}
      <Button title="Mon compte" onPress={() => navigation.navigate('More')} />
    </View>
  );
}
