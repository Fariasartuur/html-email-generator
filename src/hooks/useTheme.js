import { useEffect, useState, useSyncExternalStore } from 'react'

/**
 * Tema da interface (claro/escuro).
 * Na primeira visita segue o tema do sistema; depois, a escolha do usuário
 * fica salva no navegador. Aplica data-theme no <html>, de onde as
 * variáveis de cor em index.css são lidas.
 */

const THEME_KEY = 'heg:theme'
const listeners = new Set()

function readStoredTheme() {
    try {
        const stored = localStorage.getItem(THEME_KEY)
        if (stored === 'light' || stored === 'dark') return stored
    } catch {
        // ignora
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

let currentTheme = typeof window === 'undefined' ? 'light' : readStoredTheme()

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme
}

if (typeof document !== 'undefined') applyTheme(currentTheme)

export function setTheme(theme) {
    currentTheme = theme
    applyTheme(theme)
    try {
        localStorage.setItem(THEME_KEY, theme)
    } catch {
        // ignora
    }
    listeners.forEach((listener) => listener())
}

function subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

export function useTheme() {
    const theme = useSyncExternalStore(subscribe, () => currentTheme, () => 'light')
    const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')
    return { theme, toggleTheme }
}

/**
 * Fundo de visualização para imagens com transparência (fatiador e preview).
 * Independe do tema da interface. Salvo por área (`key`).
 */
const BACKDROPS = ['light', 'dark', 'checker']

export function useBackdrop(key, fallback) {
    const storageKey = `heg:backdrop:${key}`
    const [backdrop, setBackdrop] = useState(() => {
        try {
            const stored = localStorage.getItem(storageKey)
            if (BACKDROPS.includes(stored)) return stored
        } catch {
            // ignora
        }
        return fallback
    })

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, backdrop)
        } catch {
            // ignora
        }
    }, [storageKey, backdrop])

    return [backdrop, setBackdrop]
}
