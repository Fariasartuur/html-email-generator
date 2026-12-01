/**
 * storage.js
 *
 * Persistência local (localStorage) do projeto aberto e dos presets de
 * cliente. Tudo protegido com try/catch: se o navegador bloquear o storage
 * ou o conteúdo estiver corrompido, o app segue funcionando sem salvar.
 */

import { normalizeProject } from "./project";

const AUTOSAVE_KEY = "heg:current-project";
const PRESETS_KEY = "heg:client-presets";

export function loadAutosave() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    return raw ? normalizeProject(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveAutosave(project) {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function clearAutosave() {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // ignora
  }
}

/**
 * Preset = configurações de um cliente (base URL, UTM, largura...), sem o
 * utm_campaign, que muda a cada email.
 * @returns {{ id: string, name: string, settings: object }[]}
 */
export function listPresets() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PRESETS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.name && p.settings) : [];
  } catch {
    return [];
  }
}

function writePresets(presets) {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignora
  }
  return presets;
}

export function presetFromSettings(name, settings) {
  const { utm = {}, ...rest } = settings;
  const { campaign: _campaign, ...utmWithoutCampaign } = utm;
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    settings: structuredClone({ ...rest, utm: utmWithoutCampaign }),
  };
}

/** Salva (ou sobrescreve, se o nome já existir) um preset. */
export function savePreset(name, settings) {
  const preset = presetFromSettings(name, settings);
  const others = listPresets().filter(
    (p) => p.name.toLowerCase() !== preset.name.toLowerCase()
  );
  return writePresets([...others, preset].sort((a, b) => a.name.localeCompare(b.name)));
}

export function deletePreset(id) {
  return writePresets(listPresets().filter((p) => p.id !== id));
}

/** Aplica um preset sobre as configurações atuais, mantendo o utm_campaign. */
export function applyPreset(currentSettings, preset) {
  return {
    ...currentSettings,
    ...structuredClone(preset.settings),
    utm: {
      ...currentSettings.utm,
      ...structuredClone(preset.settings.utm || {}),
      campaign: currentSettings.utm?.campaign || "",
    },
  };
}
