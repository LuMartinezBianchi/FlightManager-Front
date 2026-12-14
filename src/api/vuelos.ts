// Llamadas a la API de vuelos (los cargados por el parser o a mano).
import { API_URL } from './config';
import { fetchConSesion } from './sesion';
import { fechaParaMostrar } from '@/utils/fecha-hora';

export type Vuelo = {
  // vuelos.id: identifica al vuelo en el libro
  id: number;
  number: string;
  // YYYY-MM-DD
  date: string;
  from: string;
  to: string;
  dep: string;
  arr: string;
  duration: string;
  aircraft: string | null;
  crew?: string | null;
};

// Lo que se manda para guardar un vuelo nuevo. Avion y duracion son opcionales.
export type NuevoVuelo = Omit<Vuelo, 'id' | 'duration' | 'aircraft'> & { duration?: string; aircraft?: string };

// Arma el mensaje cuando el back rechaza el guardado: vuelos repetidos, fila con su motivo, o el error general.
export async function mensajeDeError(response: Response): Promise<Error> {
  const body = await response.json();

  if (body.duplicados) {
    return new Error(`Ya existen estos vuelos: ${fechaParaMostrar(body.duplicados.join(', '))}`);
  }
  if (body.errores) {
    return new Error(body.errores.map((e: { fila: number; mensaje: string }) => `Fila ${e.fila}: ${e.mensaje}`).join('\n'));
  }
  return new Error(body.error ?? 'No se pudo guardar');
}

// GET /api/vuelos: lista de vuelos.
export async function fetchVuelos(): Promise<Vuelo[]> {
  const response = await fetchConSesion(`${API_URL}/api/vuelos`);

  if (!response.ok) {
    throw new Error('No se pudo cargar los vuelos');
  }

  return response.json();
}

// POST /api/vuelos: guarda todos los vuelos juntos (si uno falla, no se guarda ninguno).
export async function createVuelos(vuelos: NuevoVuelo[]): Promise<void> {
  const response = await fetchConSesion(`${API_URL}/api/vuelos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vuelos),
  });

  if (!response.ok) throw await mensajeDeError(response);
}

// PUT /api/vuelos/:id: reemplaza el vuelo.
export async function updateVuelo(id: number, vuelo: NuevoVuelo): Promise<void> {
  const response = await fetchConSesion(`${API_URL}/api/vuelos/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vuelo),
  });

  if (!response.ok) throw await mensajeDeError(response);
}

// DELETE /api/vuelos/:id: borra el vuelo.
export async function deleteVuelo(id: number): Promise<void> {
  const response = await fetchConSesion(`${API_URL}/api/vuelos/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) throw await mensajeDeError(response);
}
