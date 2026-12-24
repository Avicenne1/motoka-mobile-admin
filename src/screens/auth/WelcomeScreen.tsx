import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/AppNavigator';
import { useThemeColors, useThemeStore } from '../../stores/themeStore';
import { finishWelcome } from '../../utils/welcome';
import WelcomeArt from './WelcomeArt';

const pages = [
  { title: 'Le transport,', accent: 'mieux organisé.', text: 'Avec Motoka, gérez vos courses, vos passagers et vos colis depuis une seule application.' },
  { title: 'De Beni à Goma,', accent: 'suivez chaque trajet.', text: 'Contrôlez les billets, suivez les véhicules et retrouvez les colis attendus à chaque succursale.' },
  { title: 'Votre agence,', accent: 'en un coup d’œil.', text: 'Comparez les recettes et les dépenses de vos succursales pour mieux piloter votre activité.' },
];

function Presentation({ exit, trips, verify, replay = false }: { verify?: () => void; trips?: () => void; exit: (register: boolean) => void; replay?: boolean }) {
  const t = useThemeColors();
  const dark = useThemeStore(s => s.isDark);
  const { width: windowWidth, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = windowWidth - insets.left - insets.right;
  const hero = Math.max(180, Math.min(width - 44, 430, (height - insets.top - insets.bottom - 340) * 1.12));
  const [page, setPage] = useState(0);
  const pager = useRef<ScrollView>(null);
  const offset = useRef(new Animated.Value(0)).current;
  const last = page === pages.length - 1;
  const compact = height < 740 || fontScale > 1.15;
  const jump = (index: number) => {
    setPage(index);
    pager.current?.scrollTo({ x: width * index, animated: true });
  };
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
    <View style={{ paddingHorizontal: 22, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ backgroundColor: '#2563EB', width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: 'white', fontSize: 23, fontWeight: '900' }}>M</Text>
      </View>
      <Text style={{ flex: 1, color: t.text, fontWeight: '800', fontSize: 21 }}>Motoka</Text>
      <Pressable accessibilityRole="button" onPress={() => exit(false)} style={{ paddingVertical: 14, paddingLeft: 10 }}>
        <Text style={{ color: t.textSecondary, fontWeight: '600' }}>{replay ? 'Fermer' : 'Passer'}</Text>
      </Pressable>
    </View>
    <Animated.ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
      style={{ flex: 1 }} scrollEventThrottle={16}
      onLayout={() => pager.current?.scrollTo({ x: page * width, animated: false })}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], { useNativeDriver: true })}
      onMomentumScrollEnd={e => setPage(Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / width))))}>
      {pages.map((p, index) => <ScrollView key={p.title} style={{ width, flexGrow: 0 }}
        importantForAccessibility={page === index ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={page !== index}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 18, gap: compact ? 14 : 22 }}>
        <Animated.View style={{ width: hero, height: hero * 286 / 340, borderRadius: 32, overflow: 'hidden',
          transform: [{ scale: offset.interpolate({ inputRange: [(index-1)*width, index*width, (index+1)*width],
            outputRange: [0.88,1,0.88], extrapolate: 'clamp' }) }] }}>
          <WelcomeArt index={index} dark={dark}/>
        </Animated.View>
        <View style={{ width: '100%', maxWidth: 480, gap: 12 }}>
          <Text accessibilityRole="header" style={{ color: t.text, textAlign: 'center', fontSize: compact ? 26 : 30, fontWeight: '800', letterSpacing: -0.7 }}>
            {p.title}{'\n'}<Text style={{ color: dark ? '#79ADFF' : t.primary }}>{p.accent}</Text>
          </Text>
          <Text style={{ color: t.textSecondary, textAlign: 'center', fontSize: 16, lineHeight: 24 }}>{p.text}</Text>
        </View>
      </ScrollView>)}
    </Animated.ScrollView>
    <View style={{ paddingHorizontal: 22, paddingBottom: 10, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', alignSelf: 'center', marginBottom: 8 }}>
        {pages.map((p, i) => <Pressable key={p.title} accessibilityRole="button" accessibilityLabel={'Page ' + (i+1) + ' sur 3'}
          accessibilityState={{ selected: page === i }} onPress={() => jump(i)} style={{ paddingVertical: 16, paddingHorizontal: 7 }}>
          <View style={{ width: page === i ? 28 : 9, height: 9, borderRadius: 6, backgroundColor: page === i ? t.primary : t.border }}/>
        </Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={() => last ? exit(!replay) : jump(page+1)}
        style={({ pressed }) => ({ backgroundColor: pressed ? '#1D4ED8' : '#2563EB', borderRadius: 16, flexDirection: 'row',
          alignItems: 'center', justifyContent: 'center', gap: 12, padding: 17 })}>
        <Text style={{ color: 'white', fontWeight: '700', fontSize: 17 }}>{last ? replay ? 'Revenir au profil' : 'Créer mon agence' : 'Suivant'}</Text>
        <MaterialCommunityIcons name={last && replay ? 'check' : 'arrow-right'} size={22} color="white"/>
      </Pressable>
      {verify && <Pressable accessibilityRole="button" onPress={verify} style={{paddingVertical:10,alignItems:'center'}}>
        <Text style={{fontWeight:'700',color:t.primary}}>Suivre un colis ou vérifier un billet</Text>
      </Pressable>}
      {trips && <Pressable accessibilityRole="button" onPress={trips} style={{paddingVertical:12,alignItems:'center'}}>
        <Text style={{fontWeight:'700',fontSize:16,color:t.primary}}>Trouver un voyage →</Text>
      </Pressable>}
      {!replay && <Pressable accessibilityRole="button" onPress={() => exit(false)} style={{ paddingVertical: 17 }}>
        <Text style={{ color: t.textSecondary, textAlign: 'center' }}>Déjà un compte ? <Text style={{ color: dark ? '#79ADFF' : t.primary, fontWeight: '700' }}>Se connecter</Text></Text>
      </Pressable>}
    </View>
  </SafeAreaView>;
}

export function WelcomeScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Welcome'>) {
  const leaving = useRef(false);
  return <Presentation verify={() => navigation.navigate('Verification')} trips={() => navigation.navigate('PublicTrips')} exit={async register => {
    if (leaving.current) return;
    leaving.current = true;
    await finishWelcome();
    navigation.reset({ index: register ? 1 : 0, routes: register ? [{ name: 'Login' }, { name: 'RegisterAgency' }] : [{ name: 'Login' }] });
  }}/>;
}

export function DiscoverScreen({ navigation }: { navigation: { goBack: () => void } }) {
  return <Presentation replay exit={() => navigation.goBack()}/>;
}
