import { useLocalSearchParams } from 'expo-router';

import { FridgeScreen } from '@/features/fridges';

export default function FridgeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FridgeScreen id={id} />;
}
