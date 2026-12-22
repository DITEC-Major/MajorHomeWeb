import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FIELDS, isComplete } from './config';

export default function SettingsScreen({ initial, onSave, onCancel, onClear }) {
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState(initial ?? {});
  const [show, setShow] = useState(false);
  const ready = isComplete(values);

  const save = () => {
    if (!ready) return;
    onSave(Object.fromEntries(FIELDS.map(f => [f.id, values[f.id].trim()])));
  };

  const button = (label, onPress, color, disabled) => (
    <TouchableOpacity onPress={onPress} disabled={disabled}
      style={{ paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1,
        borderColor: color + '88', backgroundColor: color + '22', marginTop: 10, opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ color, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#0a0f1e', paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 6 }}>Nastavenie pripojenia</Text>
        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, marginBottom: 16 }}>
          Údaje sa uložia iba v tomto prehliadači (zariadení). Nezadávaj sem PubNub Secret Key.
        </Text>
        {FIELDS.map(f => (
          <View key={f.id} style={{ marginBottom: 12 }}>
            <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 4 }}>{f.label}</Text>
            <TextInput
              value={values[f.id] ?? ''}
              onChangeText={t => setValues(v => ({ ...v, [f.id]: t }))}
              secureTextEntry={f.secret && !show}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              accessibilityLabel={f.label}
              style={{ color: '#fff', fontSize: 16, padding: 12, borderRadius: 10, borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.15)', backgroundColor: 'rgba(255,255,255,0.05)' }}
            />
          </View>
        ))}
        {button(show ? 'Skryť kľúče' : 'Zobraziť kľúče', () => setShow(v => !v), '#94a3b8')}
        {button('Uložiť a pripojiť', save, '#34d399', !ready)}
        {onCancel && button('Späť bez zmeny', onCancel, '#60a5fa')}
        {onClear && button('Vymazať údaje z tohto zariadenia', onClear, '#fb7185')}
      </ScrollView>
    </View>
  );
}
