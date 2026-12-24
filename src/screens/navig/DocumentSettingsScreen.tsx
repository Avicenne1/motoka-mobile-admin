import React,{useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {File,Paths} from 'expo-file-system';
import * as Print from 'expo-print';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import type {MoreStackParamList} from '../../navigation/AppNavigator';
import {apiClient} from '../../api/client';
import {previewDocument,type CommercialTexts,type CommercialType,type DocumentSettings} from '../../api/documents';
import {useThemeColors} from '../../stores/themeStore';
import {Mark,useIdentity} from '../../components/AgencyBrand';
import ChoiceRow from '../../components/ChoiceRow';
import FormField from '../../components/forms/FormField';
import {Action,styles} from '../users/shared';

const types={billet:'Billet',recu:'Reçu billet','recu-colis':'Reçu colis',colis:'Bordereau'};
const labels:CommercialTexts={entete:'En-tête',coordonnees:'Coordonnées imprimées',mention:'Mention commerciale',
  merci:'Remerciement',pied:'Pied de page',billet:'Consigne sur les billets',recu:'Consigne commune aux reçus',colis:'Consigne sur les bordereaux'};
const address=(id:number)=>'/agences/'+id+'/documents';
const key=(id:number)=>['document-settings',id];

function Editor({id,published,refresh}:{id:number;published:DocumentSettings;refresh:()=>void}) {
  const t=useThemeColors();
  const client=useQueryClient();
  const {data:brand}=useIdentity(id);
  const [base,setBase]=useState(published);
  const [texts,set]=useState(base.textes);
  const [type,select]=useState<CommercialType>('billet');
  const specific=type==='recu-colis'?'recu':type;
  const [printing,wait]=useState(false);
  const conflict=published.version!==base.version;
  const dirty=Object.keys(texts).some(k=>texts[k as keyof CommercialTexts]!==base.textes[k as keyof CommercialTexts]);
  const card=[styles.card,{backgroundColor:t.surface,gap:12}];
  const muted={color:t.textSecondary};
  const heading=[styles.heading,{color:t.text}];
  function reset(next:DocumentSettings){setBase(next);set(next.textes);}
  const save=useMutation({
    mutationFn:async()=>(await apiClient.post<{data:DocumentSettings}>(address(id),{version:base.version,textes:texts})).data.data,
    onSuccess:data=>{
      client.setQueryData(key(id),data);reset(data);
      Alert.alert('Textes publiés','Ils seront utilisés à chaque nouvelle génération de PDF.');
    },
    onError:e=>{Alert.alert('Publication impossible',e.message);refresh();},
  });
  const busy=printing||save.isPending;
  function field(k:keyof CommercialTexts) {
    return <FormField label={labels[k]+' · '+texts[k].length+'/'+base.limites[k]} value={texts[k]}
      maxLength={base.limites[k]} onChangeText={v=>{if(!busy)set(old=>({...old,[k]:v}));}}/>;
  }
  async function preview(){
    wait(true);
    try {
      const bytes=await previewDocument(id,type,texts);
      const file=new File(Paths.cache,'motoka-specimen-'+id+'-'+Date.now()+'.pdf');
      file.write(bytes);
      try {await Print.printAsync({uri:file.uri});}
      finally {setTimeout(()=>{try {if(file.exists) file.delete();}catch{}},300000);}
    } catch(e) {
      if(e instanceof Error && /cancel|annul/i.test(e.message)) return;
      Alert.alert('Aperçu indisponible',e instanceof Error?e.message:'Réessayez après actualisation.');
    } finally {wait(false);}
  }
  return <>
    <View style={card}>
      <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
        <Mark name={base.nom} color={t.primary} uri={brand?.logo}/>
        <View style={{flex:1}}>
          <Text style={heading}>{base.nom}</Text>
          <Text style={muted}>{dirty?'Modifications non publiées':'Version publiée · '+base.version}</Text>
        </View>
      </View>
      <Text style={muted}>Le logo et la couleur publiés sont repris automatiquement. Laissez les textes facultatifs vides pour les masquer.</Text>
    </View>
    <View style={card}>
      <Text style={heading}>Sur tous les documents clients</Text>
      {field('entete')}
      {field('coordonnees')}
      <Text style={muted}>Si le champ est vide, les coordonnées de l’agence sont reprises{base.contact?' · '+base.contact:'.'}</Text>
      {field('mention')}
      {field('merci')}
      {field('pied')}
    </View>
    <View style={card}>
      <ChoiceRow label="Personnaliser et prévisualiser" selected={type} select={select}
        options={(Object.keys(types) as CommercialType[]).map(value=>({value,label:types[value]}))}/>
      {field(specific)}
      <Text style={muted}>L’aperçu utilise les textes en cours et des données fictives. Fermez la fenêtre d’impression pour revenir sans imprimer.</Text>
      <Action label={printing?'Préparation du spécimen…':'Aperçu PDF · '+types[type]} onPress={preview} disabled={busy}/>
    </View>
    {conflict && <Text style={{color:t.error}}>Une autre version a été publiée. Rechargez avant de poursuivre.</Text>}
    <Action label="Publier les textes" disabled={!dirty||busy||conflict} onPress={()=>Alert.alert('Publier pour '+base.nom+' ?',
      'Les PDF générés ou réédités utiliseront ces textes pour les quatre formats commerciaux.',
      [{text:'Annuler'},{text:'Publier',onPress:()=>save.mutate()}])}/>
    {(dirty||conflict) && <TouchableOpacity accessibilityRole="button" disabled={busy} style={{padding:14,alignItems:'center'}}
      onPress={()=>reset(published)}><Text style={{color:t.primary,fontWeight:'700'}}>Revenir aux textes publiés</Text></TouchableOpacity>}
  </>;
}

export default function DocumentSettingsScreen({route}:NativeStackScreenProps<MoreStackParamList,'DocumentSettings'>) {
  const t=useThemeColors();
  const id=route.params.agency;
  const q=useQuery({queryKey:key(id),queryFn:async()=>(await apiClient.get<{data:DocumentSettings}>(address(id))).data.data,
    staleTime:0,retry:false});
  return <ScrollView style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {q.data?<Editor key={id} id={id} published={q.data} refresh={()=>q.refetch()}/>:q.error?
      <Action label={q.error.message+' · Réessayer'} onPress={()=>q.refetch()}/>:<ActivityIndicator color={t.primary}/>}
  </ScrollView>;
}
