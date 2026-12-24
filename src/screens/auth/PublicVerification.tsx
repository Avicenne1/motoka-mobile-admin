import {ShareParcel} from '../../components/ShareParcel';
import React,{useRef,useState} from 'react';
import {Keyboard,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {CameraView,useCameraPermissions} from 'expo-camera';
import {useIsFocused} from '@react-navigation/native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {AuthStackParamList} from '../../navigation/AppNavigator';
import {useThemeColors} from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import {Action,styles} from '../users/shared';
import {verify,labels,steps,type Result} from '../../api/verification';

const date=(value:string)=>new Date(value).toLocaleString('fr-FR',{
  timeZone:'Africa/Lubumbashi',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',
})+' (Lubumbashi)';

function Status({item}:{item:Result}) {
  const t=useThemeColors();
  const index=steps.findIndex(step=>step===item.etat);
  const color=item.etat==='valide'||item.etat==='disponible'?t.success:index>=0?t.primary:t.warning;
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Text style={{color:t.textSecondary,fontWeight:'700'}}>{item.agence || 'Motoka'}</Text>
    <Text accessibilityRole="alert" style={{color,fontWeight:'800',fontSize:21}}>{labels[item.etat]}</Text>
    <Text style={[styles.heading,{color:t.text}]}>{item.depart || 'Départ à préciser'} → {item.arrivee || 'Destination à préciser'}</Text>
    {item.type==='billet'?<>
      {!!item.depart_le && <Text style={{color:t.text}}>Départ le {date(item.depart_le)}</Text>}
      <Text style={{color:t.text}}>Siège · {item.siege??'À confirmer'}</Text>
      <Text style={{color:t.textSecondary}}>Cette consultation ne valide ni l’embarquement ni le paiement. Gardez votre QR confidentiel.</Text>
    </>:<>
      {index>=0 && steps.map((step,i)=><View key={step} style={{flexDirection:'row',alignItems:'center',gap:10}}>
        <Icon name={i<index?'check-circle':i===index?'radiobox-marked':'circle-outline'}
          size={20} color={i<=index?t.primary:t.textMuted}/>
        <View style={{flex:1,gap:3}}>
          <Text style={{color:i<=index?t.text:t.textSecondary,fontWeight:i===index?'800':'400'}}>{labels[step]}</Text>
          {step==='enregistre' && !!item.enregistre_le && <Text style={{color:t.textSecondary}}>{date(item.enregistre_le)}</Text>}
          {step==='disponible' && !!item.recu_le && <Text style={{color:t.textSecondary}}>{date(item.recu_le)}</Text>}
        </View>
      </View>)}
      {!!item.guichet && <Text style={{color:t.text}}>Guichet d’arrivée · {[item.guichet,item.adresse].filter(Boolean).join(' · ')}</Text>}
      <Text style={{color:t.textSecondary}}>Présentez le code de retrait uniquement au guichet d’arrivée.</Text>
    </>}
  </View>;
}

export default function PublicVerification({navigation}:NativeStackScreenProps<AuthStackParamList,'Verification'>) {
  const t=useThemeColors();
  const [permission,ask]=useCameraPermissions();
  const focused=useIsFocused();
  const [camera,scan]=useState(false);
  const [reference,edit]=useState('');
  const [item,set]=useState<Result>();
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  const lock=useRef(false);
  async function check(raw:string) {
    if(lock.current) return;
    lock.current=true;
    Keyboard.dismiss();scan(false);wait(true);warn('');set(undefined);
    try {
      const result=await verify(raw);
      edit(raw.trim().toUpperCase());set(result);
    } catch(e) {warn(e instanceof Error?e.message:'Vérification indisponible.');}
    finally {wait(false);lock.current=false;}
  }
  async function openCamera() {
    Keyboard.dismiss();warn('');set(undefined);edit('');
    try {
      if(permission?.granted || (await ask()).granted) {scan(true);return;}
    } catch {}
    warn('Caméra indisponible. Saisissez la référence ou autorisez la caméra dans les réglages.');
  }
  return <SafeAreaView style={{flex:1,backgroundColor:t.background}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8,padding:10}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={()=>navigation.goBack()} style={{padding:10}}>
        <Icon name="arrow-left" size={24} color={t.text}/>
      </Pressable>
      <Text style={{flex:1,color:t.text,fontSize:20,fontWeight:'800'}}>Colis et billets</Text>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:14,paddingBottom:48}}>
      <View style={{backgroundColor:'#10253F',borderRadius:20,gap:12,padding:18}}>
        <Icon name="qrcode-scan" size={32} color="#92DBFF"/>
        <Text style={{color:'white',fontWeight:'800',fontSize:20}}>Suivre un colis ou vérifier un billet</Text>
        <Text style={{color:'#D3E4F6'}}>Scannez le QR ou recopiez la référence du document. Aucun compte nécessaire.</Text>
        {camera && focused && <CameraView style={{height:230}} barcodeScannerSettings={{barcodeTypes:['qr']}}
          onMountError={()=>{scan(false);warn('Caméra indisponible. Saisissez la référence.');}}
          onBarcodeScanned={({data})=>void check(data)}/>}
        <Pressable disabled={busy} accessibilityRole="button" onPress={()=>camera?scan(false):void openCamera()}
          style={{backgroundColor:'white',padding:13,borderRadius:12,alignItems:'center'}}>
          <Text style={{color:'#10253F',fontWeight:'800'}}>{camera?'Fermer la caméra':'Scanner le QR code'}</Text>
        </Pressable>
      </View>
      {!camera && <>
        <FormField label="Référence du document" value={reference} editable={!busy} autoCapitalize="characters" autoCorrect={false}
          placeholder="MOT-… ou MTK-…" onChangeText={v=>{edit(v);warn('');set(undefined);}} onSubmitEditing={()=>void check(reference)}/>
        <Action disabled={busy||!reference.trim()} label={busy?'Vérification…':item?'Actualiser le statut':'Vérifier'} onPress={()=>void check(reference)}/>
        {!!error && <Text accessibilityRole="alert" style={{color:t.error}}>{error}</Text>}
        {item?.type==='colis' && <ShareParcel code={reference}/>}
        {item && <Status item={item}/>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
