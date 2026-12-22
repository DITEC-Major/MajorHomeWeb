// Kľúče a kanály nie sú v kóde. Zadávajú sa v appke a ostávajú iba v tomto prehliadači.
const KEY = 'major-home-config';

export const FIELDS = [
  { id: 'publishKey',      label: 'PubNub Publish Key',   secret: true },
  { id: 'subscribeKey',    label: 'PubNub Subscribe Key', secret: true },
  { id: 'requestChannel',  label: 'Request kanál' },
  { id: 'responseChannel', label: 'Response kanál (celý názov)' },
  { id: 'clientId',        label: 'Client ID' },
];

export const isComplete = (c) => !!c && FIELDS.every(f => typeof c[f.id] === 'string' && c[f.id].trim() !== '');

export const loadConfig = () => {
  try {
    const c = JSON.parse(globalThis.localStorage.getItem(KEY));
    return isComplete(c) ? c : null;
  } catch { return null; }
};

export const saveConfig = (c) => {
  try { globalThis.localStorage.setItem(KEY, JSON.stringify(c)); return true; } catch { return false; }
};

export const clearConfig = () => {
  try { globalThis.localStorage.removeItem(KEY); } catch {}
};
