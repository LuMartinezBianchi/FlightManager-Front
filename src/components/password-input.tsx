import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { colors } from '@/constants/theme';
import { styles } from '@/styles/auth-styles';

type Props = {
  value: string;
  onChangeText: (texto: string) => void;
};

// Campo de contraseña con un boton (ojo) para mostrarla u ocultarla.
// Lo usan Iniciar sesion y Crear cuenta. Siempre arranca oculta.
export function PasswordInput({ value, onChangeText }: Props) {
  const [visible, setVisible] = useState(false);
  // true desde que se oculta la contraseña hasta que se vuelve a escribir normalmente
  const recienOculta = useRef(false);

  function alternar() {
    recienOculta.current = visible;
    setVisible(!visible);
  }

  // iOS vacia el campo en la primera tecla despues de ocultar la contraseña: en vez de
  // "hola1" llega solo "1" (o "" si se borro). Si pasa eso, se recupera lo que ya estaba.
  function cambiarTexto(texto: string) {
    if (Platform.OS === 'ios' && recienOculta.current && value.length > 0) {
      if (texto.length === 1) {
        onChangeText(value + texto);
        return;
      }
      if (texto === '') {
        onChangeText(value.slice(0, -1));
        return;
      }
    }
    recienOculta.current = false;
    onChangeText(texto);
  }

  return (
    <View style={styles.passwordRow}>
      <TextInput
        style={styles.passwordInput}
        value={value}
        onChangeText={cambiarTexto}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Pressable
        style={styles.passwordButton}
        onPress={alternar}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      >
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textDim} />
      </Pressable>
    </View>
  );
}
