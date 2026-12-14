// Llamadas a la API del libro de vuelo: una hoja por vuelo, con los mismos keys del formulario.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { API_URL } from './config';
import { fetchConSesion } from './sesion';

// Campos del formulario (todo texto).
export type FormularioHoja = Record<string, string>;

// Hoja guardada: los campos del formulario y el id del vuelo al que pertenece.
export type HojaLibro = Record<string, string | number> & { vueloId: number };

// Error de guardado con un mensaje por campo (ej. { horaSalida: 'Hora inválida' }) para mostrarlo en el formulario.
export class LibroError extends Error {
  errores: Record<string, string>;

  constructor(mensaje: string, errores: Record<string, string> = {}) {
    super(mensaje);
    this.errores = errores;
  }
}

// GET /api/libro: todas las hojas guardadas.
export async function fetchLibro(): Promise<HojaLibro[]> {
  const response = await fetchConSesion(`${API_URL}/api/libro`);

  if (!response.ok) {
    throw new Error('No se pudo cargar el libro de vuelo');
  }

  return response.json();
}

// PUT /api/libro/:vueloId: guarda (o reemplaza) la hoja del vuelo.
export async function saveHoja(vueloId: number, hoja: FormularioHoja): Promise<void> {
  const response = await fetchConSesion(`${API_URL}/api/libro/${vueloId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(hoja),
  });

  if (!response.ok) {
    const body = await response.json();
    throw new LibroError(body.error ?? 'No se pudo guardar el libro de vuelo', body.errores);
  }
}

// POST /api/libro/exportar: pide el .xlsx de los vuelos elegidos, lo guarda y abre el menu de compartir.
export async function exportLibro(vueloIds: number[]): Promise<void> {
  const response = await fetchConSesion(`${API_URL}/api/libro/exportar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vueloIds),
  });

  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.error ?? 'No se pudo exportar el libro de vuelo');
  }

  // Guardamos el archivo en la cache del celular y lo compartimos.
  const archivo = new File(Paths.cache, 'libro_de_vuelo.xlsx');
  if (archivo.exists) archivo.delete();
  archivo.create();
  await archivo.write(new Uint8Array(await response.arrayBuffer()));

  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos');
  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: 'Libro de vuelo',
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
}
