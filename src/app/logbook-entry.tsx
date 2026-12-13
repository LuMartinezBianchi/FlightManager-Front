import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, SectionList, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchAeropuertos, type Aeropuerto } from '@/api/aeropuertos';
import { fetchLibro, LibroError, saveHoja } from '@/api/libro';
import { fetchVuelos } from '@/api/vuelos';
import { AeropuertoInput } from '@/components/aeropuerto-input';
import { DateTimeField } from '@/components/date-time-field';
import { SignaturePad } from '@/components/signature-pad';
import { colors } from '@/constants/theme';
import { hasFlown } from '@/data/flight-log';
import { prellenarDesdeVuelo, sections, validateLogbook, type Field } from '@/logbook/logbook-form';
import { styles } from '@/styles/logbook-entry-styles';
import { conDosPuntos } from '@/utils/fecha-hora';

const errorText = { color: colors.red, fontSize: 12, marginTop: 4 };

// Formulario del libro de vuelo, con los campos de la hoja en su orden.
// Recibe el id del vuelo. Si ya tiene hoja guardada la muestra; si no, la arma con lo que se sabe del vuelo
// (fecha, aeropuertos en OACI y avion). Las horas de salida y llegada las completa el piloto.

export default function LogbookEntryScreen() {
  const params = useLocalSearchParams<{ vueloId?: string }>();
  const vueloId = Number(params.vueloId) || null;
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [aeropuertos, setAeropuertos] = useState<Aeropuerto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [fechaDelVuelo, setFechaDelVuelo] = useState('');
  
  // Mientras se firma, la lista no debe scrollear
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const handleDrawingChange = useCallback((drawing: boolean) => setScrollEnabled(!drawing), []);

  useEffect(() => {
    // Sin id no hay vuelo que cargar: se rechaza igual que cualquier otro error de carga
    const inicio = !vueloId ? Promise.reject(new Error('Falta elegir el vuelo')) : null;

    (inicio ?? Promise.resolve()).then(() => Promise.all([fetchVuelos(), fetchAeropuertos(), fetchLibro()])
      .then(([vuelos, catalogo, hojas]) => {
        setAeropuertos(catalogo);
        const vuelo = vuelos.find((v) => v.id === vueloId);
        if (!vuelo) throw new Error('No se encontró el vuelo');
        if (!hasFlown(vuelo, new Date())) throw new Error('El vuelo todavía no se realizó: no se puede cargar su libro de vuelo');

        setFechaDelVuelo(vuelo.date);

        const guardada = hojas.find((h) => h.vueloId === vueloId);
        if (guardada) {
          setEditing(true);
          setForm(Object.fromEntries(Object.entries(guardada).map(([clave, valor]) => [clave, String(valor)])));
        } else {
          const icaoPorIata = Object.fromEntries(catalogo.map((a) => [a.iata, a.icao]));
          setForm(prellenarDesdeVuelo(vuelo, icaoPorIata));
        }
      }))
      .catch((err: Error) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [vueloId]);

  function change(key: string, text: string) {
    setForm({ ...form, [key]: text });
    if (errors[key]) {
      const { [key]: _resuelto, ...resto } = errors;
      setErrors(resto);
    }
  }

  async function save() {
    const encontrados = validateLogbook(form);
    setErrors(encontrados);
    setSaveError(null);
    if (Object.keys(encontrados).length > 0 || !vueloId) return;

    setSaving(true);
    try {
      await saveHoja(vueloId, form);
      // El detalle del vuelo lo busca por numero y fecha: si la fecha cambio, se vuelve a la lista del libro
      if (form.fecha === fechaDelVuelo) router.back();
      else router.dismissTo('/flight-log');
    } catch (err) {
      if (err instanceof LibroError) setErrors(err.errores);
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function renderField(item: Field, index: number, total: number) {
    return (
      <View key={item.key} style={[styles.fieldBox, total > 1 && index === 0 ? styles.halfLeft : styles.halfRight]}>
        <Text style={styles.label}>
          {item.label}
          {item.required ? ' *' : ''}
        </Text>
        {item.kind === 'signature' ? (
          <SignaturePad
            value={form[item.key] ?? ''}
            onChange={(dataUrl) => change(item.key, dataUrl)}
            onDrawingChange={handleDrawingChange}
          />
        ) : item.kind === 'date' ? (
          <DateTimeField
            mode="date"
            style={styles.input}
            value={form[item.key] ?? ''}
            onChange={(text) => change(item.key, text)}
            maximumDate={new Date()}
          />
        ) : item.kind === 'time' ? (
          <DateTimeField
            mode="time"
            style={styles.input}
            value={form[item.key] ?? ''}
            onChange={(text) => change(item.key, text)}
          />
        ) : item.key === 'desde' || item.key === 'hasta' ? (
          <AeropuertoInput
            style={styles.input}
            onChangeText={(text) => change(item.key, text)}
            value={form[item.key] ?? ''}
            placeholder={item.placeholder}
            aeropuertos={aeropuertos}
            codigo="icao"
          />
        ) : (
          <TextInput
            style={styles.input}
            onChangeText={(text) => change(item.key, item.kind === 'duration' ? conDosPuntos(text) : text)}
            value={form[item.key] ?? ''}
            placeholder={item.placeholder}
            placeholderTextColor={colors.textDim}
            keyboardType={item.keyboardType}
            autoCapitalize={item.autoCapitalize ?? 'sentences'}
          />
        )}
        {errors[item.key] && <Text style={errorText}>{errors[item.key]}</Text>}
      </View>
    );
  }

  if (loading || loadError) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: 'Cargar libro de vuelo' }} />
        <Text style={[styles.info, styles.form]}>{loading ? 'Cargando vuelo…' : loadError}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: editing ? 'Editar registro' : 'Cargar libro de vuelo' }} />

      <SectionList
        sections={sections.map((section) => ({ title: section.title, data: section.rows }))}
        keyExtractor={(row) => row[0].key}
        style={styles.form}
        scrollEnabled={scrollEnabled}
        keyboardShouldPersistTaps="handled"
        renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
        renderItem={({ item: row }) => (
          <View style={styles.row}>
            {row.map((field, index) => renderField(field, index, row.length))}
            {/* Un campo de media fila deja la otra mitad vacia, para que mida lo mismo que los de a dos */}
            {row.length === 1 && row[0].half && <View style={styles.halfSpacer} />}
          </View>
        )}
      />

      <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
        {saveError && <Text style={[errorText, styles.saveError]}>{saveError}</Text>}
        <Pressable style={[styles.primaryButton, saving && styles.primaryButtonDisabled]} onPress={save} disabled={saving}>
          <Ionicons name="save-outline" size={20} style={styles.buttonIcon} />
          <Text style={styles.primaryButtonText}>
            {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar registro'}
          </Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}
