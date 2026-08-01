import { useState, useCallback } from "react";
import {
  createProject as driveCreateProject,
  listProjects as driveListProjects,
  loadProject as driveLoadProject,
  updateProject as driveUpdateProject,
  deleteProject as driveDeleteProject,
} from "../services/googleDrive";

/**
 * Cria um objeto Project novo, com valores padrão.
 */
function makeEmptyProject(name = "Untitled") {
  return {
    id: crypto.randomUUID(),
    name,
    driveFileId: null,
    settings: {
      defaultWidth: 600,
      baseUrl: "",
      utm: { source: "", medium: "", campaign: "" },
    },
    blocks: [],
    html: "",
    updatedAt: new Date().toISOString(),
  };
}

/**
 * useProject
 *
 * Hook responsável por:
 * - Listar os projetos salvos no Drive (para a HomePage)
 * - Carregar, editar e salvar (manualmente) o projeto atual
 *
 * Não faz autosave: o projeto só é persistido no Drive quando saveProject() é chamado.
 */
export function useProject() {
  // ---- Lista de projetos ----
  const [projects, setProjects] = useState([]);
  const [isListLoading, setIsListLoading] = useState(false);
  const [listError, setListError] = useState(null);

  // ---- Projeto atual em edição ----
  const [currentProject, setCurrentProject] = useState(null);
  const [isProjectLoading, setIsProjectLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [projectError, setProjectError] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // -------------------------------------------------------------------------
  // Lista de projetos
  // -------------------------------------------------------------------------

  const refreshProjectList = useCallback(async () => {
    setIsListLoading(true);
    setListError(null);
    try {
      const files = await driveListProjects();
      setProjects(files);
    } catch (err) {
      setListError(err.message);
    } finally {
      setIsListLoading(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Projeto atual
  // -------------------------------------------------------------------------

  /**
   * Abre um projeto existente do Drive para edição.
   */
  const openProject = useCallback(async (driveFileId) => {
    setIsProjectLoading(true);
    setProjectError(null);
    try {
      const project = await driveLoadProject(driveFileId);
      setCurrentProject({ ...project, driveFileId });
      setHasUnsavedChanges(false);
    } catch (err) {
      setProjectError(err.message);
    } finally {
      setIsProjectLoading(false);
    }
  }, []);

  /**
   * Cria um novo projeto em memória (ainda não salvo no Drive).
   * Precisa chamar saveProject() depois para persistir.
   */
  const createNewProject = useCallback((name) => {
    const project = makeEmptyProject(name);
    setCurrentProject(project);
    setHasUnsavedChanges(true);
    setProjectError(null);
    return project;
  }, []);

  /**
   * Atualiza o projeto atual em memória (não salva no Drive ainda).
   * Aceita tanto um objeto novo quanto uma função updater, como setState.
   */
  const updateCurrentProject = useCallback((updater) => {
    setCurrentProject((prev) => {
      if (!prev) return prev;
      const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
      return { ...next, updatedAt: new Date().toISOString() };
    });
    setHasUnsavedChanges(true);
  }, []);

  /**
   * Salva o projeto atual no Drive.
   * Se ainda não existir lá (driveFileId null), cria; senão, sobrescreve.
   */
  const saveProject = useCallback(async () => {
    if (!currentProject) return;

    setIsSaving(true);
    setProjectError(null);
    try {
      if (currentProject.driveFileId) {
        await driveUpdateProject(currentProject.driveFileId, currentProject);
      } else {
        const newFileId = await driveCreateProject(currentProject);
        setCurrentProject((prev) => ({ ...prev, driveFileId: newFileId }));
      }
      setHasUnsavedChanges(false);
      // Mantém a lista da HomePage em dia após salvar
      await refreshProjectList();
    } catch (err) {
      setProjectError(err.message);
      throw err; // deixa o caller (ex: botão Salvar) decidir como reagir ao erro
    } finally {
      setIsSaving(false);
    }
  }, [currentProject, refreshProjectList]);

  /**
   * Duplica um projeto existente: cria uma cópia em memória, pronta para
   * ser salva como um novo arquivo no Drive (driveFileId resetado).
   */
  const duplicateProject = useCallback((project) => {
    const duplicated = {
      ...project,
      id: crypto.randomUUID(),
      name: `${project.name} (cópia)`,
      driveFileId: null,
      updatedAt: new Date().toISOString(),
    };
    setCurrentProject(duplicated);
    setHasUnsavedChanges(true);
  }, []);

  /**
   * Apaga um projeto do Drive. Se for o projeto atualmente aberto, limpa o estado local também.
   */
  const removeProject = useCallback(
    async (driveFileId) => {
      await driveDeleteProject(driveFileId);
      setCurrentProject((prev) =>
        prev?.driveFileId === driveFileId ? null : prev
      );
      await refreshProjectList();
    },
    [refreshProjectList]
  );

  /**
   * Fecha o projeto atual sem salvar (ex: ao voltar para a HomePage).
   */
  const closeProject = useCallback(() => {
    setCurrentProject(null);
    setHasUnsavedChanges(false);
    setProjectError(null);
  }, []);

  return {
    // lista
    projects,
    isListLoading,
    listError,
    refreshProjectList,

    // projeto atual
    currentProject,
    isProjectLoading,
    isSaving,
    projectError,
    hasUnsavedChanges,
    openProject,
    createNewProject,
    updateCurrentProject,
    saveProject,
    duplicateProject,
    removeProject,
    closeProject,
  };
}