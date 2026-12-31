import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, Text, View } from 'react-native';
import { useAuthStore } from '../stores/authStore';
import { useThemeColors } from '../stores/themeStore';
import { apiClient } from '../api/client';
import { clearDraft, draftKey, loadDraft, saveDraft, type Draft } from './drafts';

export function useDraftScope() {
  return useAuthStore(s => [s.user?.id, s.role, s.user?.Idagence, s.user?.Idsuccursale].join('.'));
}

export function useDraft<T extends object>(form: string | null, value: T, restore: (data: T) => void, resumeAt?: number) {
  const { user, role } = useAuthStore();
  const theme = useThemeColors();
  const key = form && user && role ? draftKey(apiClient.defaults.baseURL ?? '', user.id, role,
    user.Idagence ?? 0, user.Idsuccursale ?? 0, form) : null;
  const [found, setFound] = useState<Draft<T> | null>(null);
  const [ready, setReady] = useState(!key);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const snapshot = JSON.stringify(value);
  const previous = useRef(snapshot);
  const finished = useRef(false);
  const pending = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!key) return;
    let live = true;
    loadDraft<T>(key).then(record => {
      if (!live) return;
      if (record && resumeAt === record.at) {
        previous.current = JSON.stringify(record.value);
        restore(record.value);
        setStatus('Brouillon repris · Vérifiez les informations');
        setReady(true);
      } else if (record) setFound(record);
      else setReady(true);
    }).catch(() => {
      if (live) { setFailed(true); setStatus('Lecture du brouillon impossible.'); setReady(true); }
    });
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') pending.current?.();
    });
    return () => { live = false; sub.remove(); pending.current?.(); };
  }, [key]);

  useEffect(() => {
    if (!key || !ready || finished.current || previous.current === snapshot) return;
    previous.current = snapshot;
    setStatus('Sauvegarde…');
    const flush = () => {
      if (finished.current || pending.current !== flush) return;
      pending.current = null;
      void saveDraft(key, JSON.parse(snapshot)).then(() => {
        if (previous.current === snapshot) { setFailed(false); setStatus('Brouillon enregistré sur cet appareil'); }
      }).catch(() => { setFailed(true); setStatus('Brouillon non enregistré. Gardez cet écran ouvert.'); });
    };
    pending.current = flush;
    const timer = setTimeout(flush, 300);
    return () => clearTimeout(timer);
  }, [snapshot, ready, key]);

  async function finish() {
    if (!key) return;
    finished.current = true;
    pending.current = null;
    try { await clearDraft(key); }
    catch { Alert.alert('Enregistrement confirmé', 'Le brouillon local n’a pas pu être supprimé. Écartez-le à la prochaine ouverture.'); }
  }

  const prompt = !ready && <View style={{padding:20,gap:18,backgroundColor:theme.surface,borderRadius:16}}>
    <Text style={{color:theme.text,fontWeight:'700'}}>{found ? 'Brouillon du ' + new Date(found.at).toLocaleString('fr-FR') : 'Recherche du brouillon…'}</Text>
    {found && <>
      <Pressable accessibilityRole="button" onPress={() => {
        previous.current = JSON.stringify(found.value);
        restore(found.value); setFound(null); setReady(true); setStatus('Brouillon repris · Vérifiez les informations');
      }}><Text style={{color:theme.primary,fontWeight:'700',paddingVertical:10}}>Reprendre la saisie</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => Alert.alert('Effacer le brouillon ?', 'Cette action est définitive.', [
        {text:'Annuler',style:'cancel'}, {text:'Effacer',style:'destructive',onPress:() => {
          if (key) void clearDraft(key).then(() => { setFound(null); setReady(true); })
            .catch(() => Alert.alert('Suppression impossible', 'Réessayez dans un instant.'));
        }},
      ])}><Text style={{color:theme.error,paddingVertical:10}}>Effacer et recommencer</Text></Pressable>
    </>}
  </View>;
  const notice = status ? <Text accessibilityLiveRegion="polite" style={{color:failed ? theme.error : theme.textSecondary}}>{status}</Text> : null;
  return { prompt, notice, finish, flush: () => pending.current?.() };
}
