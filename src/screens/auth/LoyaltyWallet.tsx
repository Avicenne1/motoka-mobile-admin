import {benefit,type Milestone} from '../../api/rewards';
import React,{useState} from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View} from 'react-native';
import {useQuery} from '@tanstack/react-query';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {apiClient} from '../../api/client';
import {useThemeColors} from '../../stores/themeStore';
import {Action,styles} from '../users/shared';

type Wallet={
  programme_actif:boolean;recompenses:Milestone[];
  cartes:{id:number;nom:string;solde:number}[];
  agence:number|null;last_page:number;
  data:{id:number;points:number;utilises:number;course:string;credite_le:string;expire_le:string|null;expire:boolean}[];
};
const day=(date:string)=>new Date(date).toLocaleDateString('fr-FR');

export default function LoyaltyWallet({token,id,initiallyOpen=false}:{token:string;id:number;initiallyOpen?:boolean}){
  const t=useThemeColors();
  const [open,toggle]=useState(initiallyOpen);
  const [agency,choose]=useState<number>();
  const [page,go]=useState(1);
  const q=useQuery({queryKey:['traveller','loyalty',id,agency,page],enabled:open,retry:false,gcTime:0,staleTime:0,
    queryFn:async()=> (await apiClient.get<Wallet>('/voyageur/fidelite',{
      headers:{Authorization:'Bearer '+token},params:{agence:agency,page},
    })).data});
  const card=q.data?.cartes.find(c=>c.id===q.data?.agence);
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>toggle(!open)}
      style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:10}}>
      <Icon name="star-circle-outline" size={26} color={t.primary}/>
      <Text style={[styles.heading,{color:t.text,flex:1}]}>Ma fidélité</Text>
      <Icon name={open?'chevron-up':'chevron-down'} size={22} color={t.textSecondary}/>
    </Pressable>
    {open && (q.error?<Action label="Recharger mes cartes" onPress={()=>q.refetch()}/>:!q.data?<ActivityIndicator color={t.primary}/>:
      !card?<Text style={{color:t.textSecondary}}>Votre première carte apparaîtra après un voyage payé et contrôlé auprès d’une agence participante.</Text>:<>
        {q.data.cartes.length>1 && <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {q.data.cartes.map(c=><Pressable key={c.id} onPress={()=>{choose(c.id);go(1);}}
            style={{padding:12,marginRight:8,borderRadius:22,borderWidth:1,borderColor:c.id===card.id?t.primary:t.textSecondary}}>
            <Text style={{color:c.id===card.id?t.primary:t.text}}>{c.nom}</Text>
          </Pressable>)}
        </ScrollView>}
        <View style={{borderRadius:18,padding:18,backgroundColor:t.background,gap:6,borderLeftWidth:4,borderLeftColor:t.primary}}>
          <Text style={{color:t.text,fontWeight:'700'}}>{card.nom}</Text>
          <Text style={{color:t.primary,fontSize:28,fontWeight:'800'}}>{card.solde} points</Text>
          <Text style={{color:t.textSecondary}}>Solde valable dans cette agence</Text>
        </View>
        <Text style={[styles.heading,{color:t.text}]}>Récompenses</Text>
        {!q.data.programme_actif?<Text style={{color:t.textSecondary}}>Programme suspendu. Vos points conservent leur validité.</Text>:
          !q.data.recompenses?.length?<Text style={{color:t.textSecondary}}>Aucune offre publiée pour le moment.</Text>:<>
          {q.data.recompenses.map(r=><View key={r.id} style={{backgroundColor:t.background,borderRadius:14,padding:14,gap:6}}>
            <Text style={{fontWeight:'700',color:t.text}}>{r.nom} · {r.points} pts</Text>
            <Text style={{color:t.text}}>{benefit(r)}</Text>
            <View style={{height:6,borderRadius:4,backgroundColor:t.surface,overflow:'hidden'}}>
              <View style={{height:6,width:((1-r.manquants/r.points)*100)+'%' as `${number}%`,backgroundColor:t.primary}}/>
            </View>
            <Text style={{color:t.primary}}>{r.manquants?'Encore '+r.manquants+' pts':'Palier atteint'}</Text>
          </View>)}
          <Text style={{color:t.textSecondary}}>Utilisez une offre sur une réservation individuelle avant le paiement au guichet.</Text>
        </>}
        <Text style={[styles.heading,{color:t.text}]}>Historique des points</Text>
        {q.data.data.map(r=><View key={r.id} style={{gap:4}}>
          <Text style={{color:t.text,fontWeight:'700'}}>+{r.points} points · {r.course}</Text>
          {!!Number(r.utilises) && <Text style={{color:t.textSecondary}}>{r.utilises} pts réservés ou utilisés</Text>}
          <Text style={{color:t.textSecondary}}>{day(r.credite_le)} · {r.expire?'Expirés':r.expire_le?'Valables jusqu’au '+day(r.expire_le):'Sans expiration'}</Text>
        </View>)}
        {q.data.last_page>1 && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <Action label="Retour" disabled={page===1} onPress={()=>go(page-1)}/>
          <Text style={{color:t.text}}>{page} / {q.data.last_page}</Text>
          <Action label="Suite" disabled={page>=q.data.last_page} onPress={()=>go(page+1)}/>
        </View>}
      </>)}
  </View>;
}
