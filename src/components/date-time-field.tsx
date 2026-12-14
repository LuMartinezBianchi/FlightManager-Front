import { useState } from 'react';
import { Pressable, StyleProp, TextInput, TextStyle, View } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';

import { colors } from '@/constants/theme';
import { fechaATexto, fechaParaMostrar, horaATexto, textoAFecha, textoAHora } from '@/utils/fecha-hora';

type Props = {
  mode: 'date' | 'time';
  // "AAAA-MM-DD" si mode es date, "HH:MM" si es time; vacio si no se cargo
  value: string;
  onChange: (value: string) => void;
  style?: StyleProp<TextStyle>;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
};

export function DateTimeField({ mode, value, onChange, style, placeholder, minimumDate, maximumDate }: Props) {
  const [abierto, setAbierto] = useState(false);
  const aFecha = mode === 'date' ? textoAFecha : textoAHora;
  const aTexto = mode === 'date' ? fechaATexto : horaATexto;

  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setAbierto(true)}>
        <View pointerEvents="none">
          <TextInput
            style={style}
            value={mode === 'date' ? fechaParaMostrar(value) : value}
            placeholder={placeholder ?? (mode === 'date' ? 'DD/MM/AAAA' : '--:--')}
            placeholderTextColor={colors.textDim}
            editable={false}
          />
        </View>
      </Pressable>

      {/* La libreria abre un dialogo en Android y un panel inferior en iOS */}
      <DateTimePickerModal
        isVisible={abierto}
        mode={mode}
        // Sin valor (o con uno invalido) el selector arranca en el momento actual
        date={aFecha(value) ?? new Date()}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        is24Hour
        // En iOS, en_GB fuerza el formato de 24 horas
        locale={mode === 'time' ? 'en_GB' : 'es_AR'}
        isDarkModeEnabled
        themeVariant="dark"
        confirmTextIOS="Listo"
        customCancelButtonIOS={() => null}
        onConfirm={(fecha) => {
          setAbierto(false);
          onChange(aTexto(fecha));
        }}
        onCancel={() => setAbierto(false)}
      />
    </>
  );
}
