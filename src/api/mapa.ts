// Llamadas a la API del mapa de un vuelo.
import type { Airport } from '@/components/flight-map';

import { API_URL } from './config';
import { fetchConSesion } from './sesion';

export type MapaVuelo = {
  number: string;
  origin: Airport;
  destination: Airport;
};

// GET /api/vuelos/:id/mapa: origen y destino con coordenadas.
export async function fetchMapaVuelo(id: number): Promise<MapaVuelo> {
  const response = await fetchConSesion(`${API_URL}/api/vuelos/${id}/mapa`);

  if (!response.ok) {
    throw new Error('No se pudo cargar el mapa');
  }

  return response.json();
}
