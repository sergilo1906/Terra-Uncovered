// L'adreça del diari continua obrint el quadern o una expedició concreta.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { JournalEntryScreen } from '../src/screens/JournalScreen';

export default function JournalRoute() {
  const { openTrip, edit } = useLocalSearchParams<{ openTrip?: string; edit?: string }>();
  return openTrip !== undefined && openTrip !== ''
    ? <JournalEntryScreen openTrip={openTrip} edit={edit} />
    : <Redirect href="/memories" />;
}
