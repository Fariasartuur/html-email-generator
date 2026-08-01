import { createContext, useContext } from 'react'
import { useProject as useProjectInternal } from '../hooks/useProject'

const ProjectContext = createContext(null)

/**
 * ProjectProvider
 *
 * Envolve o app inteiro (no App.jsx) para garantir que HomePage e EditorPage
 * compartilhem a MESMA instância do estado de useProject — sem isso, cada
 * componente que chamar useProject() diretamente teria seu próprio estado
 * isolado (currentProject criado na HomePage não apareceria no EditorPage).
 */
export function ProjectProvider({ children }) {
    const project = useProjectInternal()
    return <ProjectContext.Provider value={project}>{children}</ProjectContext.Provider>
}

/**
 * Hook para consumir o estado compartilhado. Use este em vez de importar
 * useProject diretamente de hooks/useProject.js dentro de componentes.
 */
export function useProject() {
    const context = useContext(ProjectContext)
    if (!context) {
        throw new Error('useProject precisa ser usado dentro de um <ProjectProvider>.')
    }
    return context
}