import React, { useState, useEffect, useRef } from 'react';
import PubNub from 'pubnub';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, StatusBar, ActivityIndicator, Platform, Animated,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { confirmAction, notify } from './dialog';
import { loadConfig, saveConfig, clearConfig } from './config';
import SettingsScreen from './SettingsScreen';

// =============================================================================
// Kľúče a kanály sa zadávajú v appke (pozri config.js).

const generateMockData = () => ({
  technologia: {
    datum_cas: null,
    exterier: null, interier: null,
    kotol_vstup: null, kotol_vystup_tuv: null, kotol_vystup_zas: null,
    solar_vstup: null, solar_vystup: null,
    krb_vstup: null, krb_vystup: null,
    podlaha_vstup: null, podlaha_vystup: null,
    mec_exterier: null,
    mec_posch_nastavene: null, mec_posch_vykur: null,
    mec_prizem_nastavene: null, mec_prizem_vykur: null,
    mec_tuv_nastavene: null, mec_tuv_realne: null,
    mec_kotol_modulacia: null, mec_kotol_prevadzka: null,
    mec_solar_kolektor: null, mec_solar_modulacia: null,
    mec_solar_zasobnik: null, mec_solar_prevadzka: null,
    mec_solar_prietok: null,
  },
  pivnica: {
    datum_cas: null,
    teplota:   null,
    vlhkost:   null,
  },
  brana: {
    stav:    null,
    teplota: null,
  },
  elektro: {
    faza1_prud: null, faza2_prud: null, faza3_prud: null,
    faza1_napatie: null, faza2_napatie: null, faza3_napatie: null,
    faza1_watt: null, faza2_watt: null, faza3_watt: null,
    faza1_kwh: null, faza2_kwh: null, faza3_kwh: null,
    spotreba_celkom: null,
    fv_vyroba: null, fv_zo_siete: null, fv_do_siete: null,
    fv_vyroba_dnes: null, fv_spotreba_dnes: null,
    fv_vyroba_7dni: null, fv_spotreba_7dni: null,
    fv_vyroba_celkom: null, fv_spotreba_celkom: null,
    fv_net_teraz: null,
    fv_l1_vyroba: null, fv_l1_spotreba: null, fv_l1_net: null,
    fv_l2_vyroba: null, fv_l2_spotreba: null, fv_l2_net: null,
    fv_l3_vyroba: null, fv_l3_spotreba: null, fv_l3_net: null,
    week_avg: null,
  },
  system: {
    uptime:                    null,
    cpu_temp:                  null,
    cpu_load:                  null,
    service_started:           null,
    rack_temp:                 null,
    ds210j:                    null,
    ds218j:                    null,
    bluetti_battery_percent:   null,
    bluetti_runtime_min:       null,
    bluetti_charging:          null,
    bluetti_input_watts:       null,
    bluetti_output_watts:      null,
  },
});

// =============================================================================
const TAB_COLORS = {
  technologia: '#f97316',
  pivnica:     '#60a5fa',
  brana:       '#a78bfa',
  elektro:     '#fbbf24',
  system:      '#34d399',
};

const THEMES = {
  dark: {
    name: 'Tmavá',
    BG:      '#0a0f1e',
    SURFACE: 'rgba(255,255,255,0.05)',
    BORDER:  'rgba(255,255,255,0.09)',
    TEXT:    '#ffffff',
    TEXT2:   'rgba(255,255,255,0.45)',
    TEXT3:   'rgba(255,255,255,0.25)',
    STATUSBAR: 'light-content',
  },
  light: {
    name: 'Svetlá',
    BG:      '#f1f5f9',
    SURFACE: 'rgba(0,0,0,0.04)',
    BORDER:  'rgba(0,0,0,0.10)',
    TEXT:    '#0f172a',
    TEXT2:   'rgba(0,0,0,0.5)',
    TEXT3:   'rgba(0,0,0,0.25)',
    STATUSBAR: 'dark-content',
  },
  silver: {
    name: 'Strieborná',
    BG:      '#e2e8f0',
    SURFACE: 'rgba(0,0,0,0.05)',
    BORDER:  'rgba(0,0,0,0.12)',
    TEXT:    '#1e293b',
    TEXT2:   'rgba(0,0,0,0.5)',
    TEXT3:   'rgba(0,0,0,0.25)',
    STATUSBAR: 'dark-content',
  },
  warm: {
    name: 'Krémová',
    BG:      '#fdf6ec',
    SURFACE: 'rgba(0,0,0,0.04)',
    BORDER:  'rgba(0,0,0,0.09)',
    TEXT:    '#2d1b00',
    TEXT2:   'rgba(0,0,0,0.45)',
    TEXT3:   'rgba(0,0,0,0.22)',
    STATUSBAR: 'dark-content',
  },
};

const ThemeContext = React.createContext(THEMES.dark);
const useTheme = () => React.useContext(ThemeContext);

// =============================================================================

const SectionHeader = ({ title, accent }) => {
  const th = useTheme();
  return (
    <View style={[s.sectionHeader, { borderBottomColor: th.BORDER }]}>
      <Text style={[s.sectionHeaderText, { color: th.TEXT3 }, accent && { color: accent }]}>{title.toUpperCase()}</Text>
    </View>
  );
};

const BigSectionHeader = ({ title, accent = '#f97316' }) => {
  const th = useTheme();
  return (
  <View style={[s.bigSectionHeader, { borderLeftColor: accent }]}>
    <Text style={[s.bigSectionHeaderText, { color: th.TEXT }]}>{title}</Text>
    <View style={[s.bigSectionHeaderLine, { backgroundColor: accent + '40' }]} />
  </View>
  );
};

const Badge = ({ value, okValues = [] }) => {
  const ok = okValues.includes(value);
  return (
    <View style={[s.badge, { backgroundColor: ok ? 'rgba(52,211,153,0.15)' : 'rgba(251,113,133,0.15)',
      borderColor: ok ? 'rgba(52,211,153,0.35)' : 'rgba(251,113,133,0.35)' }]}>
      <Text style={[s.badgeText, { color: ok ? '#34d399' : '#fb7185' }]}>{value}</Text>
    </View>
  );
};

const MetricCard = ({ label, value, unit, accent = '#6ee7b7', big = false, small = false, flex = 1, style }) => {
  const th = useTheme();
  return (
    <View style={[s.card, { flex, backgroundColor: th.SURFACE, borderColor: th.BORDER }, style]}>
      <View style={[s.cardAccentBar, { backgroundColor: accent + 'aa' }]} />
      <Text style={[s.cardLabel, { color: th.TEXT2 }]}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
        <Text style={[s.cardValue, big && { fontSize: 28 }, small && { fontSize: 15 }, { color: th.TEXT }]}>{value}</Text>
        {unit ? <Text style={[s.cardUnit, { color: accent }]}>{unit}</Text> : null}
      </View>
    </View>
  );
};

const Row2 = ({ children }) => (
  <View style={{ flexDirection: 'row', gap: 10, marginBottom: 0 }}>{children}</View>
);

const EmptyCard = () => <View style={{ flex: 1 }} />;

const ProgressBar = ({ label, value, max, unit, color }) => {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{label}</Text>
        <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{value}{unit}</Text>
      </View>
      <View style={{ height: 6, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.08)' }}>
        <View style={{ height: 6, borderRadius: 99, width: `${pct}%`, backgroundColor: color }} />
      </View>
    </View>
  );
};

const StatusRow = ({ label, value, okValues }) => {
  const th = useTheme();
  return (
  <View style={[s.statusRow, { backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
    <Text style={[s.statusRowLabel, { color: th.TEXT }]}>{label}</Text>
    <Badge value={value} okValues={okValues} />
  </View>
  );
};

const PhaseRow = ({ phase, prud, napatie, watt, kwh, color }) => {
  const th = useTheme();
  return (
  <View style={[s.phaseRow, { borderLeftColor: color, backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
    <Text style={[s.phaseLabel, { color }]}>{phase}</Text>
    <View style={s.phaseCell}><Text style={[s.phaseCellValue, { color: th.TEXT }]}>{prud ?? '—'}</Text></View>
    <View style={s.phaseCell}><Text style={[s.phaseCellValue, { color: th.TEXT }]}>{napatie ?? '—'}</Text></View>
    <View style={s.phaseCell}><Text style={[s.phaseCellValue, { color: th.TEXT }]}>{watt ?? '—'}</Text></View>
    <View style={s.phaseCell}><Text style={[s.phaseCellValue, { color: th.TEXT }]}>{kwh ?? '—'}</Text></View>
  </View>
  );
};

const PhaseHeader = () => {
  const th = useTheme();
  return (
  <View style={[s.phaseRow, { borderLeftColor: 'transparent', borderLeftWidth: 3,
    backgroundColor: th.SURFACE, marginBottom: 0, borderColor: th.BORDER,
    borderRadius: 0, borderTopLeftRadius: 12, borderTopRightRadius: 12 }]}>
    <View style={s.phaseLabel} />
    {['A', 'V', 'W', 'kWh'].map(unit => (
      <View key={unit} style={s.phaseCell}>
        <Text style={[s.phaseCellTitle, { color: th.TEXT2 }]}>{unit}</Text>
      </View>
    ))}
  </View>
  );
};

// =============================================================================

// Riadok tabuľky — názov : hodnota
const TableRow = ({ label, value, unit, accent, first = false }) => {
  const th = useTheme();
  return (
  <View style={[s.tableRow, first && { borderTopWidth: 0 }, { borderTopColor: th.BORDER }]}>
    <Text style={[s.tableLabel, { color: th.TEXT2 }]}>{label}</Text>
    <Text style={[s.tableValue, { color: th.TEXT }, accent && { color: accent }]}>
      {value}{unit ? <Text style={[s.tableUnit, { color: th.TEXT3 }]}> {unit}</Text> : null}
    </Text>
  </View>
  );
};

const GroupHeader = ({ title, accent = '#f97316' }) => (
  <View style={[s.groupHeader, { borderLeftColor: accent }]}>
    <Text style={[s.groupHeaderText, { color: accent }]}>{title}</Text>
  </View>
);

const TVal = ({ value, unit }) => {
  const th = useTheme();
  if (value === null || value === undefined) {
    return <Text style={[s.cardValue, { fontSize: 22, color: th.TEXT3 }]}>—</Text>;
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
      <Text style={[s.cardValue, { fontSize: 22, color: th.TEXT }]}>{value}</Text>
      {unit ? <Text style={[s.cardUnit, { color: '#6ee7b7' }]}>{unit}</Text> : null}
    </View>
  );
};

const TechnologiaTab = ({ data }) => {
  const th = useTheme();
  const accentColor = '#f97316';

  return (
    <ScrollView contentContainerStyle={[s.tabContent, { backgroundColor: th ? th.BG : undefined }]} showsVerticalScrollIndicator={false}>

      {/* ── Dátum a čas ── */}
      <View style={[s.card, { marginBottom: 6, backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
        <View style={[s.cardAccentBar, { backgroundColor: accentColor + 'aa' }]} />
        <Text style={[s.cardLabel, { color: th.TEXT2 }]}>Dátum a čas</Text>
        <Text style={[s.cardValue, { color: th.TEXT }]}>{data.datum_cas ?? '—'}</Text>
      </View>

      {/* ── Teploty ── */}
      <SectionHeader title="Teploty" accent="#60a5fa" />
      <Row2>
        <MetricCard label="Exteriér" value={data.exterier ?? '—'} unit={data.exterier != null ? '°C' : ''} accent="#60a5fa" big />
        <MetricCard label="Interiér" value={data.interier ?? '—'} unit={data.interier != null ? '°C' : ''} accent="#60a5fa" big />
      </Row2>
      <MetricCard label="Exteriér MEC" value={data.mec_exterier ?? '—'} unit={data.mec_exterier != null ? '°C' : ''} accent="#60a5fa" big flex={undefined} style={{ width: '50%', paddingRight: 5 }} />

      {/* ── Kotol ── */}
      <SectionHeader title="Kotol" accent={accentColor} />
      <Row2>
        <MetricCard label="Modulácia" value={data.mec_kotol_modulacia ?? '—'} unit={data.mec_kotol_modulacia != null ? '%' : ''} accent={accentColor} big />
        <MetricCard label="Vstup"     value={data.kotol_vstup ?? '—'}         unit={data.kotol_vstup         != null ? '°C' : ''} accent={accentColor} big />
      </Row2>
      <Row2>
        <MetricCard label="Výstup TUV" value={data.kotol_vystup_tuv ?? '—'} unit={data.kotol_vystup_tuv != null ? '°C' : ''} accent={accentColor} big />
        <MetricCard label="Výstup ZAS" value={data.kotol_vystup_zas ?? '—'} unit={data.kotol_vystup_zas != null ? '°C' : ''} accent={accentColor} big />
      </Row2>
      <MetricCard label="Prevádzkové hodiny" value={data.mec_kotol_prevadzka ?? '—'} accent={accentColor} big />

      {/* ── Solár ── */}
      <SectionHeader title="Solár" accent="#fbbf24" />
      <Row2>
        <MetricCard label="Modulácia" value={data.mec_solar_modulacia ?? '—'} unit={data.mec_solar_modulacia != null ? '%' : ''} accent="#fbbf24" big />
        <MetricCard label="Prietok"   value={data.mec_solar_prietok   ?? '—'} accent="#fbbf24" big />
      </Row2>
      <Row2>
        <MetricCard label="Kolektor" value={data.mec_solar_kolektor ?? '—'} unit={data.mec_solar_kolektor != null ? '°C' : ''} accent="#fbbf24" big />
        <MetricCard label="Zásobník" value={data.mec_solar_zasobnik ?? '—'} unit={data.mec_solar_zasobnik != null ? '°C' : ''} accent="#fbbf24" big />
      </Row2>
      <Row2>
        <MetricCard label="Vstup"  value={data.solar_vstup  ?? '—'} unit={data.solar_vstup  != null ? '°C' : ''} accent="#fbbf24" big />
        <MetricCard label="Výstup" value={data.solar_vystup ?? '—'} unit={data.solar_vystup != null ? '°C' : ''} accent="#fbbf24" big />
      </Row2>
      <MetricCard label="Prevádzkové hodiny" value={data.mec_solar_prevadzka ?? '—'} accent="#fbbf24" big />

      {/* ── Krb ── */}
      <SectionHeader title="Krb" accent="#f87171" />
      <Row2>
        <MetricCard label="Vstup"  value={data.krb_vstup  ?? '—'} unit={data.krb_vstup  != null ? '°C' : ''} accent="#f87171" big />
        <MetricCard label="Výstup" value={data.krb_vystup ?? '—'} unit={data.krb_vystup != null ? '°C' : ''} accent="#f87171" big />
      </Row2>

      {/* ── Podlaha ── */}
      <SectionHeader title="Podlaha" accent="#34d399" />
      <Row2>
        <MetricCard label="Vstup"  value={data.podlaha_vstup  ?? '—'} unit={data.podlaha_vstup  != null ? '°C' : ''} accent="#34d399" big />
        <MetricCard label="Výstup" value={data.podlaha_vystup ?? '—'} unit={data.podlaha_vystup != null ? '°C' : ''} accent="#34d399" big />
      </Row2>

      {/* ── Poschodie ── */}
      <SectionHeader title="Poschodie" accent="#a78bfa" />
      <Row2>
        <MetricCard label="Nastavené"   value={data.mec_posch_nastavene ?? '—'} unit={data.mec_posch_nastavene != null ? '°C' : ''} accent="#a78bfa" big />
        <MetricCard label="Vykur. voda" value={data.mec_posch_vykur     ?? '—'} unit={data.mec_posch_vykur     != null ? '°C' : ''} accent="#a78bfa" big />
      </Row2>

      {/* ── Prízemie ── */}
      <SectionHeader title="Prízemie" accent="#a78bfa" />
      <Row2>
        <MetricCard label="Nastavené"   value={data.mec_prizem_nastavene ?? '—'} unit={data.mec_prizem_nastavene != null ? '°C' : ''} accent="#a78bfa" big />
        <MetricCard label="Vykur. voda" value={data.mec_prizem_vykur     ?? '—'} unit={data.mec_prizem_vykur     != null ? '°C' : ''} accent="#a78bfa" big />
      </Row2>

      {/* ── TUV ── */}
      <SectionHeader title="TUV" accent="#a78bfa" />
      <Row2>
        <MetricCard label="Nastavené" value={data.mec_tuv_nastavene ?? '—'} unit={data.mec_tuv_nastavene != null ? '°C' : ''} accent="#a78bfa" big />
        <MetricCard label="Reálne"    value={data.mec_tuv_realne    ?? '—'} unit={data.mec_tuv_realne    != null ? '°C' : ''} accent="#a78bfa" big />
      </Row2>

    </ScrollView>
  );
};

const PivnicaTab = ({ data }) => {
  const th = useTheme();
  const accentColor = '#60a5fa';
  return (
    <ScrollView contentContainerStyle={[s.tabContent, { backgroundColor: th ? th.BG : undefined }]} showsVerticalScrollIndicator={false}>

      <View style={[s.card, { marginBottom: 6, backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
        <View style={[s.cardAccentBar, { backgroundColor: accentColor + 'aa' }]} />
        <Text style={[s.cardLabel, { color: th.TEXT2 }]}>Dátum a čas</Text>
        <Text style={[s.cardValue, { color: th.TEXT }]}>{data.datum_cas ?? '—'}</Text>
      </View>

      <Row2>
        <MetricCard label="Teplota" value={data.teplota ?? '—'} unit={data.teplota != null ? '°C' : ''} accent={accentColor} big />
        <MetricCard label="Vlhkosť" value={data.vlhkost != null ? parseFloat(data.vlhkost).toFixed(1) : '—'} unit={data.vlhkost != null ? 'Rh' : ''} accent="#34d399" big />
      </Row2>
    </ScrollView>
  );
};

// =============================================================================
const sendBranaCommand = async (pubnub, config, action, addLog) => {
  const message = `<RequestClass><Id>${config.clientId}</Id><Source>Brana</Source><Actions>${action}</Actions></RequestClass>`;
  addLog(`--- Brána: ${action} ---`, true);
  addLog(`PUBLISH pokus: Brana/${action}`);
  try {
    const result = await pubnub.publish({ channel: config.requestChannel, message });
    addLog('PUBLISH OK tt=' + (result && result.timetoken ? result.timetoken : 'N/A'));
  } catch (e) {
    addLog('PUBLISH CHYBA: ' + (e && e.message ? e.message : JSON.stringify(e)));
    notify('Chyba', `Nepodarilo sa odoslať príkaz: ${e.message}`);
  }
};

const BranaTab = ({ data, pubnub, config, addLog }) => {
  const th = useTheme();
  const isEmpty = data.stav === null && data.teplota === null;
  const isClosed    = data.stav === 'Zatvorená';
  const isPartOpen  = data.stav === 'Pootvorená';
  const isFullOpen  = data.stav === 'Úplne otvorená';
  const isOpen      = isPartOpen || isFullOpen;
  const stavColor   = isClosed ? '#34d399' : isPartOpen ? '#fbbf24' : isFullOpen ? '#fb7185' : '#fb7185';
  const accentColor = '#a78bfa';

  const handleOpen = () => {
    confirmAction('Otvoriť bránu', 'Naozaj chcete otvoriť bránu?',
      () => sendBranaCommand(pubnub, config, 'open', addLog));
  };

  const handleClose = () => {
    confirmAction('Zatvoriť bránu', 'Naozaj chcete zatvoriť bránu?',
      () => sendBranaCommand(pubnub, config, 'close', addLog));
  };

  return (
    <ScrollView contentContainerStyle={[s.tabContent, { backgroundColor: th ? th.BG : undefined }]} showsVerticalScrollIndicator={false}>

      {/* Stav */}
      <View style={[s.card, { backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
        <View style={[s.cardAccentBar, { backgroundColor: (isEmpty || !data.stav ? 'rgba(255,255,255,0.15)' : stavColor) + 'aa' }]} />
        <Text style={[s.cardLabel, { color: th.TEXT2 }]}>Stav</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {!isEmpty && data.stav && (
            <MaterialCommunityIcons name={isClosed ? 'gate' : 'gate-open'} size={24} color={stavColor} />
          )}
          <Text style={[s.cardValue, { fontSize: 28, color: isEmpty || !data.stav ? th.TEXT : stavColor }]}>
            {data.stav ?? '—'}
          </Text>
        </View>
      </View>

      {/* Teplota */}
      <View style={[s.card, { backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
        <View style={[s.cardAccentBar, { backgroundColor: '#60a5faaa' }]} />
        <Text style={[s.cardLabel, { color: th.TEXT2 }]}>Teplota</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
          <Text style={[s.cardValue, { fontSize: 28, color: th.TEXT }]}>{data.teplota ?? '—'}</Text>
          {data.teplota != null && <Text style={[s.cardUnit, { color: '#60a5fa' }]}>°C</Text>}
        </View>
      </View>

      {/* Tlacidla */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TouchableOpacity
          onPress={handleOpen}
          activeOpacity={0.75}
          style={{
            flex: 1, paddingVertical: 16, borderRadius: 16, alignItems: 'center',
            justifyContent: 'center', flexDirection: 'row', gap: 8,
            backgroundColor: 'rgba(52,211,153,0.15)',
            borderWidth: 1, borderColor: 'rgba(52,211,153,0.4)',
          }}
        >
          <MaterialCommunityIcons name="gate-open" size={22} color="#34d399" />
          <Text style={{ color: '#34d399', fontSize: 15, fontWeight: '700', letterSpacing: 0.3 }}>Otvoriť</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleClose}
          activeOpacity={0.75}
          style={{
            flex: 1, paddingVertical: 16, borderRadius: 16, alignItems: 'center',
            justifyContent: 'center', flexDirection: 'row', gap: 8,
            backgroundColor: 'rgba(251,113,133,0.15)',
            borderWidth: 1, borderColor: 'rgba(251,113,133,0.4)',
          }}
        >
          <MaterialCommunityIcons name="gate" size={22} color="#fb7185" />
          <Text style={{ color: '#fb7185', fontSize: 15, fontWeight: '700', letterSpacing: 0.3 }}>Zatvoriť</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

// valueKwh — hodnota v kWh; funkcia vyberie správnu jednotku
const formatEnergy = (valueKwh) => {
  if (valueKwh === null || valueKwh === undefined) return '—';
  const kwh = parseFloat(valueKwh);
  if (Math.abs(kwh) >= 1000) return (kwh / 1000).toFixed(2) + ' MWh';
  if (Math.abs(kwh) >= 1)    return kwh.toFixed(2) + ' kWh';
  return (kwh * 1000).toFixed(0) + ' Wh';
};

// valueKw — hodnota v kW; funkcia vyberie správnu jednotku
const formatPower = (valueKw) => {
  if (valueKw === null || valueKw === undefined) return '—';
  const w = parseFloat(valueKw) * 1000;
  if (Math.abs(w) >= 1000000) return (w / 1000000).toFixed(2) + ' MW';
  if (Math.abs(w) >= 1000)    return (w / 1000).toFixed(2) + ' kW';
  return w.toFixed(0) + ' W';
};

const FvCell = ({ value, unit, color, flex }) => {
  const th = useTheme();
  const flexStyle = flex ? { flex } : {};
  if (value === null || value === undefined) {
    return <Text style={[s.fvCell, flexStyle, { color: th.TEXT2 }, color && { color }]}>—</Text>;
  }
  const text = unit === 'kWh' ? formatEnergy(value) : formatPower(value);
  return <Text style={[s.fvCell, flexStyle, { color: th.TEXT }, color && { color }]}>{text}</Text>;
};

const WeekBarChart = ({ weekAvg, hasWeekData, theme: th }) => {
  const BAR_H = 130;
  if (!hasWeekData) {
    return (
      <View style={[s.tableCard, { backgroundColor: th.SURFACE, borderColor: th.BORDER, padding: 20, alignItems: 'center' }]}>
        <Text style={{ color: th.TEXT2, fontSize: 13 }}>Žiadne dáta</Text>
      </View>
    );
  }
  const items = [...weekAvg].reverse();
  const maxKwh = Math.max(...items.map(([, v]) => parseFloat(v)));
  return (
    <View style={{ backgroundColor: th.SURFACE, borderWidth: 1, borderColor: th.BORDER, borderRadius: 16, padding: 12, marginBottom: 4 }}>
      <Text style={{ color: th.TEXT, fontSize: 12, marginBottom: 6, textAlign: 'right' }}>kWh</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: BAR_H, gap: 4 }}>
        {items.map(([isoDate, kwh], i) => {
          const val = parseFloat(kwh);
          const barH = maxKwh > 0 ? Math.max(4, (val / maxKwh) * BAR_H) : 4;
          const isToday = i === 0;
          return (
            <View key={isoDate} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={{ color: isToday ? '#fbbf24' : th.TEXT, fontSize: 14, marginBottom: 2, fontWeight: isToday ? '700' : '400' }}>
                {val.toFixed(1)}
              </Text>
              <View style={{ width: '100%', height: barH, borderRadius: 4,
                backgroundColor: isToday ? '#fbbf24' : '#60a5fa', opacity: isToday ? 1 : 0.7 }} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 6 }}>
        {items.map(([isoDate], i) => {
          const d = new Date(isoDate);
          const isToday = i === 0;
          return (
            <Text key={isoDate} style={{ flex: 1, textAlign: 'center', fontSize: 12,
              color: isToday ? '#fbbf24' : th.TEXT, fontWeight: isToday ? '700' : '400' }}>
              {d.toLocaleDateString('sk-SK', { weekday: 'short' })}
            </Text>
          );
        })}
      </View>
    </View>
  );
};

const ElektroTab = ({ data, spotrebaOpen, setSpotrebaOpen, historiaOpen, setHistoriaOpen, weekView, setWeekView }) => {
  const th = useTheme();
  const [enphaseOpen, setEnphaseOpen] = useState(false);

  const hasElData  = data.faza1_napatie !== null;
  const hasFvData  = data.fv_vyroba !== null;
  const hasWeekData = Array.isArray(data.week_avg) && data.week_avg.length > 0;

  const dash = <Text style={{ color: 'rgba(255,255,255,0.2)', fontSize: 16, fontWeight: '700' }}>—</Text>;

  const PhaseRowOrEmpty = ({ phase, prud, napatie, watt, kwh, color }) => {
    if (!hasElData) {
      return (
        <View style={[s.phaseRow, { borderLeftColor: color }]}>
          <Text style={[s.phaseLabel, { color }]}>{phase}</Text>
          {[0,1,2,3].map(i => (
            <View key={i} style={s.phaseCell}>
              <Text style={s.phaseCellValue}>—</Text>
            </View>
          ))}
        </View>
      );
    }

    return <PhaseRow phase={phase} prud={prud} napatie={napatie} watt={watt} kwh={kwh} color={color} />;
  };

  const spotrebaTeraz = hasFvData ? (data.fv_vyroba + (data.fv_net_teraz ?? 0)) : null;
  const nakupTeraz = data.fv_net_teraz;
  const vyrobaTeraz = data.fv_vyroba;

  return (
    <ScrollView contentContainerStyle={[s.tabContent, { backgroundColor: th ? th.BG : undefined }]} showsVerticalScrollIndicator={false}>

      {/* ── Kompaktný panel ── */}
      <View style={[s.card, { flexDirection: 'row', backgroundColor: th.SURFACE, borderColor: th.BORDER, paddingVertical: 16, marginBottom: 10 }]}>
        {[
          { icon: 'white-balance-sunny', color: '#fbbf24', label: 'Výroba',   value: vyrobaTeraz },
          { icon: 'home-lightning-bolt', color: '#60a5fa', label: 'Spotreba', value: spotrebaTeraz },
          { icon: 'transmission-tower',  color: '#f97316', label: 'Nákup',    value: nakupTeraz },
        ].map(({ icon, color, label, value }, i) => (
          <View key={label} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i > 0 ? 1 : 0, borderLeftColor: th.BORDER }}>
            <MaterialCommunityIcons name={icon} size={32} color={color} />
            <Text style={{ color: th.TEXT2, fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 4, marginBottom: 6 }}>{label}</Text>
            <Text style={{ color: th.TEXT, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {value != null ? formatPower(value) : '—'}
            </Text>
          </View>
        ))}
      </View>

      {/* ── Enphase detail (zbaliteľný) ── */}
      <TouchableOpacity
        onPress={() => setEnphaseOpen(o => !o)}
        activeOpacity={0.75}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingVertical: 10, paddingHorizontal: 2, marginBottom: enphaseOpen ? 8 : 4,
        }}
      >
        <Text style={{ color: th.TEXT, fontSize: 18, fontWeight: '800', letterSpacing: 0.5 }}>Enphase</Text>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10,
          backgroundColor: enphaseOpen ? 'rgba(251,191,36,0.15)' : th.SURFACE,
          borderWidth: 1,
          borderColor: enphaseOpen ? 'rgba(251,191,36,0.4)' : th.BORDER,
        }}>
          <Text style={{ color: enphaseOpen ? '#fbbf24' : th.TEXT2, fontSize: 12, fontWeight: '700' }}>
            {enphaseOpen ? 'Zbaliť' : 'Rozbaliť'}
          </Text>
          <Text style={{ color: enphaseOpen ? '#fbbf24' : th.TEXT2, fontSize: 14 }}>
            {enphaseOpen ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>

      {enphaseOpen && <View style={[s.fvTable, { backgroundColor: th.SURFACE, borderColor: th.BORDER, marginBottom: 8 }]}>
        <View style={[s.fvHeaderRow, { borderBottomColor: th.BORDER, backgroundColor: th.SURFACE }]}>
          <View style={s.fvLabelCol} />
          <View style={[s.fvCol, { flex: 1.3 }]}>
            <MaterialCommunityIcons name="white-balance-sunny" size={28} color="#fbbf24" />
            <Text style={[s.fvColHeader, { color: th.TEXT2 }]}>Výroba</Text>
          </View>
          <View style={[s.fvCol, { flex: 1.3 }]}>
            <MaterialCommunityIcons name="home-lightning-bolt" size={28} color="#60a5fa" />
            <Text style={[s.fvColHeader, { color: th.TEXT2 }]}>Spotreba</Text>
          </View>
          <View style={s.fvCol}>
            <MaterialCommunityIcons name="transmission-tower" size={28} color="#f97316" />
            <Text style={[s.fvColHeader, { color: th.TEXT2 }]}>Nákup</Text>
          </View>
        </View>
        <View style={[s.fvRow, { borderTopWidth: 0 }]}>
          <Text style={[s.fvRowLabel, { color: th.TEXT2 }]}>Teraz</Text>
          <FvCell value={data.fv_vyroba} flex={1.3} />
          <FvCell value={hasFvData ? (data.fv_vyroba + (data.fv_net_teraz ?? 0)) : null} flex={1.3} />
          <FvCell value={data.fv_net_teraz} />
        </View>
        <View style={s.fvRow}>
          <Text style={[s.fvRowLabel, { color: th.TEXT2 }]}>Dnes</Text>
          <FvCell value={data.fv_vyroba_dnes} unit="kWh" flex={1.3} />
          <FvCell value={data.fv_spotreba_dnes} unit="kWh" flex={1.3} />
          <Text style={s.fvCell}></Text>
        </View>
        <View style={s.fvRow}>
          <Text style={[s.fvRowLabel, { color: th.TEXT2 }]}>7 dní</Text>
          <FvCell value={data.fv_vyroba_7dni} unit="kWh" flex={1.3} />
          <FvCell value={data.fv_spotreba_7dni} unit="kWh" flex={1.3} />
          <Text style={s.fvCell}></Text>
        </View>
        <View style={s.fvRow}>
          <Text style={[s.fvRowLabel, { color: th.TEXT2 }]}>Spolu</Text>
          <FvCell value={data.fv_vyroba_celkom} unit="kWh" flex={1.3} />
          <FvCell value={data.fv_spotreba_celkom} unit="kWh" flex={1.3} />
          <Text style={s.fvCell}></Text>
        </View>
        <View style={s.fvRow}>
          <Text style={[s.fvRowLabel, { color: '#60a5fa', fontWeight: '700' }]}>L1</Text>
          <FvCell value={data.fv_l1_vyroba} flex={1.3} />
          <FvCell value={data.fv_l1_spotreba} flex={1.3} />
          <FvCell value={data.fv_l1_net} />
        </View>
        <View style={s.fvRow}>
          <Text style={[s.fvRowLabel, { color: '#a78bfa', fontWeight: '700' }]}>L2</Text>
          <FvCell value={data.fv_l2_vyroba} flex={1.3} />
          <FvCell value={data.fv_l2_spotreba} flex={1.3} />
          <FvCell value={data.fv_l2_net} />
        </View>
        <View style={s.fvRow}>
          <Text style={[s.fvRowLabel, { color: '#f472b6', fontWeight: '700' }]}>L3</Text>
          <FvCell value={data.fv_l3_vyroba} flex={1.3} />
          <FvCell value={data.fv_l3_spotreba} flex={1.3} />
          <FvCell value={data.fv_l3_net} />
        </View>
      </View>}

      <TouchableOpacity
        onPress={() => setSpotrebaOpen(o => !o)}
        activeOpacity={0.75}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingVertical: 10, paddingHorizontal: 2, marginBottom: spotrebaOpen ? 8 : 4,
        }}
      >
        <Text style={{ color: th.TEXT, fontSize: 18, fontWeight: '800', letterSpacing: 0.5 }}>
          Aktuálna spotreba
        </Text>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10,
          backgroundColor: spotrebaOpen ? 'rgba(251,191,36,0.15)' : th.SURFACE,
          borderWidth: 1,
          borderColor: spotrebaOpen ? 'rgba(251,191,36,0.4)' : th.BORDER,
        }}>
          <Text style={{ color: spotrebaOpen ? '#fbbf24' : th.TEXT2, fontSize: 12, fontWeight: '700' }}>
            {spotrebaOpen ? 'Zbaliť' : 'Rozbaliť'}
          </Text>
          <Text style={{ color: spotrebaOpen ? '#fbbf24' : th.TEXT2, fontSize: 14 }}>
            {spotrebaOpen ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>
      {spotrebaOpen && (
        <View style={[s.tableCard, { marginBottom: 10 }]}>
          <PhaseHeader />
          <PhaseRowOrEmpty phase="L1" prud={data.faza1_prud} napatie={data.faza1_napatie} watt={data.faza1_watt} kwh={data.faza1_kwh} color="#60a5fa" />
          <PhaseRowOrEmpty phase="L2" prud={data.faza2_prud} napatie={data.faza2_napatie} watt={data.faza2_watt} kwh={data.faza2_kwh} color="#a78bfa" />
          <PhaseRowOrEmpty phase="L3" prud={data.faza3_prud} napatie={data.faza3_napatie} watt={data.faza3_watt} kwh={data.faza3_kwh} color="#f472b6" />
        </View>
      )}

      <TouchableOpacity
        onPress={() => setHistoriaOpen(o => !o)}
        activeOpacity={0.75}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingVertical: 10, paddingHorizontal: 2, marginBottom: historiaOpen ? 8 : 4,
        }}
      >
        <Text style={{ color: th.TEXT, fontSize: 18, fontWeight: '800', letterSpacing: 0.5 }}>
          História 7 dní
        </Text>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10,
          borderWidth: 1,
          borderColor: historiaOpen ? 'rgba(251,191,36,0.4)' : th.BORDER,
          backgroundColor: historiaOpen ? 'rgba(251,191,36,0.12)' : th.SURFACE,
        }}>
          <Text style={{ color: historiaOpen ? '#fbbf24' : th.TEXT2, fontSize: 12, fontWeight: '700' }}>
            {historiaOpen ? 'Zbaliť' : 'Rozbaliť'}
          </Text>
          <Text style={{ color: historiaOpen ? '#fbbf24' : th.TEXT2, fontSize: 14 }}>
            {historiaOpen ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>

      {historiaOpen && (
      <View>
      {/* Tab switcher */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
        {[['graf', 'Graf'], ['tabulka', 'Tabuľka']].map(([key, label]) => (
          <TouchableOpacity
            key={key}
            onPress={() => setWeekView(key)}
            style={{
              flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center',
              borderWidth: 1.5,
              borderColor: weekView === key ? '#fbbf24' : th.BORDER,
              backgroundColor: weekView === key ? 'rgba(251,191,36,0.12)' : th.SURFACE,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: weekView === key ? '#fbbf24' : th.TEXT2 }}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {weekView === 'tabulka' ? (
        <View style={[s.tableCard, { backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
          {hasWeekData
            ? [...data.week_avg].reverse().map(([isoDate, kwh], i) => {
                const d = new Date(isoDate);
                const dd = d.toLocaleDateString('sk-SK', { day: '2-digit', month: '2-digit' });
                const nazovDna = d.toLocaleDateString('sk-SK', { weekday: 'long' });
                const nazovDnaCapitalized = nazovDna.charAt(0).toUpperCase() + nazovDna.slice(1);
                const isToday = i === 0;
                return (
                  <View key={isoDate} style={[s.tableRow, i === 0 && { borderTopWidth: 0 }, { borderTopColor: th.BORDER }]}>
                    <Text style={[s.tableLabel, { color: th.TEXT2 }, isToday && { color: '#fbbf24', fontWeight: '700' }]}>
                      {dd} ({nazovDnaCapitalized})
                    </Text>
                    <Text style={[s.tableValue, { color: th.TEXT }, isToday && { color: '#fbbf24' }]}>
                      {parseFloat(kwh).toFixed(2)}<Text style={[s.tableUnit, { color: th.TEXT2 }]}> kWh</Text>
                    </Text>
                  </View>
                );
              })
            : Array.from({ length: 7 }).map((_, i) => (
                <View key={i} style={[s.tableRow, i === 0 && { borderTopWidth: 0 }, { borderTopColor: th.BORDER }]}>
                  <Text style={[s.tableLabel, { color: th.TEXT2 }]}>—</Text>
                  <Text style={[s.tableValue, { color: th.TEXT }]}>—</Text>
                </View>
              ))
          }
        </View>
      ) : (
        <WeekBarChart weekAvg={data.week_avg} hasWeekData={hasWeekData} theme={th} />
      )}
      </View>
      )}

    </ScrollView>
  );
};

const SystemTab = ({ data, lastUpdate, debugLog = [], theme, themeKey, setThemeKey, onOpenSettings }) => {
  const th = useTheme();
  const accentColor = '#34d399';
  const [logOpen, setLogOpen] = useState(false);
  const [bluettiOpen, setBluettiOpen] = useState(false);

  const deviceRows = [
    ['DS210j', data.ds210j],
    ['DS218j', data.ds218j],
  ];
  const bluettiCharging = data.bluetti_charging != null
    ? (String(data.bluetti_charging).toLowerCase() === 'true' ? 'Áno' : 'Nie')
    : null;
  const runtimeMin = data.bluetti_runtime_min != null ? Number(data.bluetti_runtime_min) : null;
  const runtimeDisplay = runtimeMin == null || Number.isNaN(runtimeMin)
    ? { value: '—', unit: '' }
    : runtimeMin >= 60
      ? { value: (runtimeMin / 60).toFixed(1), unit: 'h' }
      : { value: runtimeMin, unit: 'min' };

  return (
    <ScrollView contentContainerStyle={[s.tabContent, { backgroundColor: th ? th.BG : undefined }]} showsVerticalScrollIndicator={false}>

      <MetricCard label="Uptime" value={data.uptime ?? '—'} accent={accentColor} flex={undefined} small />
      <MetricCard label="CPU záťaž" value={data.cpu_load ?? '—'} accent="#f97316" flex={undefined} big />
      <Row2>
        <MetricCard label="CPU teplota" value={data.cpu_temp ?? '—'} unit={data.cpu_temp != null ? '°C' : ''} accent="#60a5fa" big />
        <MetricCard label="Rack teplota" value={data.rack_temp ?? '—'} unit={data.rack_temp != null ? '°C' : ''} accent="#60a5fa" big />
      </Row2>
      <MetricCard label="Služba spustená" value={data.service_started ?? '—'} accent={accentColor} flex={undefined} />

      <View style={[s.tableCard, { backgroundColor: th.SURFACE, borderColor: th.BORDER }]}>
        {deviceRows.map(([label, value], i) => (
          <View key={label} style={[s.tableRow, i === 0 && { borderTopWidth: 0 }, { borderTopColor: th.BORDER }]}>
            <Text style={[s.tableLabel, { color: th.TEXT2 }]}>{label}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {value != null && (
                <View style={{ width: 8, height: 8, borderRadius: 4,
                  backgroundColor: value === '1' ? '#34d399' : '#fb7185' }} />
              )}
              <Text style={[s.tableValue, value === '1' ? { color: '#34d399' } : value === '0' ? { color: '#fb7185' } : {}]}>
                {value === '1' ? 'Online' : value === '0' ? 'Offline' : '—'}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* ── Bluetti UPS (rozbaľovací) ── */}
      <TouchableOpacity
        onPress={() => setBluettiOpen(o => !o)}
        activeOpacity={0.75}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingVertical: 10, paddingHorizontal: 2, marginTop: 8,
        }}
      >
        <Text style={{ color: th.TEXT, fontSize: 14, fontWeight: '700', letterSpacing: 0.3 }}>Bluetti UPS</Text>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10,
          backgroundColor: bluettiOpen ? 'rgba(52,211,153,0.15)' : th.SURFACE,
          borderWidth: 1,
          borderColor: bluettiOpen ? 'rgba(52,211,153,0.4)' : th.BORDER,
        }}>
          <Text style={{ color: bluettiOpen ? accentColor : th.TEXT2, fontSize: 12, fontWeight: '700' }}>
            {bluettiOpen ? 'Zbaliť' : 'Rozbaliť'}
          </Text>
          <Text style={{ color: bluettiOpen ? accentColor : th.TEXT2, fontSize: 14 }}>
            {bluettiOpen ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>
      {bluettiOpen && (
        <>
          <Row2>
            <MetricCard label="Vstup" value={data.bluetti_input_watts ?? '—'} unit={data.bluetti_input_watts != null ? 'W' : ''} accent="#60a5fa" big />
            <MetricCard label="Výstup" value={data.bluetti_output_watts ?? '—'} unit={data.bluetti_output_watts != null ? 'W' : ''} accent="#60a5fa" big />
          </Row2>
          <Row2>
            <MetricCard label="Batéria" value={data.bluetti_battery_percent ?? '—'} unit={data.bluetti_battery_percent != null ? '%' : ''} accent="#60a5fa" big />
            <MetricCard label="Výdrž" value={runtimeDisplay.value} unit={runtimeDisplay.unit} accent="#60a5fa" big />
          </Row2>
          <Row2>
            <MetricCard label="Nabíjanie" value={bluettiCharging ?? '—'} accent="#60a5fa" big />
            <EmptyCard />
          </Row2>
        </>
      )}

      {/* ── PubNub Log (rozbaľovací) ── */}
      <TouchableOpacity
        onPress={() => setLogOpen(o => !o)}
        activeOpacity={0.75}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingVertical: 10, paddingHorizontal: 2, marginTop: 8,
        }}
      >
        <Text style={{ color: th.TEXT, fontSize: 14, fontWeight: '700', letterSpacing: 0.3 }}>PubNub Log</Text>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 6,
          paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10,
          backgroundColor: logOpen ? 'rgba(52,211,153,0.15)' : th.SURFACE,
          borderWidth: 1,
          borderColor: logOpen ? 'rgba(52,211,153,0.4)' : th.BORDER,
        }}>
          <Text style={{ color: logOpen ? accentColor : th.TEXT2, fontSize: 12, fontWeight: '700' }}>
            {logOpen ? 'Zbaliť' : 'Rozbaliť'}
          </Text>
          <Text style={{ color: logOpen ? accentColor : th.TEXT2, fontSize: 14 }}>
            {logOpen ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>
      {logOpen && (
        <View style={{ backgroundColor: th.SURFACE, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: th.BORDER }}>
          {debugLog.length === 0
            ? <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 12 }}>Zatiaľ žiadne správy...</Text>
            : debugLog.map((line, i) => (
                <Text key={i} style={{ color: line.includes('CHYBA') ? '#fb7185' : line.includes('OK') || line.includes('RESPONSE') ? '#34d399' : th.TEXT2, fontSize: 11, fontFamily: 'monospace', marginBottom: 3 }}>{line}</Text>
              ))
          }
        </View>
      )}

      <TouchableOpacity onPress={onOpenSettings} activeOpacity={0.75}
        style={{ marginTop: 16, paddingVertical: 12, borderRadius: 12, alignItems: 'center',
          borderWidth: 1, borderColor: th.BORDER, backgroundColor: th.SURFACE }}>
        <Text style={{ color: th.TEXT, fontSize: 14, fontWeight: '700' }}>Nastavenie pripojenia</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// =============================================================================
// MaterialCommunityIcons názvy ikon — všetky z jednej sady
const TAB_ICONS = {
  technologia: 'home-thermometer',   // domček s plameňom/teplomerom = plynový kotol
  elektro:     'lightning-bolt',     // blesk = elektro
  brana:       'car-outline',        // auto z čelného pohľadu = brána/garáž
  pivnica:     'pump',               // čerpadlo = pivnica s čerpadlom
  system:      'cog-outline',        // ozubené koleso = systém
};

// =============================================================================
// Tieto funkcie prevedú odpoveď zo servera na formát, ktorý očakáva UI.
// Doplň kľúče podľa toho čo server reálne vracia v každej sekcii.
const minutesToHoursMin = (minutes) => {
  if (minutes === null || minutes === undefined) return null;
  const m = parseInt(minutes);
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${h} hod ${min} min`;
};

const formatPrietok = (value) => {
  const map = { '0': 'Off', '1': 'Low solar', '2': 'Low flow', '3': 'High flow', '4': 'Manual' };
  return map[String(value)] ?? String(value);
};

const mapTechnologia = (d) => d ? ({
  datum_cas:            d.DatumCas,
  exterier:             d.Exterier,
  interier:             d.Interier,
  kotol_vstup:          d.KotolVstup,
  kotol_vystup_tuv:     d.KotolVystupTUV,
  kotol_vystup_zas:     d.KotolVystupZAS,
  solar_vstup:          d.SolarVstup,
  solar_vystup:         d.SolarVystup,
  krb_vstup:            d.KrbVstup,
  krb_vystup:           d.KrbVystup,
  podlaha_vstup:        d.PodlahaVstup,
  podlaha_vystup:       d.PodlahaVystup,
  mec_exterier:         d.Mec?.ExterierTeplota,
  mec_posch_nastavene:  d.Mec?.PoschodieNastavenaTeplota,
  mec_posch_vykur:      d.Mec?.PoschodieTeplotaVykurovacejVody,
  mec_prizem_nastavene: d.Mec?.PrizemieNastavenaTeplota,
  mec_prizem_vykur:     d.Mec?.PrizemieTeplotaVykurovacejVody,
  mec_tuv_nastavene:    d.Mec?.TuvNastavenaTeplota,
  mec_tuv_realne:       d.Mec?.TuvRealnaTeplota,
  mec_kotol_modulacia:  d.Mec?.KotolModulacia,
  mec_kotol_prevadzka:  minutesToHoursMin(d.Mec?.KotolPrevadzkoveMinuty),
  mec_solar_kolektor:   d.Mec?.SolarTeplotaKolektora,
  mec_solar_modulacia:  d.Mec?.SolarModulacia,
  mec_solar_zasobnik:   d.Mec?.SolarTeplotaZasobnika,
  mec_solar_prevadzka:  minutesToHoursMin(d.Mec?.SolarPrevadzkoveMinuty),
  mec_solar_prietok:    d.Mec?.SolarPrietok != null ? formatPrietok(d.Mec.SolarPrietok) : null,
}) : {};

const mapPivnica = (d) => d ? ({
  datum_cas: d.DatumCas,
  teplota:   d.Teplota,
  vlhkost:   d.Vlhkost,
}) : {};

const mapElSpotreba = (d) => d ? ({
  faza1_napatie:   d.L1U,
  faza1_prud:      d.L1I,
  faza1_watt:      d.L1W,
  faza1_kwh:       d.L1kWh,
  faza2_napatie:   d.L2U,
  faza2_prud:      d.L2I,
  faza2_watt:      d.L2W,
  faza2_kwh:       d.L2kWh,
  faza3_napatie:   d.L3U,
  faza3_prud:      d.L3I,
  faza3_watt:      d.L3W,
  faza3_kwh:       d.L3kWh,
  week_avg: (() => {
    try {
      const parsed = typeof d.WeekAvg === 'string' ? JSON.parse(d.WeekAvg) : d.WeekAvg;
      return parsed?.results?.[0]?.series?.[0]?.values ?? null;
    } catch { return null; }
  })(),
}) : {};

const mapEnphase = (d) => d ? ({
  fv_vyroba:         d.ProductionWNow != null ? (d.ProductionWNow / 1000) : null,
  fv_vyroba_dnes:    d.ProductionWhToday != null ? (d.ProductionWhToday / 1000) : null,
  fv_vyroba_7dni:    d.ProductionWhLastSevenDays != null ? (d.ProductionWhLastSevenDays / 1000) : null,
  fv_vyroba_celkom:  d.ProductionWhLifetime != null ? (d.ProductionWhLifetime / 1000) : null,
  fv_spotreba_dnes:  d.TotalConsumptionWhToday != null ? (d.TotalConsumptionWhToday / 1000) : null,
  fv_spotreba_7dni:  d.TotalConsumptionWhLastSevenDays != null ? (d.TotalConsumptionWhLastSevenDays / 1000) : null,
  fv_spotreba_celkom:d.TotalConsumptionWhLifetime != null ? (d.TotalConsumptionWhLifetime / 1000) : null,
  fv_net_teraz:      d.NetConsumptionWNow != null ? (d.NetConsumptionWNow / 1000) : null,
  fv_l1_vyroba:      d.L1Production != null ? (d.L1Production / 1000) : null,
  fv_l1_spotreba:    d.L1TotalConsumption != null ? (d.L1TotalConsumption / 1000) : null,
  fv_l1_net:         d.L1NetConsumption != null ? (d.L1NetConsumption / 1000) : null,
  fv_l2_vyroba:      d.L2Production != null ? (d.L2Production / 1000) : null,
  fv_l2_spotreba:    d.L2TotalConsumption != null ? (d.L2TotalConsumption / 1000) : null,
  fv_l2_net:         d.L2NetConsumption != null ? (d.L2NetConsumption / 1000) : null,
  fv_l3_vyroba:      d.L3Production != null ? (d.L3Production / 1000) : null,
  fv_l3_spotreba:    d.L3TotalConsumption != null ? (d.L3TotalConsumption / 1000) : null,
  fv_l3_net:         d.L3NetConsumption != null ? (d.L3NetConsumption / 1000) : null,
}) : {};

const mapSystem = (d) => d ? ({
  uptime:                  d.UpTime ? d.UpTime.trim() : null,
  cpu_temp:                d.CPUTemp,
  cpu_load:                d.CPULoad ? d.CPULoad.trim() : null,
  service_started:         d.ServiceStarted,
  rack_temp:               d.RackTemp,
  ds210j:                  d.DS210j,
  ds218j:                  d.DS218j,
  bluetti_battery_percent: d.BluettiBatteryPercent,
  bluetti_runtime_min:     d.BluettiBatteryRuntimeMin,
  bluetti_charging:        d.BluettiCharging,
  bluetti_input_watts:     d.BluettiInputWatts,
  bluetti_output_watts:    d.BluettiOutputWatts,
}) : {};

// =============================================================================
function SmartHomeApp({ config, onOpenSettings }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab]   = useState('technologia');
  const [themeKey, setThemeKey]     = useState('dark');
  const [spotrebaOpen, setSpotrebaOpen] = useState(false);
  const [historiaOpen, setHistoriaOpen] = useState(false);
  const [weekView, setWeekView]         = useState('graf');
  const theme = THEMES[themeKey];
  const th = theme;
  const [data, setData]             = useState(generateMockData());
  const [loading, setLoading]       = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());

  // ── Offline banner ──
  const [isOnline, setIsOnline]     = useState(true);
  const [showOnlineBanner, setShowOnlineBanner] = useState(false); // krátky "Pripojené" flash
  const bannerAnim = useRef(new Animated.Value(0)).current;
  const onlineBannerTimer = useRef(null);

  const showBanner = (visible) => {
    Animated.timing(bannerAnim, {
      toValue: visible ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      // Na webe je isInternetReachable vždy null — spolieháme sa len na isConnected
      const connected = Platform.OS === 'web'
        ? state.isConnected !== false
        : !!(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(prev => {
        if (prev === false && connected === true) {
          // Sieť sa obnovila — zobraz krátky zelený banner "Pripojené"
          setShowOnlineBanner(true);
          showBanner(true);
          if (onlineBannerTimer.current) clearTimeout(onlineBannerTimer.current);
          onlineBannerTimer.current = setTimeout(() => {
            showBanner(false);
            setTimeout(() => setShowOnlineBanner(false), 300);
          }, 3000);
        } else if (!connected) {
          setShowOnlineBanner(false);
          showBanner(true);
        }
        return connected;
      });
    });
    return () => {
      unsubscribe();
      if (onlineBannerTimer.current) clearTimeout(onlineBannerTimer.current);
    };
  }, []);

  const [debugLog, setDebugLog] = useState([]);
  const addLog = (msg, reset = false) => {
    const line = `${new Date().toLocaleTimeString()}: ${msg}`;
    if (reset) {
      setDebugLog([line]);
    } else {
      setDebugLog(prev => [...prev, line]);
    }
  };

  const [pubnub] = useState(() => new PubNub({
    publishKey:   config.publishKey,
    subscribeKey: config.subscribeKey,
    userId: 'smart-home-app',
  }));

  useEffect(() => {
    const listener = {
      message: ({ message }) => {
        addLog('RESPONSE: ' + JSON.stringify(message));
        try {
          // Aktualizuj len tie sekcie, ktoré server vrátil (nie null)
          setData(prev => {
            const next = { ...prev };

            if (message.Brana) {
              next.brana = {
                ...prev.brana,
                stav:    message.Brana.StavBrany ?? prev.brana.stav,
                teplota: message.Brana.Teplota   ?? prev.brana.teplota,
              };
            }
            if (message.Technologia) {
              next.technologia = { ...prev.technologia, ...mapTechnologia(message.Technologia) };
            }
            if (message.Pivnica) {
              next.pivnica = { ...prev.pivnica, ...mapPivnica(message.Pivnica) };
            }
            if (message.ElSpotreba) {
              next.elektro = { ...prev.elektro, ...mapElSpotreba(message.ElSpotreba) };
            }
            if (message.Enphase) {
              next.elektro = { ...next.elektro, ...mapEnphase(message.Enphase) };
            }
            if (message.System) {
              next.system = { ...prev.system, ...mapSystem(message.System) };
            }
            return next;
          });
        } catch (e) {
          addLog('PARSE CHYBA: ' + e.message);
        }
      },
      status: ({ category }) => {
        addLog('STATUS: ' + category);
        if (category === 'PNConnectedCategory') {
          addLog('CLIENT_ID: ' + config.clientId);
          addLog('Response kanál: ' + config.responseChannel);
        }
      },
    };
    pubnub.addListener(listener);
    pubnub.subscribe({ channels: [config.responseChannel] });

    // iPhone uspí appku na pozadí — po návrate obnovíme spojenie.
    const onVisible = () => { if (document.visibilityState === 'visible') pubnub.reconnect(); };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisible);

    return () => {
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisible);
      pubnub.removeListener(listener);
      pubnub.unsubscribeAll();
    };
  }, []);

  const color = TAB_COLORS[activeTab];

  const TAB_SOURCES = {
    technologia: ['Technologia'],
    elektro:     ['Enphase', 'ElSpotreba'],
    brana:       ['Brana'],
    pivnica:     ['Pivnica'],
    system:      ['System'],
  };

  const publishPubNub = async (source) => {
    const message = `<RequestClass><Id>${config.clientId}</Id><Source>${source}</Source></RequestClass>`;
    addLog('PUBLISH pokus: ' + source);
    try {
      const result = await pubnub.publish({ channel: config.requestChannel, message });
      addLog('PUBLISH OK: ' + source + ' tt=' + (result && result.timetoken ? result.timetoken : 'N/A'));
    } catch (e) {
      addLog('PUBLISH CHYBA: ' + source + ' => ' + (e && e.message ? e.message : JSON.stringify(e)));
    }
  };

  const handleRefresh = async () => {
    if (loading) return;

    // ── Kontrola internetu pred refreshom ──
    if (!isOnline) {
      notify('📡 Žiadne pripojenie',
        'Zariadenie nie je pripojené k internetu. Skontroluj Wi-Fi alebo mobilné dáta a skús znova.');
      return;
    }
    setLoading(true);
    addLog('--- Aktualizovať: ' + activeTab + ' ---', true);
    try {
      const sources = TAB_SOURCES[activeTab];
      await Promise.all(sources.map(source => publishPubNub(source)));
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (e) {
      addLog('CHYBA: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const TABS = [
    { id: 'technologia', label: 'Techno' },
    { id: 'elektro',     label: 'Elektro' },
    { id: 'brana',       label: 'Brána' },
    { id: 'pivnica',     label: 'Pivnica' },
    { id: 'system',      label: 'Systém' },
  ];

  return (
    <ThemeContext.Provider value={theme}>
    <View style={[s.safeArea, { paddingTop: insets.top, backgroundColor: theme.BG }]}>
      <StatusBar barStyle={theme.STATUSBAR} backgroundColor={theme.BG} />

      {/* ── Offline / Online banner ── */}
      {((!isOnline) || showOnlineBanner) && (
        <Animated.View style={{
          overflow: 'hidden',
          maxHeight: bannerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 48] }),
          opacity: bannerAnim,
          backgroundColor: isOnline ? '#065f46' : '#7f1d1d',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 10,
          paddingHorizontal: 16,
          borderBottomWidth: 1,
          borderBottomColor: isOnline ? '#34d39944' : '#fb718544',
        }}>
          <Text style={{ fontSize: 15 }}>{isOnline ? '✅' : '📡'}</Text>
          <Text style={{ color: isOnline ? '#6ee7b7' : '#fca5a5', fontSize: 13, fontWeight: '700', letterSpacing: 0.3 }}>
            {isOnline ? 'Pripojenie obnovené' : 'Žiadne internetové pripojenie'}
          </Text>
        </Animated.View>
      )}

      {/* ── Status bar ── */}
      <View style={[s.statusBar, { backgroundColor: theme.BG, borderBottomColor: theme.BORDER }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={[s.dot, { backgroundColor: isOnline ? '#34d399' : '#fb7185', shadowColor: isOnline ? '#34d399' : '#fb7185' }]} />
          <Text style={[s.statusText, { color: th.TEXT2 }]}>
            {isOnline ? 'PubNub • LIVE' : 'Offline'}
          </Text>
        </View>
        <Text style={[s.statusTime, { color: th.TEXT3 }]}>{lastUpdate}</Text>
      </View>

      {/* ── Header ── */}
      <View style={[s.header, { backgroundColor: color + '14', flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[s.appTitle, { color: th.TEXT }]}>Major Home</Text>
            <Text style={[s.appSubtitle, { color }]}>{activeTab}</Text>
          </View>
          {/* Theme switcher icons */}
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {Object.entries(THEMES).map(([key, t]) => (
              <TouchableOpacity
                key={key}
                onPress={() => setThemeKey(key)}
                style={{
                  width: 32, height: 32, borderRadius: 10,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 1.5,
                  borderColor: themeKey === key ? color : th.BORDER,
                  backgroundColor: themeKey === key ? color + '22' : 'transparent',
                }}
              >
                <Text style={{ fontSize: 14 }}>{{'dark':'🌙','light':'☀️','silver':'🩶','warm':'🌅'}[key]}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          onPress={handleRefresh}
          disabled={loading}
          style={[s.refreshBtn, {
            borderColor:     color + '55',
            backgroundColor: loading ? color + '15' : color + '22',
            justifyContent: 'center',
            height: 36,
          }]}
          activeOpacity={0.7}
        >
          {loading
            ? <ActivityIndicator size="small" color={color} />
            : <Text style={[s.refreshText, { color }]}>AKTUALIZOVAŤ DÁTA</Text>
          }
        </TouchableOpacity>
      </View>

      {/* ── Obsah záložky ── */}
      <View style={{ flex: 1, backgroundColor: theme.BG }}>
        {activeTab === 'technologia' && <TechnologiaTab data={data.technologia} theme={theme} />}
        {activeTab === 'elektro'     && <ElektroTab     data={data.elektro} theme={theme} spotrebaOpen={spotrebaOpen} setSpotrebaOpen={setSpotrebaOpen} historiaOpen={historiaOpen} setHistoriaOpen={setHistoriaOpen} weekView={weekView} setWeekView={setWeekView} />}
        {activeTab === 'brana'       && <BranaTab       data={data.brana} pubnub={pubnub} config={config} addLog={addLog} theme={theme} />}
        {activeTab === 'pivnica'     && <PivnicaTab     data={data.pivnica} theme={theme} />}
        {activeTab === 'system'      && <SystemTab      data={data.system} lastUpdate={lastUpdate} debugLog={debugLog} theme={theme} themeKey={themeKey} setThemeKey={setThemeKey} onOpenSettings={onOpenSettings} />}
      </View>

      {/* ── Spodná navigácia ── */}
      <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, 10), backgroundColor: theme.BG, borderTopColor: theme.BORDER }]}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const c = TAB_COLORS[tab.id];
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={s.tabBtn}
              activeOpacity={0.7}
            >
              {isActive && (
                <View style={[s.tabActiveBg, { backgroundColor: c + '18', borderColor: c + '30' }]} />
              )}
              <MaterialCommunityIcons
                name={TAB_ICONS[tab.id]}
                size={28}
                color={isActive ? c : th.TEXT}
              />
              <Text style={[s.tabLabel, {
                color:      isActive ? c : th.TEXT,
                fontWeight: isActive ? '700' : '400',
              }]}>
                {tab.label}
              </Text>
              {isActive && (
                <View style={[s.tabUnderline, { backgroundColor: c }]} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
    </ThemeContext.Provider>
  );
}

// =============================================================================
const s = StyleSheet.create({
  safeArea:    { flex: 1 },

  // Status bar
  statusBar:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                 paddingHorizontal: 18, paddingVertical: 8,
                 borderBottomWidth: 1 },
  dot:         { width: 8, height: 8, borderRadius: 4,
                 shadowOpacity: 0.8, shadowRadius: 4, elevation: 4 },
  statusText:  { fontSize: 12, letterSpacing: 0.5 },
  statusTime:  { fontSize: 11, fontVariant: ['tabular-nums'] },

  // Header
  header:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                 paddingHorizontal: 18, paddingVertical: 14 },
  iconBox:     { width: 42, height: 42, borderRadius: 12, borderWidth: 1,
                 alignItems: 'center', justifyContent: 'center' },
  appTitle:    { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  appSubtitle: { fontSize: 12, marginTop: 1, textTransform: 'capitalize' },
  refreshBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6,
                 paddingHorizontal: 14, paddingVertical: 9,
                 borderRadius: 12, borderWidth: 1 },
  refreshText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },

  // Tab content
  tabContent:  { padding: 16, paddingBottom: 24 },

  // Cards
  card:        { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 10, overflow: 'hidden' },
  cardAccentBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  cardLabel:   { fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  cardValue:   { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  cardUnit:    { fontSize: 13, fontWeight: '500', marginBottom: 3 },

  // Section header
  sectionHeader:     { marginTop: 20, marginBottom: 8, paddingBottom: 6, borderBottomWidth: 1 },
  sectionHeaderText: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },

  // Big section header (pre hlavné sekcie ako MEC)
  bigSectionHeader:     { marginTop: 32, marginBottom: 12, paddingLeft: 12,
                          borderLeftWidth: 3 },
  bigSectionHeaderText: { fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
  bigSectionHeaderLine: { height: 1, marginTop: 8, borderRadius: 99 },

  // Badge
  badge:     { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },

  // Status row
  statusRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                    padding: 13, borderRadius: 12, marginBottom: 6, borderWidth: 1 },
  statusRowLabel: { fontSize: 13 },



  // Phase row
  phaseRow:      { flexDirection: 'row', alignItems: 'center', padding: 12,
                   borderRadius: 12, marginBottom: 6,
                   borderLeftWidth: 3, borderWidth: 1 },
  phaseLabel:    { width: 32, fontSize: 14, fontWeight: '700' },
  phaseCell:     { flex: 1, alignItems: 'center' },
  phaseCellTitle:{ fontSize: 13, marginBottom: 2, letterSpacing: 0.5, fontWeight: '600' },
  phaseCellValue:{ fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },



  // Bottom tab bar — paddingBottom is set dynamically via insets.bottom in JSX
  tabBar:       { flexDirection: 'row',
                  borderTopWidth: 1,
                  paddingTop: 8 },
  tabBtn:       { flex: 1, alignItems: 'center', justifyContent: 'center',
                  gap: 5, paddingVertical: 6, position: 'relative' },
  tabActiveBg:  { position: 'absolute', top: 0, width: 44, height: 36,
                  borderRadius: 10, borderWidth: 1 },
  tabLabel:     { fontSize: 14, letterSpacing: 0.3 },
  tabUnderline: { position: 'absolute', bottom: -10, width: 20, height: 2, borderRadius: 99 },

  // Fotovoltika tabuľka
  fvTable:     { borderWidth: 1, borderRadius: 16, overflow: 'hidden', marginBottom: 4 },
  fvHeaderRow: { flexDirection: 'row', alignItems: 'center',
                 paddingHorizontal: 14, paddingVertical: 10,
                 borderBottomWidth: 1 },
  fvRow:       { flexDirection: 'row', alignItems: 'center',
                 paddingHorizontal: 14, paddingVertical: 10,
                 borderTopWidth: 1, borderTopColor: 'rgba(128,128,128,0.2)' },
  fvLabelCol:  { flex: 0.7 },
  fvCol:       { flex: 1, alignItems: 'center', gap: 3 },
  fvColHeader: { fontSize: 9, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  fvRowLabel:  { flex: 0.6, fontSize: 13 },
  fvCell:      { flex: 1, fontSize: 12, fontWeight: '600',
                 fontVariant: ['tabular-nums'], textAlign: 'center' },
  tableCard:  { borderWidth: 1, borderRadius: 16, overflow: 'hidden', marginBottom: 4 },
  tableRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                paddingHorizontal: 14, paddingVertical: 9,
                borderTopWidth: 1, borderTopColor: 'rgba(128,128,128,0.2)' },
  tableLabel: { fontSize: 13, flex: 1, marginRight: 8 },
  tableValue: { fontSize: 13, fontWeight: '600',
                fontVariant: ['tabular-nums'], textAlign: 'right' },
  tableUnit:  { fontSize: 12, fontWeight: '400' },

  // Skupina riadkov (napr. Kotol)
  groupHeader: { flexDirection: 'row', alignItems: 'center',
                 paddingHorizontal: 14, paddingVertical: 7,
                 borderTopWidth: 1, borderTopColor: 'rgba(128,128,128,0.2)',
                 borderLeftWidth: 3 },
  groupHeaderText: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2,
                     textTransform: 'uppercase' },
});

function Root() {
  const [config, setConfig] = useState(loadConfig);
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(0); // nové pripojenie po zmene údajov

  if (!config || editing) {
    return (
      <SettingsScreen
        initial={config}
        onSave={(next) => {
          if (!saveConfig(next)) notify('Upozornenie', 'Prehliadač nedovolil údaje uložiť. Po zatvorení ich treba zadať znova.');
          setConfig(next);
          setEditing(false);
          setVersion(v => v + 1);
        }}
        onCancel={config ? () => setEditing(false) : undefined}
        onClear={config ? () => confirmAction('Vymazať údaje', 'Naozaj vymazať kľúče z tohto zariadenia?',
          () => { clearConfig(); setConfig(null); setEditing(false); }) : undefined}
      />
    );
  }
  return <SmartHomeApp key={version} config={config} onOpenSettings={() => setEditing(true)} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}
