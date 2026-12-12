import { useState } from 'react';
import { Pressable, Text, TextInput, type TextInputProps } from 'react-native';

import { type Aeropuerto } from '@/api/aeropuertos';
import { colors } from '@/constants/theme';
import { useDebounce } from '@/hooks/use-debounce';

const ESPERA_MS = 400;
const MAX_SUGERENCIAS = 5;

// Ignora tildes y mayusculas: "cordoba" encuentra "Córdoba"
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();

type Props = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (texto: string) => void;
  aeropuertos: Aeropuerto[];
  codigo?: 'iata' | 'icao'; // que sigla se guarda en el campo
};

// Campo de origen o destino: sugiere aeropuertos cuando el usuario deja de escribir.
export function AeropuertoInput({ value, onChangeText, aeropuertos, codigo = 'iata', onBlur, ...resto }: Props) {
  const [abierto, setAbierto] = useState(false);
  const debounced = useDebounce(value, ESPERA_MS);
  const busqueda = normalizar(debounced);

  // Se busca solo si se esta escribiendo, ya hubo una pausa y la sigla todavia no esta completa
  const buscar =
    abierto &&
    value === debounced &&
    busqueda !== '' &&
    aeropuertos.length > 0 &&
    !aeropuertos.some((a) => a[codigo] === normalizar(value));

  const sugerencias = buscar
    ? aeropuertos
        .filter(
          (a) => a.iata.startsWith(busqueda) || a.icao.startsWith(busqueda) || normalizar(a.name).includes(busqueda),
        )
        .slice(0, MAX_SUGERENCIAS)
    : [];

  return (
    <>
      <TextInput
        {...resto}
        value={value}
        autoCapitalize="characters"
        autoCorrect={false}
        onChangeText={(texto) => {
          onChangeText(texto);
          setAbierto(true);
        }}
        onBlur={(evento) => {
          onBlur?.(evento);
          setTimeout(() => setAbierto(false), 150); // da tiempo a tocar una sugerencia
        }}
      />
      {sugerencias.map((a) => (
        <Pressable
          key={a.iata}
          style={{ paddingVertical: 8 }}
          onPress={() => {
            onChangeText(a[codigo]);
            setAbierto(false);
          }}
        >
          <Text style={{ color: colors.text }}>
            {a[codigo]} · {a.name}
          </Text>
        </Pressable>
      ))}
      {buscar && sugerencias.length === 0 && (
        <Text style={{ color: colors.textDim, paddingVertical: 8 }}>No encontramos ese aeropuerto</Text>
      )}
    </>
  );
}
