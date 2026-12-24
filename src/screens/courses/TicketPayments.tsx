import { DocumentActions } from '../../components/DocumentActions';
import React, { useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import type { Passager, ModePaiementEnum } from '../../types/models';
import { Action } from '../users/shared';
import { balance, cents, methods, money, Payment, Receipt, receiptText } from './payments';

export default function TicketPayments({ row }: { row: Passager }) {
  const theme = useThemeColors();
  const role = useAuthStore(s => s.role);
  const client = useQueryClient();
  const [show, toggle] = useState(false);
  const [target, select] = useState('all');
  const [mode, method] = useState<ModePaiementEnum>('especes');
  const [refund, reverse] = useState(false);
  const [operator,setOperator]=useState(false);
  const [reason, explain] = useState('');
  const [input, enter] = useState('');
  const [retry, remember] = useState<Payment>();
  const url = '/passagers/' + row.Idpassager + '/reglements';
  const key = ['reglements', row.Idpassager];
  const history = useQuery({ queryKey: key, enabled: show, gcTime: 0,
    queryFn: async () => (await apiClient.get<{ data: Receipt[] }>(url)).data.data });
  const total = balance(row);
  const person = row.voyageurs?.find(v => String(v.id) === target);
  const { paid, due } = balance(row, person);
  const max = refund ? paid : due;
  const amount = cents(input);
  const label = refund ? 'Rembourser' : 'Encaisser';
  const subject = person ? 'Siège ' + person.siege + ' · ' + person.nom : 'Réservation complète';
  const text = { color: theme.text };
  const action = useMutation({
    mutationFn: async (payment: Payment) => (await apiClient.post<{data: Receipt}>(url, payment)).data.data,
    onSuccess: receipt => {
      remember(undefined); enter(''); explain(''); reverse(false); setOperator(false);
      Alert.alert('Opération enregistrée', receiptText(receipt, row));
    },
    onError: e => Alert.alert('Vérifiez l’historique avant de réessayer', e.message),
    onSettled: async () => {
      await Promise.all([key, ['course', row.Idcource], ['courses']].map(queryKey => client.invalidateQueries({ queryKey })));
    },
  });
  function confirm() {
    const details = { annulation_agence:refund && operator ? true : undefined, nature: refund ? 'remboursement' as const : 'paiement' as const, mode,
      centimes: amount, voyageur_id: person?.id, motif: refund ? reason.trim() : undefined };
    const reference = retry && JSON.stringify({ ...retry, reference: undefined }) === JSON.stringify(details)
      ? retry.reference : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    const body = { ...details, reference };
    Alert.alert(label + ' ' + money(amount) + ' ?', subject + ' · ' + methods[mode] +
      (refund && operator?'\nAnnulation par l’agence · Ce remboursement ne supprime pas la course.':'') +
      '\nEnregistrez uniquement un mouvement déjà effectué.', [
      { text: 'Retour' }, { text: 'Confirmer', onPress: () => { remember(body); action.mutate(body); } },
    ]);
  }
  return <View style={{ gap: 8 }}>
    {!row.annule_le && <Text style={text}>Payé · {money(total.paid)} — Reste · {money(total.due)}</Text>}
    <Action label={show ? 'Fermer les règlements' : 'Règlements et reçus'} onPress={() => toggle(!show)} />
    {show && <>
      {!row.annule_le && <>
        <SelectField label="Affectation" value={target} onSelect={v => { select(v); enter(''); }}
          options={[{ value: 'all', label: 'Réservation complète' }, ...(row.voyageurs ?? []).map(v =>
            ({ value: String(v.id), label: 'Siège ' + v.siege + ' · ' + (v.nom ?? 'Nom à compléter') }))]} />
        {role !== 'dispatcher' && <Action label={refund ? 'Revenir aux paiements' : 'Enregistrer un remboursement'}
          onPress={() => { reverse(!refund); setOperator(false); enter(''); }} />}
        {!person && <Text style={{ color: theme.textSecondary }}>{refund ?
          'Remboursement dans l’ordre inverse du manifeste.' : 'Paiement dans l’ordre du manifeste, jusqu’au solde de chaque siège.'}</Text>}
        <Text style={text}>{refund ? 'Remboursable' : 'À payer'} · {money(max)}</Text>
        {max > 0 && <>
          <FormField label="Montant (CDF)" keyboardType="decimal-pad" value={input} onChangeText={enter}
            error={input && (!amount || amount > max) ? 'Montant positif dans la limite affichée, deux décimales maximum.' : undefined} />
          <Action label="Utiliser le montant total" onPress={() => enter((max / 100).toFixed(2))} />
          <SelectField label="Mode de règlement" value={mode} onSelect={v => method(v as ModePaiementEnum)}
            options={Object.entries(methods).map(([value, label]) => ({ value, label }))} />
          {refund && row.conditions_vente?.annulation!=null && (role==='adminAgence'||role==='superAdmin') &&
            <SelectField label="Origine de l’annulation" value={operator?'agence':'client'}
              onSelect={v=>setOperator(v==='agence')} options={[{value:'client',label:'Demande du client'},{value:'agence',label:'Course annulée par l’agence'}]}/>}
          {refund && operator && <Text style={{color:theme.warning}}>Exception au délai client. Justifiez la suppression prévue du départ. Après les remboursements, annulez la course.</Text>}
          {refund && <FormField label="Motif du remboursement" value={reason} onChangeText={explain} required maxLength={operator?220:255} />}
          <Action label={label} danger={refund} disabled={action.isPending || !amount || amount > max || (refund && (operator?reason.trim().length<3||reason.length>220:!reason.trim()))}
            onPress={confirm} />
        </>}
      </>}
      {history.error && <Action label="Recharger les reçus" onPress={() => history.refetch()} />}
      {history.data?.map(receipt => <View key={receipt.id} style={{ gap: 6 }}>
        <Text selectable style={text}>{receiptText(receipt, row)}</Text>
        <DocumentActions type="recu" id={receipt.id} />
        <Action label="Partager le reçu" onPress={() => Share.share({ message: receiptText(receipt, row) })
          .catch(() => Alert.alert('Partage indisponible'))} />
      </View>)}
    </>}
  </View>;
}
