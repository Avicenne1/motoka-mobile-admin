import React,{useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {useMutation} from '@tanstack/react-query';
import {travellerApi} from '../../api/traveller';
import {useThemeColors,useThemeStore} from '../../stores/themeStore';
import ChoiceRow from '../../components/ChoiceRow';
import FormField from '../../components/forms/FormField';
import {Action,styles} from '../users/shared';

export function AppearanceCard() {
  const t=useThemeColors();
  const {theme,setTheme}=useThemeStore();
  return <View style={[styles.card,{backgroundColor:t.surface,gap:10}]}>
    <Text style={[styles.heading,{color:t.text}]}>Apparence de Motoka</Text>
    <ChoiceRow<typeof theme> label="Apparence" selected={theme} select={setTheme}
      options={[{label:'Clair',value:'light'},{label:'Sombre',value:'dark'},{label:'Système',value:'system'}]}/>
  </View>;
}

export function PasswordCard({token,fail}:{token:string;fail:(e:Error)=>void}) {
  const t=useThemeColors();
  const [open,toggle]=useState(false);
  const [current,setCurrent]=useState('');
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const close=()=>{setCurrent('');setPassword('');setConfirm('');toggle(false);};
  const save=useMutation({mutationFn:async()=>{
    if(!current || password.length<8 || password.length>72) throw new Error('Saisissez votre mot de passe actuel et un nouveau mot de passe de 8 à 72 caractères.');
    if(password===current) throw new Error('Choisissez un mot de passe différent.');
    if(password!==confirm) throw new Error('La confirmation ne correspond pas au nouveau mot de passe.');
    await travellerApi.password(token,current,password,confirm);
  },onError:fail,onSuccess:()=>{close();Alert.alert('Mot de passe modifié','Les autres sessions ont été révoquées.');}});
  if(!open) return <Action label="Changer mon mot de passe" onPress={()=>toggle(true)}/>;
  return <View style={[styles.card,{backgroundColor:t.surface,gap:10}]}>
    <Text style={[styles.heading,{color:t.text}]}>Sécurité du compte</Text>
    <Text style={{color:t.textSecondary}}>Les autres appareils devront se reconnecter.</Text>
    <FormField label="Mot de passe actuel" secureTextEntry value={current} onChangeText={setCurrent}/>
    <FormField label="Nouveau mot de passe (8 caractères minimum)" secureTextEntry value={password} onChangeText={setPassword}/>
    <FormField label="Confirmer le nouveau mot de passe" secureTextEntry value={confirm} onChangeText={setConfirm}/>
    <Action label={save.isPending?'Modification…':'Modifier le mot de passe'} disabled={save.isPending} onPress={()=>save.mutate()}/>
    <Action label="Annuler" disabled={save.isPending} onPress={close}/>
  </View>;
}
