import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AppNavigator';
import { authApi, type AgencyRegistration, type Starter } from '../../api/auth';
import FormField from '../../components/forms/FormField';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { handleApiError } from '../../utils/apiError';

const initial: AgencyRegistration = {
  agence_nom: '', agence_email: '', agence_telephone: '', agence_adresse: '',
  admin_name: '', admin_email: '', admin_telephone: '', admin_password: '', code: '',
};
const titles = ['Votre agence', 'Votre compte administrateur', 'Confirmer la création'];
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phone = /^\+?[\d ()-]{6,20}$/;

export default function RegisterAgencyScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'RegisterAgency'>) {
  const t = useThemeColors();
  const { register, clearError } = useAuthStore();
  const [form, setForm] = useState(initial);
  const [confirm, setConfirm] = useState('');
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Starter>();
  const [sentTo, setSentTo] = useState('');
  const [wait, setWait] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const admin = form.admin_email.trim().toLowerCase();
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  useEffect(() => navigation.addListener('beforeRemove', event => {
    if (useAuthStore.getState().isAuthenticated) return;
    if (busy) event.preventDefault();
    else if (step > 0) {
      event.preventDefault();
      setStep(step - 1);
      setError('');
    } else clearError();
  }), [navigation, busy, step, clearError]);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [step]);
  const field = (key: keyof AgencyRegistration) => ({
    value: form[key], editable: !busy,
    onChangeText: (value: string) => {
      setError('');
      setForm(f => ({ ...f, [key]: value }));
    },
  });
  const send = async () => {
    setBusy(true); setError('');
    try {
      const offer = await authApi.requestCode(admin);
      setPlan(offer); setSentTo(admin); setWait(60);
      setForm(f => ({ ...f, code: '' })); setStep(2);
    } catch (e) { setError(handleApiError(e)); }
    finally { setBusy(false); }
  };
  const next = async () => {
    if (busy) return;
    setError('');
    if (step === 0) {
      if (!form.agence_nom.trim()) return setError('Indiquez le nom de votre agence.');
      if (!email.test(form.agence_email.trim())) return setError('Vérifiez l’adresse e-mail de l’agence.');
      if (!phone.test(form.agence_telephone.trim())) return setError('Vérifiez le téléphone de l’agence.');
      setStep(1);
    } else if (step === 1) {
      if (!form.admin_name.trim()) return setError('Indiquez votre nom complet.');
      if (!email.test(admin)) return setError('Vérifiez votre adresse de connexion.');
      if (!phone.test(form.admin_telephone.trim())) return setError('Vérifiez votre numéro de téléphone.');
      if (form.admin_password.trim() !== form.admin_password) return setError('Retirez les espaces au début ou à la fin du mot de passe.');
      if (form.admin_password.length < 8) return setError('Choisissez au moins 8 caractères.');
      if (form.admin_password !== confirm) return setError('Les mots de passe ne correspondent pas.');
      if (sentTo === admin && plan) setStep(2);
      else await send();
    } else {
      if (!/^\d{6}$/.test(form.code)) return setError('Saisissez les six chiffres du code.');
      setBusy(true);
      try {
        await register({ ...form, admin_email: admin, agence_email: form.agence_email.trim().toLowerCase(),
          agence_nom: form.agence_nom.trim(), admin_name: form.admin_name.trim(), agence_adresse: form.agence_adresse.trim(),
          agence_telephone: form.agence_telephone.trim(), admin_telephone: form.admin_telephone.trim() });
      } catch (e) { setError(handleApiError(e)); clearError(); }
      finally { setBusy(false); }
    }
  };
  const muted = { color: t.textSecondary, lineHeight: 21 };
  const heading = { color: t.text, fontSize: 18, fontWeight: '700' as const };
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20 }}>
        <Pressable accessibilityLabel="Retour" accessibilityRole="button" disabled={busy} onPress={() => navigation.goBack()} style={{ paddingVertical: 16 }}>
          <MaterialCommunityIcons name="arrow-left" size={25} color={t.text}/>
        </Pressable>
        <Text style={[heading, { flex: 1 }]}>Créer mon agence</Text>
        <Text style={{ color: t.primary, fontWeight: '700' }}>{step + 1} / 3</Text>
      </View>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, gap: 16, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {titles.map((title, index) => <View key={title} style={{ height: 5, borderRadius: 5, flex: 1, backgroundColor: index <= step ? t.primary : t.border }}/>)}
        </View>
        <Text style={[heading, { fontSize: 24 }]}>{titles[step]}</Text>
        <View key={step} style={{ backgroundColor: t.surface, borderRadius: 20, padding: 16, gap: 6 }}>
          {step === 0 && <>
            <FormField label="Nom de l’agence" required maxLength={50} {...field('agence_nom')}/>
            <FormField label="E-mail de l’agence" required autoCapitalize="none" keyboardType="email-address" maxLength={50} {...field('agence_email')}/>
            <FormField label="Téléphone de l’agence" required keyboardType="phone-pad" maxLength={20} {...field('agence_telephone')}/>
            <FormField label="Adresse physique (facultatif)" maxLength={50} {...field('agence_adresse')}/>
          </>}
          {step === 1 && <>
            <Pressable disabled={busy} style={{ paddingVertical: 10 }} onPress={() => setForm(f => ({ ...f, admin_email: f.agence_email, admin_telephone: f.agence_telephone }))}>
              <Text style={{ color: t.primary }}>Reprendre l’e-mail et le téléphone de l’agence</Text>
            </Pressable>
            <FormField label="Nom complet" required maxLength={255} {...field('admin_name')}/>
            <FormField label="E-mail de connexion" required maxLength={255} keyboardType="email-address" autoCapitalize="none" {...field('admin_email')}/>
            <FormField label="Téléphone" required keyboardType="phone-pad" maxLength={20} {...field('admin_telephone')}/>
            <FormField label="Mot de passe (8 caractères minimum)" required maxLength={72} secureTextEntry autoCapitalize="none" {...field('admin_password')}/>
            <FormField label="Confirmer le mot de passe" required maxLength={72} secureTextEntry autoCapitalize="none" editable={!busy}
              value={confirm} onChangeText={v => { setConfirm(v); setError(''); }}/>
            <Text style={muted}>Un code sera envoyé à votre adresse de connexion.</Text>
          </>}
          {step === 2 && plan && <>
            <Text style={heading}>{form.agence_nom}</Text>
            <Text style={muted}>{[form.agence_email, form.agence_telephone, form.agence_adresse].filter(Boolean).join(' · ')}</Text>
            <Text style={muted}>Administrateur · {form.admin_name} · {form.admin_telephone}</Text>
            <View style={{ padding: 14, borderRadius: 14, backgroundColor: t.primary + '12', gap: 6, marginVertical: 10 }}>
              <Text style={heading}>{plan.nomAgence}</Text>
              <Text style={muted}>{plan.max_succursales} succursales · {plan.max_vehicules} véhicules · {plan.max_utilisateurs} comptes</Text>
              <Text style={{ color: t.text }}>{Number(plan.prix_mensuel).toLocaleString('fr-FR')} {plan.devise} / mois · {Number(plan.prix_annuel).toLocaleString('fr-FR')} {plan.devise} / an</Text>
              <Text style={muted}>Aucun paiement à cette étape.</Text>
            </View>
            <Text style={muted}>Code envoyé à {sentTo}. Il reste valable 10 minutes.</Text>
            <FormField label="Code à six chiffres" required keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} {...field('code')}/>
            <Pressable disabled={busy || wait > 0} onPress={send} style={{ paddingVertical: 10 }}>
              <Text style={{ color: wait ? t.textMuted : t.primary }}>{wait ? 'Nouvel envoi dans ' + wait + ' s' : 'Renvoyer un code'}</Text>
            </Pressable>
          </>}
        </View>
        {!!error && <Text accessibilityRole="alert" style={{ color: t.error }}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={busy} onPress={next} style={{ padding: 16, borderRadius: 14, alignItems: 'center', backgroundColor: t.primary }}>
          {busy ? <ActivityIndicator color="white"/> : <Text style={{ color: 'white', fontWeight: '700' }}>
            {step === 2 ? 'Créer mon agence' : step === 1 && (!sentTo || sentTo !== admin) ? 'Recevoir mon code' : 'Continuer'}
          </Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
