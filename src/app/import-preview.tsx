import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { type Aeropuerto, fetchAeropuertos } from '@/api/aeropuertos';
import { importarRoster } from '@/api/importar';
import { AeropuertoInput } from '@/components/aeropuerto-input';
import { DateTimeField } from '@/components/date-time-field';
import { colors } from '@/constants/theme';
import { type DutyType, type ParsedDuty } from '@/data/flights';
import { styles } from '@/styles/import-preview-styles';
import { fechaParaMostrar } from '@/utils/fecha-hora';
import { buildParsedDuty, parseFlights } from '@/utils/parse-flights';

const DUTY_TYPES: DutyType[] = ['vuelo', 'deadhead', 'reserva', 'franco', 'sin_asignar'];

const DUTY_LABELS: Record<DutyType, string> = {
  vuelo: 'Vuelo',
  deadhead: 'Deadhead',
  reserva: 'Reserva',
  franco: 'Franco',
  sin_asignar: 'Sin asignar',
};

type EditForm = { number: string; date: string; from: string; to: string; dep: string; arr: string; aircraft: string; crew: string };

const EMPTY_FORM: EditForm = { number: '', date: '', from: '', to: '', dep: '', arr: '', aircraft: '', crew: '' };

// Agregar vuelos desde .xlsx, paso 2: revisar lo que se detecto en el archivo.
export default function ImportPreviewScreen() {
  const { uri, name } = useLocalSearchParams<{ uri: string; name?: string }>();

  // Filas del archivo (se pueden editar y borrar antes de importar) y estado de la lectura.
  const [flights, setFlights] = useState<ParsedDuty[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [editing, setEditing] = useState<ParsedDuty | null>(null);
  const [form, setForm] = useState<EditForm>(EMPTY_FORM);
  const [dutyType, setDutyType] = useState<DutyType>('vuelo');
  const [deleting, setDeleting] = useState<ParsedDuty | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Catalogo para las sugerencias de origen y destino. Si falla, los campos se completan a mano.
  const [aeropuertos, setAeropuertos] = useState<Aeropuerto[]>([]);
  useEffect(() => {
    fetchAeropuertos()
      .then(setAeropuertos)
      .catch(() => {});
  }, []);

  // Al abrir la pantalla: lee el archivo elegido (uri), lo parsea y guarda las filas en flights.
  useEffect(() => {
    async function cargarArchivo() {
      try {
        const base64 = await new File(uri).base64();
        const result = parseFlights(base64);

        if ('globalError' in result) setGlobalError(result.globalError);
        else setFlights(result.duties);
      } catch {
        setGlobalError('No se pudo leer el archivo. Probá con otro.');
      }
      setLoading(false);
    }

    cargarArchivo();
  }, [uri]);

  const grouped = useMemo(() => {
    const errorRows = flights.filter((duty) => duty.error);
    const validFlights = flights.filter((duty) => !duty.error && duty.flight);
    const otherDays = flights.filter((duty) => !duty.error && !duty.flight);
    return { errorRows, validFlights, otherDays };
  }, [flights]);

  const sections = useMemo(() => {
    const list: { title: string; data: ParsedDuty[] }[] = [];
    if (grouped.errorRows.length > 0) list.push({ title: `CON ERRORES (${grouped.errorRows.length})`, data: grouped.errorRows });
    if (grouped.validFlights.length > 0) list.push({ title: `VUELOS VÁLIDOS (${grouped.validFlights.length})`, data: grouped.validFlights });
    if (grouped.otherDays.length > 0) list.push({ title: `OTROS DÍAS (${grouped.otherDays.length})`, data: grouped.otherDays });
    return list;
  }, [grouped]);

  const canImport = grouped.validFlights.length > 0 && grouped.errorRows.length === 0;

  // Manda en un solo pedido el tipo de cada dia que no es un vuelo comun (deadhead, reserva, franco, sin asignar) y
  // todos los vuelos. La API guarda todo o nada: si algo falla (ej. vuelo repetido), no queda nada a medias.
  async function importar() {
    setImporting(true);
    setImportError(null);
    try {
      await importarRoster(
        // dias sin vuelo
        flights
          .filter((duty) => !duty.error && duty.dutyType !== 'vuelo')
          .map((duty) => ({ date: duty.date, type: duty.dutyType })),
        // dias con vuelo
        grouped.validFlights.flatMap((duty) =>
          duty.flight
            ? [
                {
                  number: duty.flight.number,
                  date: duty.date,
                  from: duty.flight.from,
                  to: duty.flight.to,
                  dep: duty.flight.dep,
                  arr: duty.flight.arr,
                  duration: duty.flight.duration,
                  aircraft: duty.flight.aircraft,
                  crew: duty.flight.crew,
                },
              ]
            : [],
        ),
      );
      router.push('/import-success');
    } catch (error) {
      setImportError((error as Error).message);
      setImporting(false);
    }
  }

  function openEdit(duty: ParsedDuty) {
    setEditing(duty);
    setDutyType(duty.dutyType);
    setSaveError(null);
    setForm({
      number: duty.flight?.number ?? '',
      date: duty.date,
      from: duty.flight?.from ?? '',
      to: duty.flight?.to ?? '',
      dep: duty.flight?.dep ?? '',
      arr: duty.flight?.arr ?? '',
      aircraft: duty.flight?.aircraft ?? '',
      crew: duty.flight?.crew ?? '',
    });
  }

  function saveEdit() {
    if (!editing) return;
    const updated = buildParsedDuty({
      id: editing.id,
      dateText: form.date,
      numberText: form.number,
      originText: form.from,
      destinationText: form.to,
      departureText: form.dep,
      arrivalText: form.arr,
      aircraftText: form.aircraft,
      crewText: form.crew,
      dutyType,
    });

    if (updated.error) {
      setSaveError(updated.error);
      return;
    }

    setSaveError(null);
    setFlights((current) => current.map((duty) => (duty.id === editing.id ? updated : duty)));
    setEditing(null);
  }

  const isFlightType = dutyType === 'vuelo' || dutyType === 'deadhead';

  function handleDutyTypeChange(type: DutyType) {
    setDutyType(type);
    setSaveError(null);
    // Si el dia deja de ser vuelo/deadhead, los campos de vuelo se ocultan:
    // tambien los vaciamos para que no quede un vuelo "fantasma" guardado.
    if (type !== 'vuelo' && type !== 'deadhead') {
      setForm((f) => ({ ...f, number: '', from: '', to: '', dep: '', arr: '', aircraft: '', crew: '' }));
    }
  }

  function confirmDelete() {
    if (!deleting) return;
    setFlights((current) => current.filter((duty) => duty.id !== deleting.id));
    setDeleting(null);
    setEditing(null);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.cyan} size="large" />
        <Text style={styles.centerText}>Leyendo el archivo...</Text>
      </View>
    );
  }

  if (globalError) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={40} color={colors.red} />
        <Text style={styles.centerTitle}>No se pudo leer el archivo</Text>
        <Text style={styles.centerText}>{globalError}</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Elegir otro archivo</Text>
        </Pressable>
      </View>
    );
  }

  if (flights.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="document-outline" size={40} color={colors.textFaint} />
        <Text style={styles.centerTitle}>El archivo no tiene filas</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Elegir otro archivo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        style={styles.list}
        ListHeaderComponent={
          <View>
            <View style={styles.summary}>
              <Text style={styles.fileName}>{name ?? 'archivo.xlsx'}</Text>
              <View style={styles.chips}>
                <View style={styles.greenChip}>
                  <Text style={styles.greenChipText}>{grouped.validFlights.length} válidos</Text>
                </View>
                <View style={styles.redChip}>
                  <Text style={styles.redChipText}>{grouped.errorRows.length} con errores</Text>
                </View>
              </View>
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => <Text style={styles.group}>{section.title}</Text>}
        renderItem={({ item }) => (
          <Pressable style={[styles.row, item.error && styles.rowError]} onPress={() => openEdit(item)}>
            <View style={styles.dutyBadge}>
              <Text style={styles.dutyBadgeText}>{DUTY_LABELS[item.dutyType]}</Text>
            </View>

            {item.flight ? (
              <View style={styles.rowBody}>
                <View style={styles.mark}>
                  <Ionicons
                    name={item.error ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                    size={20}
                    color={item.error ? colors.red : colors.green}
                  />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {item.flight.number} · {item.flight.from} → {item.flight.to}
                  </Text>
                  <Text style={styles.rowDetail}>
                    {fechaParaMostrar(item.date)} · {item.flight.dep} → {item.flight.arr}
                  </Text>
                  {item.error && <Text style={styles.rowHint}>Tocá para corregir</Text>}
                </View>
                {item.error && (
                  <View style={styles.redChip}>
                    <Text style={styles.redChipText}>{item.error}</Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.rowBody}>
                <Text style={styles.rowDetail}>{fechaParaMostrar(item.date)}</Text>
                {item.error && (
                  <View style={styles.redChip}>
                    <Text style={styles.redChipText}>{item.error}</Text>
                  </View>
                )}
              </View>
            )}
          </Pressable>
        )}
      />

      <View style={styles.bottomBar}>
        {importError && <Text style={{ color: colors.red, marginBottom: 8 }}>{importError}</Text>}
        <Pressable
          style={[styles.primaryButton, (!canImport || importing) && styles.primaryButtonDisabled]}
          disabled={!canImport || importing}
          onPress={importar}
        >
          <Ionicons name="cloud-upload-outline" size={20} style={styles.buttonIcon} />
          <Text style={styles.primaryButtonText}>{importing ? 'Importando…' : 'Importar vuelos'}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.changeFile}>Cambiar archivo</Text>
        </Pressable>
      </View>

      <Modal
        visible={!!editing}
        animationType="slide"
        transparent
        // Con el boton atras de Android, primero se cierra la confirmacion
        onRequestClose={() => (deleting ? setDeleting(null) : setEditing(null))}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <View style={styles.dutyChips}>
                {DUTY_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    style={[styles.dutyChip, dutyType === type && styles.dutyChipActive]}
                    onPress={() => handleDutyTypeChange(type)}
                  >
                    <Text style={[styles.dutyChipText, dutyType === type && styles.dutyChipTextActive]}>
                      {DUTY_LABELS[type]}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.fieldBox}>
                <Text style={styles.label}>Fecha</Text>
                <DateTimeField mode="date" style={styles.input} value={form.date} onChange={(v) => setForm((f) => ({ ...f, date: v }))} />
              </View>

              {isFlightType && (
                <>
                  <View style={styles.fieldRow}>
                    <View style={[styles.fieldBox, styles.halfLeft]}>
                      <Text style={styles.label}>N.º de vuelo</Text>
                      <TextInput
                        style={styles.input}
                        value={form.number}
                        onChangeText={(v) => setForm((f) => ({ ...f, number: v.toUpperCase() }))}
                        autoCapitalize="characters"
                      />
                    </View>
                    <View style={[styles.fieldBox, styles.halfRight]}>
                      <Text style={styles.label}>Avión</Text>
                      <TextInput style={styles.input} value={form.aircraft} onChangeText={(v) => setForm((f) => ({ ...f, aircraft: v }))} />
                    </View>
                  </View>

                  <View style={styles.fieldRow}>
                    <View style={[styles.fieldBox, styles.halfLeft]}>
                      <Text style={styles.label}>Origen</Text>
                      <AeropuertoInput
                        style={styles.input}
                        value={form.from}
                        onChangeText={(v) => setForm((f) => ({ ...f, from: v }))}
                        aeropuertos={aeropuertos}
                      />
                    </View>
                    <View style={[styles.fieldBox, styles.halfRight]}>
                      <Text style={styles.label}>Destino</Text>
                      <AeropuertoInput
                        style={styles.input}
                        value={form.to}
                        onChangeText={(v) => setForm((f) => ({ ...f, to: v }))}
                        aeropuertos={aeropuertos}
                      />
                    </View>
                  </View>

                  <View style={styles.fieldRow}>
                    <View style={[styles.fieldBox, styles.halfLeft]}>
                      <Text style={styles.label}>Salida (hora local)</Text>
                      <DateTimeField mode="time" style={styles.input} value={form.dep} onChange={(v) => setForm((f) => ({ ...f, dep: v }))} />
                    </View>
                    <View style={[styles.fieldBox, styles.halfRight]}>
                      <Text style={styles.label}>Llegada (hora local)</Text>
                      <DateTimeField mode="time" style={styles.input} value={form.arr} onChange={(v) => setForm((f) => ({ ...f, arr: v }))} />
                    </View>
                  </View>

                  <View style={styles.fieldBox}>
                    <Text style={styles.label}>Tripulación</Text>
                    <TextInput
                      style={[styles.input, styles.multilineInput]}
                      value={form.crew}
                      onChangeText={(v) => setForm((f) => ({ ...f, crew: v }))}
                      multiline
                      placeholder="Un nombre por línea"
                      placeholderTextColor={colors.textDim}
                    />
                  </View>
                </>
              )}
            </ScrollView>

            {saveError && <Text style={styles.saveError}>{saveError}</Text>}

            <View style={styles.modalButtons}>
              <Pressable style={styles.primaryButton} onPress={saveEdit}>
                <Ionicons name="save-outline" size={20} color={colors.onAccent} style={styles.buttonIcon} />
                <Text style={styles.primaryButtonText}>Guardar cambios</Text>
              </Pressable>
              <Pressable style={styles.dangerButton} onPress={() => setDeleting(editing)}>
                <Ionicons name="trash-outline" size={20} color={colors.red} style={styles.buttonIcon} />
                <Text style={styles.dangerButtonText}>Eliminar fila</Text>
              </Pressable>
              <Pressable onPress={() => setEditing(null)}>
                <Text style={styles.changeFile}>Cancelar</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>

        {/* No es otro Modal: iOS no abre un segundo Modal hermano mientras este sigue abierto */}
        {deleting && (
          <View style={[StyleSheet.absoluteFill, styles.overlay]}>
            <View style={styles.dialog}>
              <View style={styles.dialogIcon}>
                <Ionicons name="trash-outline" size={28} color={colors.red} />
              </View>
              <Text style={styles.dialogTitle}>¿Eliminar esta fila?</Text>
              <Text style={styles.dialogText}>Se va a quitar de la vista previa. Esta acción no se puede deshacer.</Text>

              <View style={styles.dialogButtons}>
                <Pressable style={styles.cancelButton} onPress={() => setDeleting(null)}>
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </Pressable>
                <Pressable style={styles.deleteButton} onPress={confirmDelete}>
                  <Text style={styles.deleteButtonText}>Eliminar</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
}
