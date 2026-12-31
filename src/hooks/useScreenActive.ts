import { useJournal } from '../offline/journal';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

export function useScreenActive() {
  const focused = useIsFocused();
  const [state, setState] = useState(AppState.currentState);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', setState);
    setState(AppState.currentState);
    return () => subscription.remove();
  }, []);
  const offline = useJournal(s => s.offline);
  return { offline, active: !offline && focused && (state == null || state === 'active') };
}
