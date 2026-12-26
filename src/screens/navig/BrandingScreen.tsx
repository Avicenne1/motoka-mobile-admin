import {AgencyReviews} from '../auth/AgencyFeedback';
import React,{useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {MoreStackParamList} from '../../navigation/AppNavigator';
import {apiClient} from '../../api/client';
import {useAuthStore} from '../../stores/authStore';
import {type Identity,themeFor,useThemeColors,useThemeStore} from '../../stores/themeStore';
import {palettes} from '../../stores/brandColors';
import {brandKey,Mark,useIdentity} from '../../components/AgencyBrand';
import ChoiceRow from '../../components/ChoiceRow';
import FormField from '../../components/forms/FormField';
import {Action,ScopeFields,styles} from '../users/shared';

function Editor({identity,reload}:{identity:Identity;reload:()=>void}) {
  const theme=useThemeColors();
  const client=useQueryClient();
  const [base,setBase]=useState(identity);
  const [hex,color]=useState(base.couleur_primaire);
  const [intro,describe]=useState(base.presentation_publique??'');
  const [publish,allow]=useState(!!base.logo_public);
  const [picture,pick]=useState<ImagePicker.ImagePickerAsset|null>();
  const [choosing,busy]=useState(false);
  const dark=useThemeStore(s=>s.isDark);
  const [mode,select]=useState(dark?'dark':'light');
  const valid=/^#[0-9A-F]{6}$/.test(hex);
  const preview=themeFor(mode==='dark',valid?hex:base.couleur_primaire);
  const uri=picture===undefined?base.logo:picture?.uri;
  const dirty=intro!==(base.presentation_publique??'') || publish!==!!base.logo_public || picture!==undefined || base.couleur_primaire!==hex;
  const conflict=identity.version!==base.version;
  const card=[styles.card,{backgroundColor:theme.surface}];
  const muted={color:theme.textSecondary};
  function reset(data:Identity) {
    setBase(data);color(data.couleur_primaire);pick(undefined);
    describe(data.presentation_publique??'');allow(!!data.logo_public);
  }
  async function choose() {
    busy(true);
    try {
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.9});
      if(result.canceled) return;
      const image=result.assets[0];
      if((image.fileSize??0)>2097152 || Math.max(image.width,image.height)>2400) {
        Alert.alert('Logo trop grand','Choisissez une image de 2 Mo et 2 400 pixels par côté maximum.');
        return;
      }
      pick(image);
      allow(false);
    } catch {
      Alert.alert('Sélection impossible','Vérifiez l’accès à vos photos.');
    } finally {busy(false);}
  }
  const save=useMutation({
    mutationFn:async()=>{
      const form=new FormData();
      form.append('version',base.version);
      form.append('presentation_publique',intro.trim());
      form.append('logo_public',publish && !!uri?'1':'0');
      form.append('couleur_primaire',hex);
      if(picture===null) form.append('retirer_logo','1');
      else if(picture) form.append('logo',{uri:picture.uri,type:picture.mimeType||'image/jpeg',name:picture.fileName||'logo.jpg'} as any);
      return (await apiClient.post<{data:Identity}>('/agences/'+base.Idagence+'/identite',form,
        {headers:{'Content-Type':'multipart/form-data'}})).data.data;
    },
    onSuccess:data=>{
      client.setQueryData(brandKey(data.Idagence),data);
      reset(data);
      void client.invalidateQueries({queryKey:['agences']});
      void client.invalidateQueries({queryKey:['directory']});
      Alert.alert('Identité enregistrée','La mise à jour est disponible pour l’équipe et les prochains documents.');
    },
    onError:e=>{Alert.alert('Enregistrement impossible',e.message);reload();},
  });
  const locked=save.isPending||choosing;
  return <>
    <View style={card}>
      <ChoiceRow label="Aperçu de l’accueil" selected={mode} select={select}
        options={[{value:'light',label:'Clair'},{value:'dark',label:'Sombre'}]}/>
      <View style={{backgroundColor:preview.background,padding:14,gap:14,borderRadius:16,borderWidth:1,borderColor:preview.border}}>
        <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <Mark name={base.nom} uri={uri} color={preview.primary} size={60}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:preview.textSecondary}}>Tableau de bord</Text>
            <Text style={[styles.heading,{color:preview.text}]}>{base.nom}</Text>
          </View>
        </View>
        <View style={{backgroundColor:preview.surface,borderRadius:12,padding:12,gap:10}}>
          <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
            <Icon name="bus" size={22} color={preview.primary}/>
            <Text style={{color:preview.text,fontWeight:'700',flexShrink:1}}>Beni → Butembo</Text>
          </View>
          <View style={{backgroundColor:preview.primary,borderRadius:10,padding:12,alignItems:'center'}}>
            <Text style={{fontWeight:'700',color:'white'}}>Voir la course</Text>
          </View>
        </View>
      </View>
      <Text style={muted}>Exemple de course. Le choix du mode ici ne change pas vos préférences.</Text>
    </View>
    <View style={card}>
      <Text style={[styles.heading,{color:theme.text}]}>Logo</Text>
      <Text style={muted}>PNG ou JPEG · 2 Mo maximum · 2 400 pixels par côté</Text>
      <Action label={uri?'Changer le logo':'Choisir un logo'} disabled={locked} onPress={choose}/>
      {!!uri && <TouchableOpacity accessibilityRole="button" disabled={locked} onPress={()=>pick(base.logo?null:undefined)}
        style={{padding:12,alignItems:'center'}}><Text style={{color:theme.error}}>Retirer le logo</Text></TouchableOpacity>}
    </View>
    <View style={card}>
      <Text style={[styles.heading,{color:theme.text}]}>Couleur principale</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'}}>
        {palettes.map(([name,value])=><TouchableOpacity key={value} disabled={locked} accessibilityRole="radio"
          accessibilityState={{checked:value===hex}} accessibilityLabel={name} onPress={()=>color(value)}
          style={{width:'25%',alignItems:'center',gap:5,paddingVertical:9}}>
          <View style={{backgroundColor:value,width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'}}>
            {value===hex && <Icon name="check" size={26} color="#fff"/>}
          </View>
          <Text style={{color:theme.text,fontSize:12,textAlign:'center'}}>{name}</Text>
        </TouchableOpacity>)}
      </View>
      <FormField label="Code couleur personnalisé" value={hex} onChangeText={v=>{if(!locked)color(v.toUpperCase());}}
        maxLength={7} error={valid?undefined:'Utilisez six chiffres hexadécimaux après #, par exemple #047857.'}/>
      <Text style={muted}>La luminosité des accents s’adapte au mode d’affichage. Les couleurs de sécurité restent inchangées.</Text>
    </View>
    <View style={card}>
      <Text style={[styles.heading,{color:theme.text}]}>Fiche voyageur</Text>
      <Text style={muted}>L’agence apparaît dans l’annuaire dès qu’un départ public est disponible. Le nom, la couleur et les conditions sont visibles. Ne saisissez ici que des informations publiques.</Text>
      <FormField label={'Présentation publique · '+intro.length+'/400'} value={intro} maxLength={400} multiline editable={!locked}
        placeholder="Nos lignes au départ de Beni et nos services à bord" onChangeText={describe}/>
      {!!uri && <ChoiceRow label="Visibilité du logo" selected={publish?'oui':'non'} select={v=>{if(!locked) allow(v==='oui');}}
        options={[{value:'non',label:'Interne et PDF'},{value:'oui',label:'Aussi dans l’annuaire'}]}/>}
    </View>
    {conflict && <Text style={{color:theme.error}}>Une nouvelle version est disponible. Rechargez avant de modifier.</Text>}
    <Action label={save.isPending?'Enregistrement…':'Enregistrer pour l’agence'} disabled={locked||!dirty||!valid||conflict}
      onPress={()=>Alert.alert('Appliquer à '+base.nom+' ?',picture===null?'Le logo sera retiré de l’application et des prochains documents.':
        `La présentation et la couleur seront publiques dès qu’un départ sera publié. ${publish && uri ? 'Le logo sera également visible dans l’annuaire.' : 'Le logo restera privé.'}`,
        [{text:'Annuler'},{text:'Enregistrer',onPress:()=>save.mutate()}])}/>
    {(dirty||conflict) && <Action label={conflict?'Recharger la version publiée':'Annuler les modifications'} disabled={locked} onPress={()=>reset(identity)}/>}
  </>;
}

export default function BrandingScreen({route,navigation}:NativeStackScreenProps<MoreStackParamList,'Branding'>) {
  const {user,role}=useAuthStore();
  const t=useThemeColors();
  const [agency,choose]=useState(String(role==='superAdmin'?route.params?.agency??'':user?.Idagence??''));
  const query=useIdentity(Number(agency));
  return <ScrollView style={{backgroundColor:t.background}} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    {role==='superAdmin' && <ScopeFields agency={agency} branch="" hideBranch onAgency={choose} onBranch={()=>{}}/>}
    {!!agency && <TouchableOpacity accessibilityRole="button" onPress={()=>navigation.navigate('DocumentSettings',{agency:Number(agency)})}
      style={[styles.card,{backgroundColor:t.surface,flexDirection:'row',alignItems:'center',gap:12}]}>
      <Icon name="file-document-edit-outline" size={26} color={t.primary}/>
      <View style={{flex:1}}>
        <Text style={{color:t.text,fontWeight:'700'}}>Documents commerciaux</Text>
        <Text style={{color:t.textSecondary}}>Billets, reçus et bordereaux · Textes et aperçu PDF</Text>
      </View>
      <Icon name="chevron-right" color={t.textSecondary} size={22}/>
    </TouchableOpacity>}
    {query.data && (role==='adminAgence'||role==='superAdmin') && <AgencyReviews key={agency} id={query.data.Idagence}/>}
    {query.isLoading?<ActivityIndicator color={t.primary}/>:query.data?
      <Editor key={agency} identity={query.data} reload={()=>query.refetch()}/>:
      query.error?<Action label={query.error.message+' · Réessayer'} onPress={()=>query.refetch()}/>:null}
  </ScrollView>;
}
