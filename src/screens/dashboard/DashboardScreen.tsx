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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../../navigation/AppNavigator';
import { agencesApi } from '../../api/agences';
import { transactionsApi } from '../../api/transactions';
import { depensesApi } from '../../api/depenses';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Course, Agence, Vehicule, ChauffeurUser } from '../../types/models';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
type RecentActivityItem = {
  id: number;
  title: string;
  time: string;
  type: 'agence' | 'vehicule' | 'chauffeur' | 'course';
};


    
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

const QuickAction = ({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress?: () => void }) => {
  const theme = useThemeColors();
  return (
    <TouchableOpacity style={[styles.quickAction, { backgroundColor: theme.surface }]} onPress={onPress}>
      <View style={[styles.quickActionIcon, { backgroundColor: color + '20' }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.quickActionLabel, { color: theme.textSecondary }]} numberOfLines={2}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

type NavigationType = BottomTabNavigationProp<MainTabParamList>;

const DashboardScreen = () => {
  const theme = useThemeColors();
  const { user } = useAuthStore();
  const navigation = useNavigation<NavigationType>();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = React.useState(false);
  

  const { data: agences } = useQuery({
    queryKey: ['agences'],
    queryFn: () => agencesApi.getAll(1),
  });

  const { data: vehicules } = useQuery({
    queryKey: ['vehicules'],
    queryFn: () => vehiculesApi.getAll(1),
  });

  const { data: chauffeurs } = useQuery({
    queryKey: ['chauffeurs'],
    queryFn: () => chauffeursApi.getAll(1),
  });

  const { data: courses } = useQuery({
    queryKey: ['courses'],
    queryFn: () => coursesApi.getAll(1),
  });
   
  const { data: transactions } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => transactionsApi.getAll(1),
  });

  const { data: depenses } = useQuery({
    queryKey: ['depenses'],
    queryFn: () => depensesApi.getAll(1),
  });

  const revenus = React.useMemo(() => {
    if (!(transactions as any)?.data){
      return '0 FC';
    } 
    const total = (transactions as any).data.reduce((sum: number, t: any) => sum + (t.montant || 0), 0);
    return `${total.toLocaleString('fr-FR')} FC`;
  }, [transactions]);
   
  const alertes = React.useMemo(() => {
    let count = 0;
    const vehiculesData = (vehicules as any)?.data;
    const depensesData = (depenses as any)?.data;
    if (vehiculesData) {
      count += vehiculesData.filter((v: any) => v.statut === 'maintenance' || v.statut === 'hors_service').length;
    }
    if (depensesData) {
      count += depensesData.length;
    }
    return count.toString();
  }, [vehicules, depenses]);
  const stats = {
    agences: (agences as any)?.total?.toString() ?? '0',
    vehicules: (vehicules as any)?.meta?.total?.toString() ?? '0',
    courses: (courses as any)?.data?.total?.toString() ?? '0',
    chauffeurs: (chauffeurs as any)?.data?.total?.toString() ?? '0',
    revenus: revenus,
    alertes: alertes,
  };

  const recentActivities = React.useMemo(() => {
    const items: RecentActivityItem[] = [];

    const agencesData = (agences as any)?.data;
    if (agencesData) {
      agencesData.forEach((item: any) => {
        items.push({
          id: item.Idagence ?? item.id,
          title: `Nouvelle agence: ${item.nom}`,
          time: item.created_at ? new Date(item.created_at).toLocaleString('fr-FR') : 'Date inconnue',
          type: 'agence',
        });
      });
    }

    const vehiculesData = (vehicules as any)?.data;
    if (vehiculesData) {
      vehiculesData.forEach((item: any) => {
        items.push({
          id: item.id,
          title: `Nouveau véhicule: ${item.immatriculation}`,
          time: item.created_at ? new Date(item.created_at).toLocaleString('fr-FR') : 'Date inconnue',
          type: 'vehicule',
        });
      });
    }

    const chauffeursData = (chauffeurs as any)?.data?.data;
    if (chauffeursData) {
      chauffeursData.forEach((item: any) => {
        items.push({
          id: item.id,
          title: `Nouveau chauffeur: ${item.name}`,
          time: item.created_at ? new Date(item.created_at).toLocaleString('fr-FR') : 'Date inconnue',
          type: 'chauffeur',
        });
      });
    }

    const coursesData = (courses as any)?.data?.data;
    if (coursesData) {
      coursesData.forEach((item: any) => {
        items.push({
          id: item.Idcource ?? item.id,
          title: `Course: ${item.nomCourse || `#${item.Idcource ?? item.id}`}`,
          time: item.created_at ? new Date(item.created_at).toLocaleString('fr-FR') : 'Date inconnue',
          type: 'course',
        });
      });
    }

    items.sort((a, b) => {
      const dateDiff = new Date(b.time).getTime() - new Date(a.time).getTime();
      if (dateDiff !== 0) return dateDiff;
      return b.id - a.id;
    });

    return items.slice(0, 5);
  }, [agences, vehicules, chauffeurs, courses]);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    queryClient.invalidateQueries({ queryKey: ['agences'] });
    queryClient.invalidateQueries({ queryKey: ['vehicules'] });
    queryClient.invalidateQueries({ queryKey: ['chauffeurs'] });
    queryClient.invalidateQueries({ queryKey: ['courses'] });
    queryClient.invalidateQueries({ queryKey: ['transactions'] });
    queryClient.invalidateQueries({ queryKey: ['depenses'] });
    setTimeout(() => setRefreshing(false), 1000);
  }, [queryClient]);

  useFocusEffect(
    React.useCallback(() => {
      onRefresh();
    }, [onRefresh])
  );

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
          <QuickAction icon="plus" label="Nouvelle agence" color={theme.primary} onPress={() => navigation.navigate('Agences')} />
          <QuickAction icon="truck-plus" label="Ajouter véhicule" color={theme.success} onPress={() => navigation.navigate('Vehicules')} />
          <QuickAction icon="routes" label="Nouvelle course" color={theme.info} onPress={() => navigation.navigate('Courses')} />
          <QuickAction icon="account-plus" label="Ajouter chauffeur" color={theme.warning} onPress={() => navigation.navigate('More')} />
        </View>
      </View>

      {/* Recent Activity */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Activité récente
        </Text>
        {recentActivities.length > 0 ? (
          recentActivities.map((activity) => (
            <View key={`${activity.type}-${activity.id}`} style={[styles.activityItem, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={[styles.activityDot, { backgroundColor: theme.primary }]} />
              <View style={styles.activityContent}>
                <Text style={[styles.activityTitle, { color: theme.text }]}>
                  {activity.title}
                </Text>
                <Text style={[styles.activityTime, { color: theme.textMuted }]}>
                  {activity.time}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            Aucune activité récente
          </Text>
        )}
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
  emptyText: { fontSize: 14, fontStyle: 'italic', paddingVertical: 8 },
});

export default DashboardScreen;