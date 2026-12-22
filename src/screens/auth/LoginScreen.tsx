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
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.logoContainer}>
          <View style={[styles.logo, { backgroundColor: theme.primary }]}>
            <Text style={styles.logoText}>M</Text>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>Motoka</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Administration Transport
          </Text>
        </View>

        <View style={styles.formContainer}>
          {error && (
            <View style={[styles.errorContainer, { backgroundColor: theme.error + '20' }]}>
              <Text style={[styles.errorText, { color: theme.error }]}>{error}</Text>
            </View>
          )}

          <View style={[styles.inputContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <TextInput
              style={[styles.input, { color: theme.text }]}
              placeholder="Email"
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
              editable={!isLoading}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Text style={{ color: theme.textSecondary }}>
                {showPassword ? '🙈' : '👁️'}
              </Text>
            </TouchableOpacity>
          </View>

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
          <View style={{ marginTop: 26, paddingTop: 20, borderTopColor: theme.border, borderTopWidth: 1 }}>
            <Text style={{ textAlign: 'center', color: theme.textSecondary }}>Vous gérez une agence de transport ?</Text>
            <TouchableOpacity disabled={isLoading} accessibilityRole="button" onPress={() => {
              clearError(); setPassword(''); navigation.navigate('RegisterAgency');
            }} style={{ padding: 14, marginTop: 10, borderRadius: 12, backgroundColor: theme.primary + '18' }}>
              <Text style={{ textAlign: 'center', color: theme.primary, fontWeight: '700', fontSize: 16 }}>Créer mon agence →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoContainer: { alignItems: 'center', marginBottom: 40 },
  logo: { width: 80, height: 80, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  logoText: { fontSize: 40, fontWeight: 'bold', color: '#fff' },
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
