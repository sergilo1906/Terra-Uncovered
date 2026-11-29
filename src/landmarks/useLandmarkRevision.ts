// Les pantalles rellegeixen els segells quan una transacció de visites ha acabat.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { subscribeLandmarkEvents } from '../database/landmarkVisits';

export function useLandmarkRevision() {
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    const refresh = () => setRevision((value) => value + 1);
    refresh();
    const remove = subscribeLandmarkEvents(refresh);
    const state = AppState.addEventListener('change', (value) => { if (value === 'active') refresh(); });
    return () => { remove(); state.remove(); };
  }, []));
  return revision;
}
