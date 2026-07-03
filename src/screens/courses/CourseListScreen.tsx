// src/screens/courses/CourseListScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useThemeColors } from '../../stores/themeStore';
import { coursesApi } from '../../api/courses';
import { Course, StatutCourseEnum } from '../../types/models';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CourseStackParamList } from '../../navigation/AppNavigator';

const CourseItem = ({ 
  course, 
  onPress 
}: { 
  course: Course; 
  onPress: () => void;
}) => {
  const theme = useThemeColors();
  
  const statusColors = {
    en_attente: theme.warning,
    en_cours: theme.info,
    termine: theme.success,
    annulee: theme.error,
  };

  const statusLabels = {
    en_attente: 'En attente',
    en_cours: 'En cours',
    termine: 'Terminée',
    annulee: 'Annulée',
  };


  return (
    <TouchableOpacity
      style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.itemHeader}>
        <View style={[styles.iconContainer, { backgroundColor: theme.primary + '20' }]}>
          <MaterialCommunityIcons name="map-marker-path" size={20} color={theme.primary} />
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemTitle, { color: theme.text }]} numberOfLines={1}>
            {course.nomCourse}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.textSecondary }]}>
            {course.AdresseDepart || 'Départ non défini'} → {course.AdresseArrive || 'Arrivée non définie'}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: statusColors[course.statut_enum] + '20' }]}>
          <Text style={[styles.badgeText, { color: statusColors[course.statut_enum] }]}>
            {statusLabels[course.statut_enum]}
          </Text>
        </View>
      </View>
      <View style={styles.itemFooter}>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="cash" size={12} /> {course.PrixReel?.toLocaleString() || 'N/A'} FCFA
        </Text>
        <Text style={[styles.itemMeta, { color: theme.textMuted }]}>
          <MaterialCommunityIcons name="map-marker-distance" size={12} /> {course.Distance_Km || 'N/A'} km
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const CourseListScreen = () => {
  const theme = useThemeColors();
  const queryClient = useQueryClient();
  const navigation = useNavigation<NativeStackNavigationProp<CourseStackParamList>>();
  const [page, setPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState<string | undefined>(undefined);
  const [newCourse, setNewCourse] = useState<{
    nomCourse: string;
    client_id: string;
    departureTime: string;
    passengers: string;
    Idagence: string;
    Idvehicule: string;
    Idchauffeur: string;
    PrixReel: string;
    AdresseDepart: string;
    AdresseArrive: string;
    PrixEstime: string;
    statut_enum: StatutCourseEnum;   
  }>({
    nomCourse: '',
    client_id: '',
    departureTime: '',
    passengers: '',
    Idagence: '',
    Idvehicule: '',
    Idchauffeur: '',
    PrixReel: '',
    AdresseDepart:'',
    AdresseArrive:'',
    PrixEstime: '',
    statut_enum: 'en_attente',       
  });


  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['courses', page, filterStatus],
    queryFn: () => coursesApi.getAll(page, filterStatus),
  });

  const createMutation = useMutation({
    mutationFn: coursesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      setNewCourse({
        nomCourse: '',
        client_id: '',
        departureTime: '',
        passengers: '',
        Idagence: '',
        Idvehicule: '',
        Idchauffeur: '',
        PrixReel: '',
        AdresseDepart: '',
        AdresseArrive: '',
        PrixEstime: '',
        statut_enum: 'en_attente'
      }
      );
    },
  });

  const courses = data?.data || [];

  const loadMore = () => {
    if (data && page < data.last_page) {
      setPage(page + 1);
    }
  };

 const handleCreate = () => {
  createMutation.mutate({
    nomCourse: newCourse.nomCourse,
    AdresseDepart: newCourse.AdresseDepart,   // ⚠️ obligatoire
    AdresseArrive: newCourse.AdresseArrive,   // ⚠️ obligatoire
    PrixEstime: newCourse.PrixEstime ? parseFloat(newCourse.PrixEstime) : 0,
    Idclient: parseInt(newCourse.client_id),
    departureTime: newCourse.departureTime || undefined,
    passengers: newCourse.passengers ? parseInt(newCourse.passengers) : undefined,
    Idagence: newCourse.Idagence ? parseInt(newCourse.Idagence) : undefined,
    Idvehicule: newCourse.Idvehicule ? parseInt(newCourse.Idvehicule) : undefined,
    Idchauffeur:parseInt(newCourse.Idchauffeur),
    PrixReel: newCourse.PrixReel ? parseFloat(newCourse.PrixReel) : undefined,
    statut_enum: newCourse.statut_enum, 
  });
};

  const filterButtons: { label: string; value: StatutCourseEnum | undefined }[] = [
  { label: 'Toutes', value: undefined },
  { label: 'Attente', value: 'en_attente' },
  { label: 'En cours', value: 'en_cours' },
  { label: 'Terminées', value: 'termine' },
  { label: 'Annulées', value: 'annulee' },
];

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons name="routes" size={64} color={theme.textMuted} />
      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
        Aucune course trouvée
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { backgroundColor: theme.surface }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Courses</Text>
        <TouchableOpacity 
          style={[styles.addButton, { backgroundColor: theme.primary }]} 
          onPress={() => navigation.navigate('CourseForm')}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={styles.filterContainer}
        contentContainerStyle={styles.filterContent}
      >
        {filterButtons.map((btn) => (
          <TouchableOpacity
            key={btn.label}
            style={[
              styles.filterButton,
              { 
                backgroundColor: filterStatus === btn.value ? theme.primary : theme.surfaceVariant,
                borderColor: theme.border,
              },
            ]}
            onPress={() => {
              setFilterStatus(btn.value);
              setPage(1);
            }}
          >
            <Text style={[
              styles.filterText,
              { color: filterStatus === btn.value ? '#fff' : theme.textSecondary },
            ]}>
              {btn.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {isLoading ? (
        <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
      ) : (
        <FlatList
          data={courses}
          keyExtractor={(item) => item.Idcource.toString()}
          renderItem={({ item }) => (
            <CourseItem course={item} onPress={() => navigation.navigate('CourseDetail', { courseId: item.Idcource })} />
          )}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={renderEmpty}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Nouvelle course
              </Text>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Nom de la course *</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newCourse.nomCourse}
                onChangeText={(text) => setNewCourse({ ...newCourse, nomCourse: text })}
                placeholder="Livraison Dakar"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Client ID</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newCourse.client_id}
                onChangeText={(text) => setNewCourse({ ...newCourse, client_id: text })}
                placeholder="5"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Agence ID *</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newCourse.Idagence}
                onChangeText={(text) => setNewCourse({ ...newCourse, Idagence: text })}
                placeholder="1"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Véhicule ID</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newCourse.Idvehicule}
                onChangeText={(text) => setNewCourse({ ...newCourse, Idvehicule: text })}
                placeholder="3"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Chauffeur ID</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newCourse.Idchauffeur}
                onChangeText={(text) => setNewCourse({ ...newCourse, Idchauffeur: text })}
                placeholder="4"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />

              <Text style={[styles.label, { color: theme.textSecondary }]}>Prix réel (FCFA)</Text>
              <TextInput
                style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }]}
                value={newCourse.PrixReel}
                onChangeText={(text) => setNewCourse({ ...newCourse, PrixReel: text })}
                placeholder="25000"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
              />
            </ScrollView>

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: theme.primary }]}
              onPress={handleCreate}
              disabled={createMutation.isPending || !newCourse.nomCourse || !newCourse.Idagence}
            >
              {createMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Créer</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: 'bold' },
  addButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  filterContainer: { maxHeight: 50 },
  filterContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  filterButton: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  filterText: { fontSize: 12, fontWeight: '500' },
  list: { padding: 12 },
  item: { padding: 16, borderRadius: 12, borderWidth: 1, elevation: 1 },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  itemContent: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  itemSubtitle: { fontSize: 13 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '500' },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  itemMeta: { fontSize: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 16, marginTop: 16 },
  loader: { flex: 1, justifyContent: 'center' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  modalBody: { marginBottom: 20 },
  label: { fontSize: 14, marginBottom: 6, marginTop: 12 },
  input: { height: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
  submitButton: { height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default CourseListScreen;

