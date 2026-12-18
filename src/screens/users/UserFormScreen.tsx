import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
  const [issue, setIssue] = useState('');
  const [manager, setManager] = useState('yes');
  const roles: AccountRole[] = role === 'adminSuccursale' ? ['dispatcher'] : ['dispatcher', 'adminSuccursale'];
  if (!account && role === 'superAdmin') roles.push('adminAgence');
  const save = useMutation({
    mutationFn: () => usersApi.save(account?.id, job, {
      ...(!account && job === 'adminSuccursale' ? { responsable: manager === 'yes' } : {}),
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
  const submit = () => {
    if (!name.trim() || !phone.trim() || !agency) return setIssue('Le nom, le téléphone et l’agence sont obligatoires.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setIssue('Vérifiez l’adresse e-mail.');
    if (job === 'adminSuccursale' && !branch) return setIssue('Choisissez une succursale.');
    if ((!account || password) && password.length < 6) return setIssue('Le mot de passe doit contenir au moins six caractères.');
    if (password !== confirm) return setIssue('Les mots de passe ne correspondent pas.');
    setIssue('');
    if (!save.isPending) save.mutate();
  };
  return <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: theme.background }} contentContainerStyle={styles.page}>
    <View style={[styles.card, { backgroundColor: theme.surface }]}>
      {roles.includes(job) ? <SelectField label="Rôle" required value={job}
        options={roles.map(value => ({ value, label: roleNames[value] }))}
        onSelect={v => { setJob(v as AccountRole); if (v === 'adminAgence') setBranch(''); }} /> :
        <Text style={[styles.heading, { color: theme.text }]}>{roleNames[job]}</Text>}
      <ScopeFields agency={agency} branch={branch} onAgency={v => { setAgency(v); setBranch(''); }}
        onBranch={setBranch} hideBranch={job === 'adminAgence'} requiredBranch={job === 'adminSuccursale'} />
      {!account && job === 'adminSuccursale' && <SelectField label="Responsable de la succursale" value={manager}
        onSelect={setManager} options={[{ value: 'yes', label: 'Désigner comme responsable' }, { value: 'no', label: 'Administrateur supplémentaire' }]} />}
      <FormField label="Nom" value={name} onChangeText={setName} required maxLength={255} />
      <FormField label="Prénom" value={first} onChangeText={setFirst} maxLength={100} />
      <FormField label="E-mail" value={email} onChangeText={setEmail} required autoCapitalize="none" keyboardType="email-address" />
      <FormField label="Téléphone" value={phone} onChangeText={setPhone} required maxLength={20} keyboardType="phone-pad" />
      <FormField label={account ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe'} secureTextEntry autoCapitalize="none"
        required={!account} value={password} onChangeText={setPassword} />
      <FormField label="Confirmation" secureTextEntry autoCapitalize="none" required={!account || !!password} value={confirm} onChangeText={setConfirm} />
      {account && <Text style={{ color: theme.textSecondary }}>Un changement d’accès, d’e-mail ou de mot de passe ferme les sessions de ce compte.</Text>}
    </View>
    {!!(issue || save.error) && <Text style={{ color: theme.error }}>{issue || save.error?.message}</Text>}
    <Action label={save.isPending ? 'Enregistrement…' : account ? 'Enregistrer' : 'Créer le compte'} disabled={save.isPending} onPress={submit} />
  </ScrollView>;
}
