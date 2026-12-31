import { useSubmitMutation } from '../../hooks/useSubmitMutation';
import { FeedbackScroll, FieldError } from '../../components/forms/FeedbackScroll';
import { SectionHeading } from '../../components/forms/SectionGuide';
import DateField from '../../components/forms/DateField';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ChauffeurStackParamList } from '../../navigation/AppNavigator';
import type { Chauffeur, ChauffeurUser } from '../../types/models';
import { chauffeursApi } from '../../api/chauffeurs';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import { Action, ScopeFields, styles, refreshAccounts } from '../users/shared';

type Props = NativeStackScreenProps<ChauffeurStackParamList, 'ChauffeurForm'>;

export default function ChauffeurFormScreen({ route, navigation }: Props) {
  const account = route.params?.chauffeur;
  const { user, role } = useAuthStore();
  const client = useQueryClient();
  const theme = useThemeColors();
  const [agency, setAgency] = useState(role === 'superAdmin' ? '' : String(user?.Idagence ?? ''));
  const [branch, setBranch] = useState('');
  const [name, setName] = useState('');
  const [first, setFirst] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const create = useSubmitMutation({
    mutationFn: () => chauffeursApi.create({
      name: name.trim(), prenom: first.trim(), email: email.trim(), telephone: phone.trim(),
      password, password_confirmation: confirm, Idagence: Number(agency), Idsuccursale: Number(branch) || undefined,
    }),
    onSuccess: result => {
      refreshAccounts(client);
      navigation.replace('ChauffeurDetail', { chauffeurId: result.user.id });
    },
    onError: e => Alert.alert('Création impossible', e.message),
  });
  const [attempt,setAttempt] = useState<object>();
  const issues = {
    agency: !agency ? 'Choisissez une agence.' : undefined,
    name: !name.trim() ? 'Indiquez le nom du chauffeur.' : undefined,
    phone: !phone.trim() ? 'Indiquez le téléphone du chauffeur.' : undefined,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Indiquez une adresse e-mail valide.' : undefined,
    password: password.length < 6 ? 'Saisissez au moins 6 caractères.' : undefined,
    confirm: confirm !== password ? 'Les deux mots de passe doivent être identiques.' : undefined,
  };
  if (account) return <ProfileForm account={account} profile={account.chauffeur} done={() => navigation.goBack()} />;
  return <FeedbackScroll errors={attempt} style={{ backgroundColor: theme.background }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <Text style={{ color: theme.text }}>Créez le compte, puis renseignez le permis pour permettre les affectations.</Text>
    <ScopeFields agency={agency} branch={branch} onAgency={setAgency} onBranch={setBranch} />
    {attempt && issues.agency && <FieldError message={issues.agency}/>}
    </View>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <SectionHeading index={1} title="Identité et contact"/>
    <FormField label="Nom" required value={name} error={attempt ? issues.name : undefined} onChangeText={setName} />
    <FormField label="Prénom" value={first} onChangeText={setFirst} />
    <FormField label="Téléphone" required keyboardType="phone-pad" maxLength={20} value={phone} error={attempt ? issues.phone : undefined} onChangeText={setPhone} />
    <FormField label="E-mail" required keyboardType="email-address" autoCapitalize="none" value={email} error={attempt ? issues.email : undefined} onChangeText={setEmail} />
    <SectionHeading index={2} title="Accès au compte"/>
    <FormField label="Mot de passe (6 caractères minimum)" required secureTextEntry value={password} error={attempt ? issues.password : undefined} onChangeText={setPassword} />
    <FormField label="Confirmation" required secureTextEntry value={confirm} onChangeText={setConfirm}
      error={confirm || attempt ? issues.confirm : undefined} />
    </View>
    <Action label="Créer le compte" disabled={create.isPending}
      onPress={() => {
        if (Object.values(issues).some(Boolean)) setAttempt(issues);
        else create.mutate();
      }} />
  </FeedbackScroll>;
}

export function MyDriverScreen() {
  const mine = useQuery({ queryKey: ['chauffeur', 'mine'], queryFn: chauffeursApi.getMonProfil });
  if (mine.isLoading) return <ActivityIndicator />;
  if (mine.error) return <Action label="Réessayer le chargement" onPress={() => mine.refetch()} />;
  return <ProfileForm key={mine.data?.Idchauffeur ?? 'new'} profile={mine.data} done={() => Alert.alert('Profil enregistré')} />;
}

function ProfileForm({ account, profile, done }: { account?: ChauffeurUser; profile?: Chauffeur | null; done: () => void }) {
  const client = useQueryClient();
  const theme = useThemeColors();
  const user = useAuthStore(s => s.user);
  const initialDate = profile?.DateValidite?.slice(0, 10) ?? '';
  const [date, setDate] = useState(initialDate);
  const [permit, setPermit] = useState(profile?.numeroPermis ?? '');
  const [phone, setPhone] = useState(profile?.telephone ?? (account ?? user)?.telephone ?? '');
  const [address, setAddress] = useState(profile?.adresse ?? '');
  const [name, setName] = useState(profile?.nomChauffeur ?? account?.name ?? '');
  const [base, setBase] = useState(String(profile?.salaireBase ?? ''));
  const [commission, setCommission] = useState(String(profile?.commission ?? ''));
  const save = useSubmitMutation({
    mutationFn: async () => {
      const fields = {
        telephone: phone.trim(), adresse: address.trim(),
        numeroPermis: permit === profile?.numeroPermis ? undefined : permit,
        DateValidite: profile && date === initialDate ? undefined : date,
      };
      if (account) {
        await chauffeursApi.update(account.id, {
          ...fields, nomChauffeur: name.trim(),
          salaireBase: base ? Number(base) : undefined, commission: commission ? Number(commission) : undefined,
        });
      } else await chauffeursApi.saveMine(!!profile, fields);
    },
    onSuccess: () => { refreshAccounts(client); done(); },
    onError: e => Alert.alert('Enregistrement impossible', e.message),
  });
  const validPermit = /^[A-Z0-9]{5,20}$/.test(permit);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const [attempt,setAttempt] = useState<object>();
  const validPay = [base, commission].every(v => !v || /^\d+(\.\d{1,2})?$/.test(v)) && Number(commission) <= 100;
  const issues = {
    name: account && !name.trim() ? 'Indiquez le nom du chauffeur.' : undefined,
    phone: !phone.trim() ? 'Indiquez le téléphone du chauffeur.' : undefined,
    permit: !validPermit ? 'Permis requis · 5 à 20 lettres ou chiffres.' : undefined,
    date: !validDate ? 'Sélectionnez la fin de validité du permis.' : undefined,
    pay: account && !validPay ? 'Vérifiez le salaire et la commission (0 à 100 %).' : undefined,
  };
  return <FeedbackScroll errors={attempt} style={{ backgroundColor: theme.background }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
    <View style={[styles.card, { backgroundColor: theme.surface, padding: 20, borderRadius: 16 }]}>
    <Text style={[styles.heading, { color: theme.text }]}>{profile ? 'Modifier le profil' : 'Compléter le profil'}</Text>
    <SectionHeading index={1} title="Coordonnées"/>
    {account && <FormField label="Nom du chauffeur" value={name} error={attempt ? issues.name : undefined} required maxLength={50} onChangeText={setName} />}
    <FormField label="Téléphone" required value={phone} error={attempt ? issues.phone : undefined} keyboardType="phone-pad" maxLength={20} onChangeText={setPhone} />
    <FormField label="Adresse" value={address} maxLength={50} onChangeText={setAddress} />
    <SectionHeading index={2} title="Permis de conduire"/>
    <FormField label="Numéro du permis" required value={permit} maxLength={20} onChangeText={v => setPermit(v.toUpperCase().trim())}
      error={permit || attempt ? issues.permit : undefined} />
    <DateField label="Fin de validité du permis" required value={date} error={attempt ? issues.date : undefined} onSelect={setDate} />
    {account && <>
      <SectionHeading index={3} title="Rémunération"/>
      <FormField label="Salaire de base (CDF)" value={base} keyboardType="decimal-pad" onChangeText={v => setBase(v.replace(',', '.'))} />
      <FormField label={profile?.type_contrat === "adherent" ? "Commission (%)" : "Commission sur la part agence (%)"} value={commission} keyboardType="decimal-pad" onChangeText={v => setCommission(v.replace(',', '.'))}
        error={!validPay ? 'Vérifiez le salaire et la commission (0 à 100 %).' : undefined} />
    </>}
    </View>
    <Action label="Enregistrer" disabled={save.isPending}
      onPress={() => {
        if (Object.values(issues).some(Boolean)) setAttempt(issues);
        else save.mutate();
      }} />
  </FeedbackScroll>;
}
