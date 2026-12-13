import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';

import { type Aeropuerto } from '@/api/aeropuertos';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useDebounce } from '@/hooks/use-debounce';

const ESPERA_MS = 400;

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();

type Props = TextInputProps & {
  value: string;
  onChangeText: (texto: string) => void;
  aeropuertos: Aeropuerto[];
  codigo?: 'iata' | 'icao';
};

// Campo de origen o destino: sugiere aeropuertos cuando el usuario deja de escribir.
export function AeropuertoInput({ value, onChangeText, aeropuertos, codigo = 'iata', onBlur, ...resto }: Props) {
  const [abierto, setAbierto] = useState(false);
  const debounced = useDebounce(value, ESPERA_MS);
  const busqueda = normalizar(debounced);

  // Se busca solo si se esta escribiendo y ya hubo una pausa
  const buscar = abierto && value === debounced && busqueda !== '' && aeropuertos.length > 0;

  const sugerencias = buscar
    ? aeropuertos
        .filter(
          (a) => a.iata.startsWith(busqueda) || a.icao.startsWith(busqueda) || normalizar(a.name).includes(busqueda),
        )
    : [];

  return (
    <>
      <TextInput
        placeholderTextColor={colors.textDim}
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
      {sugerencias.length > 0 && (
        <ScrollView style={styles.lista} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {sugerencias.map((a, indice) => {
            const sigla = codigo === 'icao' ? a.icao : a.iata;
            return (
              <Pressable
                key={a.iata}
                style={({ pressed }) => [styles.opcion, indice > 0 && styles.separador, pressed && styles.presionada]}
                onPress={() => {
                  onChangeText(sigla);
                  setAbierto(false);
                }}
              >
                <Text style={styles.sigla}>{sigla}</Text>
                <Text style={styles.nombre} numberOfLines={2}>
                  {a.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {buscar && sugerencias.length === 0 && <Text style={styles.aviso}>No encontramos ese aeropuerto</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  // Lista desplegable: altura limitada, el resto se ve deslizando
  lista: {
    maxHeight: 220,
    flexGrow: 0,
    marginTop: spacing.xs,
    backgroundColor: colors.card2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  opcion: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  separador: { borderTopWidth: 1, borderTopColor: colors.border },
  presionada: { backgroundColor: colors.cyanSoft },
  sigla: { color: colors.cyan, fontSize: fontSize.md, fontWeight: 'bold' },
  nombre: { color: colors.textDim, fontSize: fontSize.sm },
  aviso: { color: colors.textDim, fontSize: fontSize.sm, marginTop: spacing.xs },
});
