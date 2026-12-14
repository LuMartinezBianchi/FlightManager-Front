import { useLocalSearchParams } from 'expo-router';

import { FlightDetail } from '@/components/flight-detail';

// Detalle de un vuelo elegido en la lista de Vuelos. Recibe el id del vuelo.
export default function FlightDetailScreen() {
  const { vueloId } = useLocalSearchParams<{ vueloId?: string }>();
  return <FlightDetail vueloId={Number(vueloId)} />;
}
