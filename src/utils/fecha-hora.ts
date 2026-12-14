// Conversiones entre el texto que usa la app ("AAAA-MM-DD", "HH:MM") y el Date que pide el picker.
const dosDigitos = (n: number) => String(n).padStart(2, '0');

// Devuelve null si el texto no es una fecha que exista
export function textoAFecha(texto: string): Date | null {
  const partes = texto.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!partes) return null;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(anio, mes - 1, dia);
  return fecha.getMonth() === mes - 1 && fecha.getDate() === dia ? fecha : null;
}

export function fechaATexto(fecha: Date): string {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

// "AAAA-MM-DD" -> "DD/MM/AAAA", solo para mostrar. Cualquier otro texto queda igual.
export function fechaParaMostrar(texto: string): string {
  return texto.replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3/$2/$1');
}

// Devuelve el dia de hoy con esa hora, o null si el texto no es una hora valida
export function textoAHora(texto: string): Date | null {
  const partes = texto.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!partes) return null;
  const [horas, minutos] = [Number(partes[1]), Number(partes[2])];
  if (horas > 23 || minutos > 59) return null;
  const fecha = new Date();
  fecha.setHours(horas, minutos, 0, 0);
  return fecha;
}

export function horaATexto(fecha: Date): string {
  return `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`;
}

// Para duraciones h:mm: deja solo digitos (hasta 4) y pone ":" antes de los dos ultimos
export function conDosPuntos(texto: string): string {
  const digitos = texto.replace(/\D/g, '').slice(0, 4);
  return digitos.length <= 2 ? digitos : `${digitos.slice(0, -2)}:${digitos.slice(-2)}`;
}
