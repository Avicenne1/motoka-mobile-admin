import React, {useState} from 'react';
import {Alert, Text, View} from 'react-native';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {vehiculesApi} from '../../api/vehicules';
import SeatMap from '../../components/SeatMap';
import ChoiceRow from '../../components/ChoiceRow';
import type {Layout,SeatPlan} from '../../types/models';
import {useThemeColors} from '../../stores/themeStore';
import {defaultLayout} from '../courses/seatStates';
import {Action,styles} from '../users/shared';

export default function VehicleSeats({id,capacity,plan,manage}:{
  id:number;capacity:number;plan?:SeatPlan|null;manage:boolean;
}) {
  const t = useThemeColors();
  const client = useQueryClient();
  const [draft,setDraft] = useState<SeatPlan|null>(null);
  const current = draft ?? plan ?? {disposition:defaultLayout(capacity),bloques:[]};
  const save = useMutation({
    mutationFn:(value:SeatPlan)=>vehiculesApi.savePlan(id,value),
    onSuccess:async()=>{
      await Promise.all(['vehicule','vehicules','course','courses'].map(key=>client.invalidateQueries({queryKey:[key]})));
      setDraft(null);
      Alert.alert('Plan enregistré','La billetterie utilise désormais ce plan.');
    },
    onError:e=>Alert.alert('Plan non enregistré',e.message),
  });
  const editable = manage && capacity>0 && !save.isPending;
  return <View style={[styles.card,{backgroundColor:t.surface,gap:14}]}>
    <Text style={[styles.heading,{color:t.text}]}>Plan des sièges · {capacity-current.bloques.length}/{capacity} utilisables</Text>
    {editable && <>
      <Text style={{color:t.textSecondary}}>Choisissez le nombre de places à gauche et à droite de l’allée. Touchez un siège pour le bloquer ou le rétablir sur toutes les courses en attente.</Text>
      <ChoiceRow<Layout> label="Rangées" selected={current.disposition}
        options={(['1+1','1+2','2+1','2+2','2+3'] as const).map(value=>({label:value,value}))}
        select={disposition=>setDraft({...current,disposition})}/>
    </>}
    <SeatMap configure capacity={capacity} plan={current} toggle={editable?n=>setDraft({...current,
      bloques:current.bloques.includes(n)?current.bloques.filter(v=>v!==n):[...current.bloques,n]}):undefined}/>
    {manage && !!draft && <>
      <Action label={save.isPending?'Enregistrement…':'Enregistrer le plan'} disabled={!editable} onPress={()=>save.mutate(draft)}/>
      <Action label="Annuler les modifications" disabled={!editable} onPress={()=>setDraft(null)}/>
    </>}
  </View>;
}
