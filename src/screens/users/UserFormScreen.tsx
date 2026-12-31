import { FeedbackScroll, FieldError } from '../../components/forms/FeedbackScroll';
import { useSubmitMutation } from '../../hooks/useSubmitMutation';
import { isManager, roleHelp } from './accounts';
import { SectionHeading } from '../../components/forms/SectionGuide';
import { succursalesApi } from '../../api/succursales';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MoreStackParamList } from '../../navigation/AppNavigator';
import { usersApi, roleNames, type AccountRole } from '../../api/users';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';
import { Action, ScopeFields, refreshAccounts, styles } from './shared';

export default function UserFormScreen({ route, navigation }: NativeStackScreenProps<MoreStackParamList, 'UserForm'>) {
  const account = route.params?.account;
  const { role, user } = useAuthStore();
  const client = useQueryClient();
  const theme = useThemeColors();
  const [job, setJob] = useState<AccountRole>(account?.role_enum ?? 'dispatcher');
  const [agency, setAgency] = useState(String(account?.Idagence ?? (role === 'superAdmin' ? '' : user?.Idagence ?? '')));
  const [branch, setBranch] = useState(String(account?.Idsuccursale ?? ''));
  const [name, setName] = useState(account?.name ?? '');
  const [first, setFirst] = useState(account?.prenom ?? '');
  const [email, setEmail] = useState(account?.email ?? '');
  const [phone, setPhone] = useState(account?.telephone ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [attempt, setAttempt] = useState<object>();
  const [manager, setManager] = useState('no');
  const locked = isManager(account);
  const appoint = !account && job === 'adminSuccursale' && !!branch;
  const selected = useQuery({
    queryKey: ['succursale', 'assignment', agency, branch],
    queryFn: () => succursalesApi.getById(Number(branch)),
    enabled: appoint,
  });
  const occupied = !!selected.data?.Idmanager;
  const roles: AccountRole[] = role === 'adminSuccursale' ? ['dispatcher'] : ['dispatcher', 'adminSuccursale'];
  if (!account && role === 'superAdmin') roles.push('adminAgence');
  const save = useSubmitMutation({
    mutationFn: () => usersApi.save(account?.id, job, {
      ...(!account && job === 'adminSuccursale' ? { responsable: !occupied && manager === 'yes' } : {}),
      name: name.trim(), prenom: first.trim(), email: email.trim(), telephone: phone.trim(),
      Idagence: Number(agency), Idsuccursale: Number(branch) || null,
      ...(password ? { password, password_confirmation: confirm } : {}),
    }),
    onSuccess: saved => {
      refreshAccounts(client);
      if (account) navigation.goBack();
      else navigation.replace('UserDetail', { id: saved.id });
    },
  });
  const errors = {
    scope: !agency ? 'Choisissez une agence.' : job === 'adminSuccursale' && !branch ? 'Choisissez une succursale.' :
      appoint && !selected.data ? selected.error?.message ?? 'Vérification de la succursale en cours.' : undefined,
    name: !name.trim() ? 'Indiquez le nom de l’utilisateur.' : undefined,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Vérifiez l’adresse e-mail.' : undefined,
    phone: !phone.trim() ? 'Indiquez le téléphone de l’utilisateur.' : undefined,
    password: (!account || password) && password.length < 6 ? 'Le mot de passe doit contenir au moins six caractères.' : undefined,
    confirm: password !== confirm ? 'Les mots de passe ne correspondent pas.' : undefined,
  };
  const submit = () => {
    if (Object.values(errors).some(Boolean)) return setAttempt(errors);
    if (!save.isPending) save.mutate();
  };
  return <FeedbackScroll errors={attempt} keyboardShouldPersistTaps="handled" style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <SectionHeading index={1} title="Rôle et affectation"/>
      {!locked && roles.length > 1 && roles.includes(job) ? <SelectField label="Rôle" required value={job}
        options={roles.map(value => ({ value, label: roleNames[value] }))}
        onSelect={v => { setManager("no"); setJob(v as AccountRole); if (v === 'adminAgence') setBranch(''); }} /> :
        <Text style={[styles.heading, { color: theme.text }]}>{roleNames[job]}</Text>}
      {!!roleHelp[job] && <Text style={{ color: theme.textSecondary }}>{roleHelp[job]}</Text>}
      {attempt && errors.scope && <FieldError message={errors.scope}/>}
      {locked ? <Text style={{ color: theme.text }}>Responsable · {account?.succursale?.nom}. Modifiez la responsabilité depuis la fiche de la succursale.</Text> :
      <ScopeFields agency={agency} branch={branch} onAgency={v => { setAgency(v); setBranch(''); }}
        onBranch={v => { setBranch(v); setManager('no'); setAttempt(undefined); }} hideBranch={job === 'adminAgence'} requiredBranch={job === 'adminSuccursale'} />}
      {appoint && !selected.data && <Action label={selected.error ? 'Réessayer la vérification' : 'Vérification…'} disabled={selected.isFetching} onPress={() => selected.refetch()}/>}
      {appoint && occupied && <Text style={{ color: theme.textSecondary }}>Cette succursale a déjà un responsable. Le compte sera administrateur supplémentaire.</Text>}
      {appoint && selected.data && !occupied && <SelectField label="Responsable de la succursale" value={manager}
        onSelect={setManager} options={[{ value: 'yes', label: 'Désigner comme responsable' }, { value: 'no', label: 'Administrateur supplémentaire' }]} />}
    </View>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <SectionHeading index={2} title="Coordonnées"/>
      <FormField label="Nom" value={name} error={attempt ? errors.name : undefined} onChangeText={setName} required maxLength={255} />
      <FormField label="Prénom" value={first} onChangeText={setFirst} maxLength={100} />
      <FormField label="E-mail" value={email} error={attempt ? errors.email : undefined} onChangeText={setEmail} required autoCapitalize="none" keyboardType="email-address" />
      <FormField label="Téléphone" value={phone} error={attempt ? errors.phone : undefined} onChangeText={setPhone} required maxLength={20} keyboardType="phone-pad" />
    </View>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      <SectionHeading index={3} title="Sécurité"/>
      <FormField label={account ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe'} secureTextEntry autoCapitalize="none"
        required={!account} value={password} error={attempt ? errors.password : undefined} onChangeText={setPassword} />
      <FormField label="Confirmation" secureTextEntry autoCapitalize="none" required={!account || !!password} value={confirm} error={attempt ? errors.confirm : undefined} onChangeText={setConfirm} />
      {account && <Text style={{ color: theme.textSecondary }}>Un changement d’accès, d’e-mail ou de mot de passe ferme les sessions de ce compte.</Text>}
    </View>
    {!!save.error && <Text style={{ color: theme.error }}>{save.error?.message}</Text>}
    <Action label={save.isPending ? 'Enregistrement…' : account ? 'Enregistrer' : 'Créer le compte'} disabled={save.isPending} onPress={submit} />
  </FeedbackScroll>;
}
