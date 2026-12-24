import React,{useEffect,useState} from 'react';
import {Alert,Pressable,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {recovery,type Space} from '../../api/recovery';
import {useThemeColors} from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import {Action,styles} from '../users/shared';

export default function Recovery({space,email,edit,back}:{
  space:Space;email:string;edit:(email:string)=>void;back:()=>void;
}) {
  const t=useThemeColors();
  const [sent,setSent]=useState(false);
  const [code,setCode]=useState('');
  const [password,setPassword]=useState('');
  const [repeat,setRepeat]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [remaining,setRemaining]=useState(0);
  useEffect(()=>{
    if(!remaining) return;
    const timer=setTimeout(()=>setRemaining(remaining-1),1000);
    return ()=>clearTimeout(timer);
  },[remaining]);
  async function submit(send:boolean) {
    if(busy) return;
    setError('');
    setBusy(true);
    try {
      if(send) {
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error('Vérifiez votre adresse e-mail.');
        await recovery.request(space,email);
        setRemaining(60);setSent(true);setCode('');
      } else {
        if(!/^\d{6}$/.test(code)) throw new Error('Indiquez les six chiffres reçus par e-mail.');
        if(password.length<8 || password.length>72) throw new Error('Choisissez un mot de passe de 8 à 72 caractères.');
        if(password!==repeat) throw new Error('Les deux mots de passe ne correspondent pas.');
        await recovery.reset(space,email,code,password,repeat);
        back();
        Alert.alert('Mot de passe réinitialisé','Connectez-vous avec votre nouveau mot de passe. Les anciennes sessions ont été révoquées.');
      }
    } catch(e) {setError(e instanceof Error?e.message:'Réessayez plus tard.');}
    finally {setBusy(false);}
  }
  return <View style={[styles.card,{backgroundColor:t.surface,gap:12}]}>
    <Icon name={sent?'email-outline':'lock-reset'} color={t.primary} size={34}/>
    <Text style={{color:t.primary,fontWeight:'700'}}>Espace {space} · Étape {sent?2:1} sur 2</Text>
    <Text style={[styles.heading,{color:t.text}]}>{sent?'Nouveau mot de passe':'Mot de passe oublié ?'}</Text>
    {!sent?<FormField label="Adresse e-mail du compte" value={email} onChangeText={edit}
      editable={!busy} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"/>:<>
      <Text style={{color:t.textSecondary}}>Si cette adresse correspond à un compte, un code sera envoyé à {email.trim()}. Il est valable 10 minutes. Vérifiez aussi vos courriers indésirables.</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setSent(false);setCode('');setPassword('');setRepeat('');setError('');}}>
        <Text style={{color:t.primary,fontWeight:'700',paddingVertical:8}}>Modifier l’adresse</Text>
      </Pressable>
      <FormField label="Code à 6 chiffres" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6}/>
      <FormField label="Nouveau mot de passe (8 caractères minimum)" value={password} onChangeText={setPassword} secureTextEntry/>
      <FormField label="Confirmer le mot de passe" value={repeat} onChangeText={setRepeat} secureTextEntry/>
    </>}
    {!!error && <Text accessibilityRole="alert" style={{color:t.error}}>{error}</Text>}
    <Action disabled={busy} label={busy?'Veuillez patienter…':sent?'Réinitialiser le mot de passe':'Recevoir le code'} onPress={()=>submit(!sent)}/>
    {sent && <Action disabled={busy||remaining>0} label={remaining?'Renvoyer dans '+remaining+' s':'Renvoyer le code'} onPress={()=>submit(true)}/>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={back} style={{paddingVertical:12}}>
      <Text style={{color:t.primary,textAlign:'center',fontWeight:'700'}}>Retour à la connexion</Text>
    </Pressable>
  </View>;
}
