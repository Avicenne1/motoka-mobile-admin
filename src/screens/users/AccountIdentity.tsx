import React from 'react';
import { Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { roleNames, type Account } from '../../api/users';
import { useThemeColors } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { isManager } from './accounts';

export default function AccountIdentity({ account }: { account: Account }) {
  const t = useThemeColors();
  const self = useAuthStore(s => Number(s.user?.id) === Number(account.id));
  const manager = isManager(account);
  const driver = account.role_enum === 'chauffeur';
  const tint = manager ? t.success : driver ? t.info : t.primary;
  const scope = [account.agence?.nom, account.succursale?.nom].filter(Boolean).join(' · ');
  return <View style={{ gap: 7 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ padding: 10, borderRadius: 16, backgroundColor: tint + '18' }}>
        <MaterialCommunityIcons name={manager ? 'account-star' : driver ? 'steering' : 'account'} color={tint} size={24}/>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>
          {[account.name, account.prenom].filter(Boolean).join(' ')}{self && ' · Vous'}
        </Text>
        <Text style={{ color: t.textSecondary }}>{roleNames[account.role_enum] ?? account.role_enum}</Text>
      </View>
    </View>
    <Text style={{ color: t.text }}>{account.email}</Text>
    {!!scope && <Text style={{ color: t.textSecondary }}>{scope}</Text>}
    <Text style={{ color: account.est_actif ? t.success : t.error, fontWeight: '600' }}>
      {account.est_actif ? 'Actif' : 'Désactivé'}{manager && ' · Responsable de succursale'}
    </Text>
  </View>;
}
