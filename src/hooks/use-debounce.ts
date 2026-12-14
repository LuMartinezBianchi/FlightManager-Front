import { useEffect, useState } from 'react';

// Devuelve `valor` recien cuando pasan `ms` milisegundos sin que cambie.
export function useDebounce<T>(valor: T, ms: number) {
  const [debounced, setDebounced] = useState(valor);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(valor), ms);
    return () => clearTimeout(id); // si cambia antes, se cancela la espera anterior
  }, [valor, ms]);

  return debounced;
}
