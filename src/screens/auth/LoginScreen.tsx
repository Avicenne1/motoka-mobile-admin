import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import Recovery from './Recovery';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AppNavigator';
// src/screens/auth/LoginScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useAuthStore } from '../../stores/authStore';
import { useThemeColors } from '../../stores/themeStore';

const LoginScreen = ({ navigation }: NativeStackScreenProps<AuthStackParamList, "Login">) => {
  const [personal, switchSpace] = useState(false);
  const services = [
    {route:'PublicTrips',icon:'bus',name:'Trouver un voyage',hint:'Départs et réservation de sièges'},
    {route:'AgencyDirectory',icon:'office-building-outline',name:'Agences de transport',hint:'Destinations, horaires et favoris'},
    {route:'Traveller',icon:'ticket-outline',name:'Mes voyages',hint:'Réservations et billets'},
    {route:'Verification',icon:'barcode-scan',name:'Suivi et vérification',hint:'Suivre un colis ou vérifier un billet'},
  ] as const;
  const [recover,setRecover]=useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error, clearError } = useAuthStore();
  const theme = useThemeColors();

  const handleLogin = async () => {
    clearError();
    if (!email.trim() || !password.trim()) {
      return;
    }
    try {
      await login(email.trim(), password);
    } catch (error) {
      // Error géré par le store
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        <View style={styles.logoContainer}>
          <View style={[styles.logo, { backgroundColor: theme.primary }]}>
            <Text style={styles.logoText}>M</Text>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>Motoka</Text>
          <Text style={[styles.subtitle, {color:theme.textSecondary}]}>
            {recover?'Récupération du compte':'Choisissez votre espace'}
          </Text>
        </View>

        {!recover && <View style={{flexDirection:'row',padding:4,gap:4,borderRadius:16,backgroundColor:theme.surface,marginBottom:22}}>
          {['Équipe','Voyageur'].map((label,i)=>{
            const active=personal===(i===1);
            const color=active?'#fff':theme.textSecondary;
            return <TouchableOpacity key={label} accessibilityRole="tab" accessibilityState={{selected:active}}
              disabled={isLoading} onPress={()=>{if(!active){clearError();setPassword('');setShowPassword(false);switchSpace(!personal);}}}
              style={{backgroundColor:active?theme.primary:'transparent',flex:1,flexDirection:'row',alignItems:'center',
                justifyContent:'center',paddingVertical:13,gap:6,borderRadius:12}}>
              <Icon name={i?'bag-suitcase-outline':'office-building-outline'} size={19} color={color}/>
              <Text style={{fontWeight:'700',color,flexShrink:1}}>{label}</Text>
            </TouchableOpacity>;
          })}
        </View>}
        {personal?<View style={{gap:12}}>
          {services.map(item=><TouchableOpacity key={item.route} accessibilityRole="button"
            onPress={()=>navigation.navigate(item.route)}
            style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:theme.surface,padding:16,borderRadius:16}}>
            <Icon name={item.icon} color={theme.primary} size={26}/>
            <View style={{flex:1,gap:4}}>
              <Text style={{color:theme.text,fontSize:16,fontWeight:'700'}}>{item.name}</Text>
              <Text style={{color:theme.textSecondary}}>{item.hint}</Text>
            </View>
            <Icon name="chevron-right" color={theme.textSecondary} size={22}/>
          </TouchableOpacity>)}
        </View>:recover?<Recovery space="professionnel" email={email} edit={setEmail} back={()=>setRecover(false)}/>:<View style={styles.formContainer}>
          {error && (
            <View style={[styles.errorContainer, { backgroundColor: theme.error + '20' }]}>
              <Text style={[styles.errorText, { color: theme.error }]}>{error}</Text>
            </View>
          )}

          <View style={[styles.inputContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <TextInput
              style={[styles.input, { color: theme.text }]}
              placeholder="Adresse e-mail"
              placeholderTextColor={theme.textMuted}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!isLoading}
            />
          </View>

          <View style={[styles.inputContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <TextInput
              style={[styles.input, { color: theme.text }]}
              placeholder="Mot de passe"
              placeholderTextColor={theme.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              editable={!isLoading} onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              accessibilityRole="button" accessibilityLabel={showPassword?'Masquer le mot de passe':'Afficher le mot de passe'}
              style={styles.eyeButton}
            >
              <Icon name={showPassword?'eye-off-outline':'eye-outline'} size={22} color={theme.textSecondary}/>
            </TouchableOpacity>
          </View>

          <TouchableOpacity accessibilityRole="button" disabled={isLoading} style={{paddingVertical:12,alignSelf:'flex-end'}}
            onPress={()=>{setPassword('');setShowPassword(false);clearError();setRecover(true);}}>
            <Text style={{color:theme.primary,fontWeight:'700'}}>Mot de passe oublié ?</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.loginButton, { backgroundColor: theme.primary }]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginButtonText}>Se connecter</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity disabled={isLoading} accessibilityRole="button" onPress={()=>{
            clearError();setPassword('');setShowPassword(false);navigation.navigate('RegisterAgency');
          }} style={{padding:16,marginTop:10,alignItems:'center'}}>
            <Text style={{color:theme.primary,fontWeight:'700'}}>Créer mon agence</Text>
          </TouchableOpacity>
        </View>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoContainer: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 64, height: 64, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  logoText: { fontSize: 32, fontWeight: 'bold', color: '#fff' },
  title: { fontSize: 28, fontWeight: 'bold', marginTop: 16 },
  subtitle: { fontSize: 16, marginTop: 8 },
  formContainer: { width: '100%' },
  errorContainer: { padding: 12, borderRadius: 8, marginBottom: 16 },
  errorText: { fontSize: 14, textAlign: 'center' },
  inputContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, marginBottom: 16, paddingHorizontal: 16 },
  input: { flex: 1, height: 50, fontSize: 16 },
  eyeButton: { padding: 8 },
  loginButton: { height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  loginButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default LoginScreen;
