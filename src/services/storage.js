/**
 * storage.js
 *
 * Persistência local (localStorage) do projeto aberto e dos presets de
 * cliente. Tudo protegido com try/catch: se o navegador bloquear o storage
 * ou o conteúdo estiver corrompido, o app segue funcionando sem salvar.
 */

import { normalizeProject } from "./project.js";
import { normalizeProfile } from "./clientProfile.js";

const AUTOSAVE_KEY = "heg:current-project";
const PRESETS_KEY = "heg:client-presets"; // legado, migrado para perfis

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
 * Perfis de cliente (ver clientProfile.js) ficam guardados neste navegador.
 * Para backup ou para levar a outro computador, exporte o perfil em .zip.
 *
 * Migração: presets antigos ("heg:client-presets", só com configurações)
 * viram perfis sem header/footer na primeira leitura.
 */
const PROFILES_KEY = "heg:client-profiles";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeProfiles(profiles) {
  const sorted = [...profiles].sort((a, b) => a.name.localeCompare(b.name));
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(sorted));
  } catch {
    // ignora (storage cheio ou bloqueado)
  }
  return sorted;
}

function migrateLegacyPresets() {
  const legacy = readJson(PRESETS_KEY, null);
  if (!Array.isArray(legacy) || legacy.length === 0) return [];
  const migrated = legacy.flatMap((preset) => {
    try {
      return [normalizeProfile({ name: preset.name, settings: preset.settings })];
    } catch {
      return [];
    }
  });
  try {
    localStorage.removeItem(PRESETS_KEY);
  } catch {
    // ignora
  }
  return migrated;
}

/** @returns {object[]} perfis normalizados, em ordem alfabética */
export function listProfiles() {
  const stored = readJson(PROFILES_KEY, []);
  const profiles = (Array.isArray(stored) ? stored : []).flatMap((raw) => {
    try {
      return [normalizeProfile(raw)];
    } catch {
      return [];
    }
  });

  const migrated = migrateLegacyPresets();
  if (migrated.length === 0) return profiles;

  const ids = new Set(profiles.map((p) => p.id));
  return writeProfiles([...profiles, ...migrated.filter((p) => !ids.has(p.id))]);
}

/** Salva (ou substitui, pelo id) um perfil. */
export function saveProfile(profile) {
  const normalized = normalizeProfile(profile);
  return writeProfiles([...listProfiles().filter((p) => p.id !== normalized.id), normalized]);
}

export function deleteProfile(id) {
  return writeProfiles(listProfiles().filter((p) => p.id !== id));
}
