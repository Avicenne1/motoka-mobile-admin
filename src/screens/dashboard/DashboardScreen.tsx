// src/screens/dashboard/DashboardScreen.tsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { vehiculesApi } from '../../api/vehicules';
import { chauffeursApi } from '../../api/chauffeurs';
import { coursesApi } from '../../api/courses';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];


    
const StatCard = ({ 
  title, 
  value, 
  icon, 
  color, 
  onPress 
}: { 
  title: string; 
  value: string; 
  icon: IconName; 
  color: string; 
  onPress?: () => void;
}) => {
  const theme = useThemeColors();
  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper 
      style={[styles.statCard, { backgroundColor: theme.surface }]} 
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
        <MaterialCommunityIcons name={icon} size={24} color={color} />
      </View>
      <Text style={[styles.statValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.statTitle, { color: theme.textSecondary }]}>{title}</Text>
    </CardWrapper>
  );
};

const QuickAction = ({ icon, label, color }: { icon: IconName; label: string; color: string }) => {
  const theme = useThemeColors();
  return (
    <TouchableOpacity style={[styles.quickAction, { backgroundColor: theme.surface }]}>
      <View style={[styles.quickActionIcon, { backgroundColor: color + '20' }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.quickActionLabel, { color: theme.textSecondary }]} numberOfLines={2}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const DashboardScreen = () => {
  const theme = useThemeColors();
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = React.useState(false);
  const { data: vehiculesDisponibles } = useQuery({
  queryKey: ['vehicules-dispo'],
  queryFn: () => vehiculesApi.getAll(1),
});

const { data: chauffeursDisponibles } = useQuery({
  queryKey: ['chauffeurs-dispo'],
  queryFn: () => chauffeursApi.getAll(1), // retourne ChauffeurUser[]
});

const { data: courses } = useQuery({
  queryKey: ['courses'],
  queryFn: () => coursesApi.getAll(1),
});


  // TODO: Remplacer par des vraies données API
  const stats = {
    agences: '12',
    vehicules: '48',
    courses: '156',
    chauffeurs: '24',
    revenus: '2400 FC',
    alertes: '3',
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    // TODO: Refetch data
    setTimeout(() => setRefreshing(false), 2000);
  }, []);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <View>
          <Text style={[styles.greeting, { color: theme.textSecondary }]}>
            Bonjour,
          </Text>
          <Text style={[styles.userName, { color: theme.text }]}>
            {user?.name || 'Super Admin'}
          </Text>
        </View>
        <TouchableOpacity style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <Text style={styles.avatarText}>
            {(user?.name || 'SA').charAt(0).toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <StatCard title="Agences" value={stats.agences} icon="office-building" color={theme.primary} />
        <StatCard title="Véhicules" value={stats.vehicules} icon="truck" color={theme.success} />
        <StatCard title="Courses" value={stats.courses} icon="map-marker-path" color={theme.info} />
        <StatCard title="Chauffeurs" value={stats.chauffeurs} icon="account-group" color={theme.warning} />
        <StatCard title="Revenus" value={stats.revenus} icon="cash" color={theme.success} />
        <StatCard title="Alertes" value={stats.alertes} icon="alert-circle" color={theme.error} />
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Actions rapides
        </Text>
        <View style={styles.actionsRow}>
          <QuickAction icon="plus" label="Nouvelle agence" color={theme.primary} />
          <QuickAction icon="truck-plus" label="Ajouter véhicule" color={theme.success} />
          <QuickAction icon="routes" label="Nouvelle course" color={theme.info} />
          <QuickAction icon="account-plus" label="Ajouter chauffeur" color={theme.warning} />
        </View>
      </View>

      {/* Recent Activity */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Activité récente
        </Text>
        {[1, 2, 3].map((i) => (
          <View key={i} style={[styles.activityItem, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.activityDot, { backgroundColor: theme.primary }]} />
            <View style={styles.activityContent}>
              <Text style={[styles.activityTitle, { color: theme.text }]}>
                Nouvelle course créée
              </Text>
              <Text style={[styles.activityTime, { color: theme.textMuted }]}>
                Il y a {i} heure{i > 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        ))}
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
    marginBottom: 16 
  },
  greeting: { fontSize: 14 },
  userName: { fontSize: 20, fontWeight: 'bold', marginTop: 4 },
  avatar: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  statsGrid: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    paddingHorizontal: 12, 
    marginBottom: 16 
  },
  statCard: { 
    width: '46%', 
    margin: '2%', 
    padding: 16, 
    borderRadius: 12, 
    elevation: 2, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 4 
  },
  iconContainer: { 
    width: 40, 
    height: 40, 
    borderRadius: 10, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 12 
  },
  statValue: { fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  statTitle: { fontSize: 12 },
  section: { paddingHorizontal: 16, marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  quickAction: { 
    width: '23%', 
    padding: 12, 
    borderRadius: 12, 
    alignItems: 'center', 
    elevation: 1 
  },
  quickActionIcon: { 
    width: 40, 
    height: 40, 
    borderRadius: 10, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  quickActionLabel: { fontSize: 11, textAlign: 'center' },
  activityItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 14, 
    borderRadius: 12, 
    marginBottom: 8, 
    borderWidth: 1 
  },
  activityDot: { 
    width: 8, 
    height: 8, 
    borderRadius: 4, 
    marginRight: 12 
  },
  activityContent: { flex: 1 },
  activityTitle: { fontSize: 14, fontWeight: '500', marginBottom: 2 },
  activityTime: { fontSize: 12 },
});

export default DashboardScreen;