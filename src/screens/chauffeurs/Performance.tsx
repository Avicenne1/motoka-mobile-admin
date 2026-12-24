import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chauffeursApi, type RatedTrip, type ReviewFilter } from '../../api/chauffeurs';
import ChoiceRow from '../../components/ChoiceRow';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { Action, styles } from '../users/shared';

const score = (n: number | string) => Number(n).toLocaleString('fr-FR', {maximumFractionDigits: 2}) + '/5';

function Review({ trip, accountId, saved }: { trip: RatedTrip; accountId: number; saved: () => void }) {
  const t = useThemeColors();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const client = useQueryClient();
  const send = useMutation({
    mutationFn: () => chauffeursApi.evaluate(accountId, trip.Idcource, stars, comment),
    onSuccess: () => {
      saved();
      Alert.alert('Évaluation enregistrée', 'Note attribuée · ' + score(stars));
    },
    onError: e => Alert.alert('Évaluation impossible', e.message),
    onSettled: async () => {
      await Promise.all(['performance','chauffeur','chauffeurs'].map(key => client.invalidateQueries({queryKey:[key]})));
    },
  });
  return <View style={[styles.card, {backgroundColor:t.surface}]}>
    <Text style={{color:t.text, fontWeight:'700'}}>{trip.nomCourse} · #{trip.Idcource}</Text>
    <Text style={{color:t.textSecondary}}>{trip.AdresseDepart} → {trip.AdresseArrive}</Text>
    {trip.arrivee_confirme_le && <Text style={{color:t.textSecondary}}>Arrivée le {new Date(trip.arrivee_confirme_le).toLocaleString('fr-FR')}</Text>}
    {trip.note != null ? <>
      <Text style={{color:t.warning,fontWeight:'700'}}>★ {score(trip.note)}</Text>
      {!!trip.commentaire && <Text style={{color:t.text}}>{trip.commentaire}</Text>}
    </> : <>
      <View style={{flexDirection:'row'}}>
        {[1,2,3,4,5].map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={n + ' sur 5'}
          accessibilityState={{selected: stars === n}} disabled={send.isPending} onPress={() => setStars(n)}
          style={{width:44,height:46,justifyContent:'center',alignItems:'center'}}>
          <MaterialCommunityIcons name={n <= stars ? 'star' : 'star-outline'} size={30} color={n <= stars ? t.warning : t.textSecondary}/>
        </Pressable>)}
      </View>
      {!!stars && <>
        <TextInput multiline maxLength={500} editable={!send.isPending} value={comment} onChangeText={setComment}
          placeholder="Commentaire facultatif" placeholderTextColor={t.textSecondary}
          style={{padding:12,minHeight:70,textAlignVertical:'top',backgroundColor:t.background,color:t.text,borderRadius:12}}/>
        <Action label={send.isPending ? 'Enregistrement…' : 'Enregistrer · ' + score(stars)} disabled={send.isPending}
          onPress={() => Alert.alert('Confirmer la note de ' + score(stars) + ' ?', 'Cette course ne pourra plus être évaluée.', [
            {text:'Annuler',style:'cancel'}, {text:'Confirmer',onPress:()=>send.mutate()},
          ])}/>
      </>}
    </>}
  </View>;
}

export default function Performance({accountId}: {accountId:number}) {
  const t = useThemeColors();
  const user = useAuthStore(s => s.user?.id);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ReviewFilter>('toutes');
  const [ranking, setRanking] = useState(false);
  const query = useQuery({
    queryKey:['performance',user,accountId,filter,page],
    queryFn: () => chauffeursApi.performance(accountId, filter, page),
    staleTime: 0,
  });
  if (!query.data) return query.error ? <Action label="Réessayer de charger les performances" onPress={()=>query.refetch()}/>
    : <ActivityIndicator color={t.primary}/>;
  const {stats, semaines, historique, classement, perimetre} = query.data;
  const card = [styles.card,{backgroundColor:t.surface,gap:12}];
  const muted = {color:t.textSecondary};
  const heading = [styles.heading,{color:t.text}];
  return <View style={{paddingHorizontal:16,gap:12,paddingBottom:32}}>
    <View style={card}>
      <Text style={heading}>{stats.moyenne == null ? 'Aucune note' : '★ ' + score(stats.moyenne)} · {stats.notes} sur {stats.total} courses évaluées</Text>
      <Text style={{color:t.text,fontWeight:'600'}}>Départs ponctuels · {stats.mesures ? Math.round(stats.ponctuels * 100 / stats.mesures) + ' %' : 'Non mesuré'}</Text>
      <Text style={muted}>{stats.ponctuels} sur {stats.mesures} départs mesurés avec 15 min de tolérance.</Text>
      <Text style={{color:t.text,fontWeight:'600'}}>Régularité · {semaines.filter(Boolean).length}/4 semaines actives</Text>
      <View style={{flexDirection:'row',gap:6}}>
        {semaines.map((n,i)=><View key={i} style={{flex:1,alignItems:'center',backgroundColor:t.background,borderRadius:8,padding:8}}>
          <Text style={{color:n ? t.primary : t.textSecondary,fontWeight:'700'}}>{n}</Text>
        </View>)}
      </View>
      <Text style={muted}>Arrivées confirmées par période de 7 jours, de la plus ancienne à la plus récente.</Text>
      <Action label={ranking ? 'Voir les évaluations' : (perimetre === 'agence' ? 'Classement de l’agence' : 'Classement de la succursale')} onPress={()=>setRanking(!ranking)}/>
    </View>
    {ranking ? <View style={card}>
      <Text style={heading}>Top 10 · {perimetre}</Text>
      <Text style={muted}>Chauffeurs actifs classés par moyenne, puis par nombre de notes.</Text>
      {!classement.length && <Text style={muted}>Aucun chauffeur évalué.</Text>}
      {classement.map((row,i)=><View key={row.id} style={{flexDirection:'row',alignItems:'center',gap:10}}>
        <Text style={{color:t.textSecondary}}>{i+1}</Text>
        <Text style={{flex:1,color:row.id===accountId?t.primary:t.text,fontWeight:'600'}}>{row.name}</Text>
        <Text style={{color:t.text}}>{score(row.moyenne)} · {row.notes} avis</Text>
      </View>)}
    </View> : <>
      <ChoiceRow<ReviewFilter> label="Évaluations" selected={filter} select={v=>{setFilter(v);setPage(1);}}
        options={[{value:'toutes',label:'Toutes'},{value:'attente',label:'À noter'},{value:'notees',label:'Évaluées'}]}/>
      {!historique.data.length && <Text style={muted}>Aucune course terminée pour ce filtre.</Text>}
      {historique.data.map(trip=><Review key={trip.Idcource} accountId={accountId} trip={trip}
        saved={()=>{if(filter==='attente' && historique.data.length===1 && page>1) setPage(page-1);}}/>)}
      {(page>1 || historique.last_page>1) && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:6}}>
        <Action disabled={page===1} label="Précédent" onPress={()=>setPage(page-1)}/>
        <Text style={muted}>{page}/{historique.last_page}</Text>
        <Action disabled={page>=historique.last_page} label="Suivant" onPress={()=>setPage(page+1)}/>
      </View>}
    </>}
  </View>;
}
