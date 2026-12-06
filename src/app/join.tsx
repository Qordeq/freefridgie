import { useLocalSearchParams } from 'expo-router';

import { JoinScreen } from '@/features/fridges';

/** Також ціль посилання з QR: freefridgie://join?code=XXXXXX */
export default function JoinRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  return <JoinScreen initialCode={code} />;
}
