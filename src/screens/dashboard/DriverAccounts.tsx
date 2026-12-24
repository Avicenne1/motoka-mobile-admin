import React, { useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import type { Desk } from '../../api/cashTransfers';
import type { PaginatedResponse } from '../../types/models';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import SelectField from '../../components/forms/SelectField';
import FormField from '../../components/forms/FormField';
import ChoiceRow from '../../components/ChoiceRow';
import { Action, styles } from '../users/shared';
import { cents } from '../courses/payments';

const labels = {
  avance:'Avance', versement:'Versement', restitution:'Restitution', deja_percu:'Déjà perçu hors caisse',
};
type Operation = keyof typeof labels;
type Entry = { id:number; operation:Operation; motif:string; centimes:number; created_at:string; agent:number };
type Balance = Record<Operation | 'courses' | 'part' | 'commission' | 'brut' | 'depenses' | 'marge' | 'solde',number>;
type Account = {
  chauffeurs:{ Idchauffeur:number; nomChauffeur:string; type_contrat:string }[];
  bilan?:Balance;
  historique?:PaginatedResponse<Entry>;
};
const url = '/finances/caisse/chauffeurs';
const money = (n:number) => (n===0?0:n/100).toLocaleString('fr-FR',{minimumFractionDigits:2})+' CDF';
const reference = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);

export default function DriverAccounts({params}:{params:Desk}) {
  const theme = useThemeColors();
  const user = useAuthStore(s=>s.user);
  const client = useQueryClient();
  const [id,choose] = useState('');
  const [page,setPage] = useState(1);
  const [value,edit] = useState('');
  const [note,write] = useState('');
  const [ref,renew] = useState(reference);
  const [choice,select] = useState('');
  function reset() {
    edit(''); write(''); renew(reference()); select(''); setPage(1);
  }
  const scope = {...params,Idchauffeur:Number(id)||undefined};
  const query = useQuery({
    queryKey:['cashDay','drivers',user?.id,scope,page], enabled:!!params.Idsuccursale, retry:false,
    queryFn:async()=> (await apiClient.get<{data:Account}>(url,{params:{...scope,page}})).data.data,
  });
  const save = useMutation({
    mutationFn:(order:object)=>apiClient.post(url,order),
    onSuccess:()=>{reset(); Alert.alert('Opération enregistrée');},
    onError:e=>Alert.alert('Vérifiez l’historique avant de réessayer',e.message),
    onSettled:()=>client.invalidateQueries({queryKey:['cashDay']}),
  });
  React.useEffect(()=>{
    edit(''); write(''); select(''); renew(reference());
  },[query.data?.bilan?.solde]);
  const muted = {color:theme.textSecondary};
  const heading = [styles.heading,{color:theme.text}];
  const card = [styles.card,{backgroundColor:theme.surface}];
  if (!params.Idsuccursale) return <Text style={muted}>Sélectionnez la succursale de départ pour consulter les comptes en CDF.</Text>;
  if (query.error) return <Action label={query.error.message+' · Réessayer'} onPress={()=>query.refetch()}/>;
  const data = query.data;
  if (!data) return <ActivityIndicator/>;
  const driver = data.chauffeurs.find(row=>String(row.Idchauffeur)===id);
  const b = data.bilan;
  const history = data.historique;
  const options:Operation[] = [];
  if (b && b.solde>0) options.push('versement','deja_percu');
  if (b && b.solde<0) options.push('restitution');
  if (b && b.solde<=0 && driver?.type_contrat==='adherent') options.push('avance');
  const op = options.find(o=>o===choice) ?? options[0];
  const amount = cents(value);
  const valid = /^\d{1,13}([.,]\d{1,2})?$/.test(value.trim()) && amount>0;
  const over = b && op!=='avance' && amount>Math.abs(b.solde);
  const line = (label:string,n:number)=><View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:6}}>
    <Text style={muted}>{label}</Text><Text style={{color:theme.text,fontWeight:'600'}}>{money(n)}</Text>
  </View>;
  return <>
    <View style={card}>
      <Text style={heading}>Compte chauffeur · CDF</Text>
      {data.chauffeurs.length ? <SelectField label="Chauffeur" value={id} required onSelect={v=>{reset();choose(v);}}
        options={data.chauffeurs.map(row=>({label:row.nomChauffeur+' · #'+row.Idchauffeur,value:String(row.Idchauffeur)}))}/>
        : <Text style={muted}>Aucun chauffeur affecté à cette succursale.</Text>}
      <Action label="Actualiser" disabled={query.isFetching || save.isPending} onPress={()=>query.refetch()}/>
    </View>
    {b && driver && <>
      <View style={card}>
        <Text style={muted}>{b.solde>0?'Part à vérifier avant versement':b.solde<0?'Avance à récupérer':'Compte soldé'}</Text>
        <Text style={heading}>{money(Math.abs(b.solde))}</Text>
        {line('Parts sur courses',b.part)}
        {line('Déjà perçu hors caisse',b.deja_percu)}
        {line('Versements en caisse',b.versement)}
        {line('Avances accordées',b.avance)}
        {line('Avances restituées',b.restitution)}
        <Text style={muted}>Cumul des départs de cette succursale. Si le chauffeur a déjà reçu sa part, utilisez « Déjà perçu hors caisse » pour la déduire.</Text>
      </View>
      <View style={card}>
        <Text style={heading}>Marge sur {b.courses} course(s) terminée(s)</Text>
        {line('Prix réels cumulés',b.brut)}
        {line('Parts chauffeur',-b.part)}
        {line('Commissions en paie',-b.commission)}
        {line('Dépenses affectées',-b.depenses)}
        {line('Marge estimée',b.marge)}
        <Text style={muted}>Les prix ne garantissent pas l’encaissement. Hors salaire fixe et frais généraux. Les commissions des salariés sont réglées par la paie mensuelle.</Text>
      </View>
      {!!op && <View style={card}>
        <ChoiceRow label="Nouvelle opération" selected={op} select={v=>{reset();select(v);}}
          options={options.map(value=>({value,label:labels[value]}))}/>
        <Text style={muted}>{op==='deja_percu'?'Part déjà conservée par le chauffeur. Aucun mouvement de caisse.':
          op==='restitution'?'Espèces rendues à la caisse par le chauffeur.':op==='avance'?'Espèces à déduire des prochaines parts de course.':'Espèces remises au chauffeur en caisse.'}</Text>
        <FormField label="Montant en CDF" keyboardType="decimal-pad" required value={value} onChangeText={edit}
          error={over?'Le montant dépasse le solde.':value&&!valid?'Indiquez un montant positif avec deux décimales au maximum.':undefined}/>
        <FormField label="Motif ou justificatif (3 caractères minimum)" required value={note} onChangeText={write} maxLength={255}/>
        <Action label="Enregistrer" disabled={save.isPending || query.isFetching || !valid || !!over || note.trim().length<3}
          onPress={()=>Alert.alert(labels[op],driver.nomChauffeur+' · '+money(amount)+'\n'+note.trim()+'\n'+
            (op==='deja_percu'?'Aucune sortie de caisse.':op==='restitution'?'Entrée en caisse.':'Sortie de caisse.'),
            [{text:'Annuler'},{text:'Confirmer',onPress:()=>save.mutate({...scope,operation:op,centimes:amount,
              motif:note.trim(),reference:ref,solde:b.solde})}])}/>
      </View>}
      {history && <View style={card}>
        <Text style={heading}>Historique · {history.total}</Text>
        {history.data.map(row=><View key={row.id} style={{gap:4,paddingVertical:6}}>
          {line(labels[row.operation],row.centimes)}
          <Text style={{color:theme.text}}>{row.motif}</Text>
          <Text style={muted}>{row.created_at} UTC · Agent #{row.agent} · N° {row.id}</Text>
        </View>)}
        {page>1 && <Action label="Précédent" onPress={()=>setPage(page-1)}/>}
        {page<history.last_page && <Action label="Suivant" onPress={()=>setPage(page+1)}/>}
      </View>}
    </>}
  </>;
}
