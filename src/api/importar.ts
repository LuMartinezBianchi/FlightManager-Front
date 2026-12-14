// Llamada a la API para importar el .xlsx: dias y vuelos viajan juntos en un solo pedido.
import { API_URL } from './config';
import { type DiaProgramacion } from './programacion';
import { fetchConSesion } from './sesion';
import { mensajeDeError, type NuevoVuelo } from './vuelos';

// POST /api/importar: el back guarda todo en una transaccion (si algo falla, no queda nada guardado).
export async function importarRoster(dias: DiaProgramacion[], vuelos: NuevoVuelo[]): Promise<void> {
  const response = await fetchConSesion(`${API_URL}/api/importar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dias, vuelos }),
  });

  if (!response.ok) throw await mensajeDeError(response);
}
