import {Mark} from '../../components/AgencyBrand';
import {useBrand} from '../../stores/themeStore';
import StatisticsPanel from './StatisticsPanel';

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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { vehiculesApi } from '../../api/vehicules';
import { chauffeursApi } from '../../api/chauffeurs';
import { coursesApi } from '../../api/courses';
import { succursalesApi } from '../../api/succursales';
import StatCard from '../../components/cards/StatCard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../../navigation/AppNavigator';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type NavigationType = BottomTabNavigationProp<MainTabParamList>;

const AdminAgenceDashboardScreen = () => {
  const brand = useBrand();
  const theme = useThemeColors();
  const { user, role } = useAuthStore();
  const local = role === 'adminSuccursale';
  const navigation = useNavigation<NavigationType>();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = React.useState(false);

  const { data: vehicules } = useQuery({
    queryKey: ['vehicules', 'overview', user?.Idagence, user?.Idsuccursale],
    queryFn: () => vehiculesApi.getAll(1),
  });

  const { data: chauffeurs } = useQuery({
    queryKey: ['chauffeurs', 'overview', user?.Idagence, user?.Idsuccursale],
    queryFn: () => chauffeursApi.getAll(1),
  });

  const { data: courses } = useQuery({
    queryKey: ['courses', 'overview', user?.Idagence, user?.Idsuccursale],
    queryFn: () => coursesApi.getAll(1),
  });

  const { data: succursales } = useQuery({
    queryKey: ['succursales', 'overview', user?.Idagence, user?.Idsuccursale],
    queryFn: () => succursalesApi.getAll(1),
  });



  const addBranch = () => navigation.navigate('More', {
    screen: 'Succursales', initial: false, params: { screen: 'SuccursaleForm', initial: false, params: {} },
  });
  const branches = succursales?.total ?? 0;
  const steps = [
    { label: 'Agence créée', done: true, run: addBranch },
    { label: 'Ajouter la première succursale', done: branches > 0, run: addBranch },
    { label: 'Enregistrer un véhicule', done: !!vehicules?.total,
      run: () => navigation.navigate('Vehicules', { screen: 'VehiculeForm', initial: false, params: {} }) },
    { label: 'Ajouter un chauffeur', done: !!chauffeurs?.total,
      run: () => navigation.navigate('More', { screen: 'Chauffeurs', initial: false, params: { screen: 'ChauffeurForm', initial: false, params: {} } }) },
    { label: branches === 1 ? 'Ajouter la succursale d’arrivée' : 'Planifier la première course', done: !!courses?.total,
      run: branches < 2 ? addBranch : () => navigation.navigate('Courses', { screen: 'CourseForm', initial: false, params: {} }) },
  ];
  const progress = steps.filter(item => item.done).length * 20;
  const [collapsed, collapse] = React.useState(false);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    void queryClient.invalidateQueries({ queryKey: ['finance'] });
    queryClient.invalidateQueries({ queryKey: ['vehicules'] });
    queryClient.invalidateQueries({ queryKey: ['chauffeurs'] });
    queryClient.invalidateQueries({ queryKey: ['courses'] });
    queryClient.invalidateQueries({ queryKey: ['succursales'] });
    setTimeout(() => setRefreshing(false), 1000);
  }, [queryClient]);

  const stats : {
    title: string;
    value: string;
    icon: IconName;
    color: string;
    onPress: () => void;
  }[] = [
    {
      title: 'Véhicules',
      value: vehicules?.total?.toString() ?? '0',
      icon: 'truck',
      color: theme.success,
      onPress: () => navigation.navigate('Vehicules',{screen:'VehiculeList'}),
    },
    {
      title: 'Chauffeurs',
      value: chauffeurs?.total?.toString() ?? '0',
      icon: 'account-group',
      color: theme.warning,
      onPress: () => navigation.navigate('More', {screen:'Chauffeurs',initial:false,params:{screen:'ChauffeurList'}}),
    },
    {
      title: 'Courses',
      value: courses?.total?.toString() ?? '0',
      icon: 'map-marker-path',
      color: theme.info,
      onPress: () => navigation.navigate('Courses',{screen:'CourseList'}),
    },
    {
      title: 'Succursales',
      value: succursales?.total?.toString() ?? '0',
      icon: 'domain',
      color: theme.primary,
      onPress: () => navigation.navigate('More', {screen:'Succursales',initial:false,params:{screen:'SuccursaleList'}}),
    },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        {brand && <Mark name={brand.nom} uri={brand.logo} color={theme.primary}/>}
        <View style={{flex:1,marginHorizontal:12}}>
          <Text style={[styles.greeting, { color: theme.textSecondary }]}>
            Bonjour,
          </Text>
          <Text style={[styles.userName, { color: theme.text }]}>
            {user?.name || 'Admin Agence'}
          </Text>
          {user?.Idagence ? (
            <Text style={[styles.agenceName, { color: theme.textMuted }]}>
              {brand?.nom??('Agence #'+user.Idagence)}{local ? ' · ' + (succursales?.data[0]?.nom ?? 'Ma succursale') : ''}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.avatar, { backgroundColor: theme.primary }]}
          onPress={() => navigation.navigate('More')}
        >
          <MaterialCommunityIcons name='dots-vertical' size={24} color='#fff' />
        </TouchableOpacity>
      </View>

      {role === 'adminAgence' && vehicules && chauffeurs && succursales && courses && !courses.total &&
        <View style={{ marginTop: 16, marginHorizontal: 16, backgroundColor: theme.surface, padding: 16, borderRadius: 18, gap: 12 }}>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: !collapsed }}
            onPress={() => collapse(!collapsed)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: theme.text, fontWeight: '700', flex: 1, fontSize: 16 }}>Configurer mon agence</Text>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>{progress} %</Text>
            <MaterialCommunityIcons name={collapsed ? 'chevron-down' : 'chevron-up'} size={22} color={theme.textSecondary}/>
          </TouchableOpacity>
          <View style={{ height: 6, borderRadius: 6, backgroundColor: theme.surfaceVariant }}>
            <View style={{ height: 6, borderRadius: 6, width: `${progress}%`, backgroundColor: theme.primary }}/>
          </View>
          {!collapsed && steps.map((item, index) => <TouchableOpacity key={index} disabled={item.done} onPress={item.run}
            style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 6 }}>
            <MaterialCommunityIcons name={item.done ? 'check-circle' : 'circle-outline'} size={22} color={item.done ? theme.success : theme.primary}/>
            <Text style={{ flex: 1, color: item.done ? theme.textSecondary : theme.text }}>{item.label}</Text>
            {!item.done && <MaterialCommunityIcons name="chevron-right" color={theme.textMuted} size={20}/>}
          </TouchableOpacity>)}
          {!collapsed && branches < 2 && <Text style={{ color: theme.textSecondary }}>Prévoyez deux succursales distinctes pour le départ et l’arrivée.</Text>}
        </View>}
      <Text style={{ marginHorizontal: 16, marginTop: 14, fontWeight: '600', color: theme.text }}>Vue d’ensemble · Toutes périodes</Text>
      <View style={styles.statsGrid}>
        {stats.map((stat) => (
          <StatCard
            key={stat.title}
            title={stat.title}
            value={stat.value}
            icon={stat.icon}
            color={stat.color}
            onPress={stat.onPress}
          />
        ))}
      </View>


      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Actions rapides
        </Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: theme.surface }]}
            onPress={() => navigation.navigate('Vehicules', {screen:'VehiculeForm',initial:false,params:{}})}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: theme.success + '20' }]}>
              <MaterialCommunityIcons name='truck-plus' size={20} color={theme.success} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textSecondary }]}>
              Ajouter véhicule
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: theme.surface }]}
            onPress={() => navigation.navigate('Courses', {screen:'CourseForm',initial:false,params:{}})}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: theme.info + '20' }]}>
              <MaterialCommunityIcons name='routes' size={20} color={theme.info} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textSecondary }]}>
              Nouvelle course
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: theme.surface }]}
            onPress={() => navigation.navigate('More', {screen:'Chauffeurs',initial:false,params:{screen:'ChauffeurForm',initial:false,params:{}}})}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: theme.warning + '20' }]}>
              <MaterialCommunityIcons name='account-plus' size={20} color={theme.warning} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textSecondary }]}>
              Ajouter chauffeur
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: theme.surface }]}
            onPress={() => navigation.navigate('More', {screen:'Succursales',initial:false,params:local ? {screen:'SuccursaleList'} : {screen:'SuccursaleForm',initial:false,params:{}}})}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: theme.primary + '20' }]}>
              <MaterialCommunityIcons name={local ? 'domain' : 'domain-plus'} size={20} color={theme.primary} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textSecondary }]}>
              {local ? 'Ma succursale' : 'Nouvelle succursale'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      <StatisticsPanel />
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
  greeting: { fontSize: 14 },
  userName: { fontSize: 20, fontWeight: 'bold', marginTop: 4 },
  agenceName: { fontSize: 12, marginTop: 2 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  section: { paddingHorizontal: 16, marginBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  quickAction: {
    width: '23%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 1,
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickActionLabel: { fontSize: 11, textAlign: 'center' },
});

export default AdminAgenceDashboardScreen;
