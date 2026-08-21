import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import BlockList from '../components/BlockList/BlockList'
import BlockConfigPanel from '../components/BlockConfigPanel/BlockConfigPanel'
import ImageConfigPanel from '../components/ImageConfigPanel/ImageConfigPanel'
import HtmlOutput from '../components/HtmlOutput/HtmlOutput'
import Preview from '../components/Preview/Preview'
import ProjectSettingsModal from '../components/ProjectSettingsModal/ProjectSettingsModal'
import { generateHtml } from '../services/htmlGenerator'
import styles from './EditorPage.module.css'

/**
 * Cria um Block novo vazio, do tipo informado.
 */
function makeEmptyBlock(type, defaultWidth) {
    return {
        id: crypto.randomUUID(),
        type,
        sourceWidth: defaultWidth,
        targetWidth: defaultWidth,
        images: [],
    }
}

const EditorPage = () => {
    const [togglePreview, setTogglePreview] = useState(false)
    const { projectId } = useParams()
    const navigate = useNavigate()
    const {
        currentProject,
        isProjectLoading,
        projectError,
        isSaving,
        hasUnsavedChanges,
        openProject,
        updateCurrentProject,
        saveProject,
    } = useProject()

    const [selectedBlockId, setSelectedBlockId] = useState(null)
    const [selectedImageId, setSelectedImageId] = useState(null)
    const [isSettingsOpen, setIsSettingsOpen] = useState(false)

    useEffect(() => {
        const alreadyLoaded =
            currentProject?.id === projectId || currentProject?.driveFileId === projectId

        if (!alreadyLoaded) {
            openProject(projectId)
        }
    }, [projectId])

    const handleSelectBlock = (blockId) => {
        // Clicar no bloco já selecionado fecha a expansão (deseleciona)
        setSelectedBlockId((prev) => (prev === blockId ? null : blockId))
        setSelectedImageId(null)
    }

    const handleSelectImage = (blockId, imageId) => {
        setSelectedBlockId(blockId)
        setSelectedImageId((prev) => (prev === imageId ? null : imageId))
    }

    const handleReorderBlocks = (reorderedBlocks) => {
        updateCurrentProject((prev) => ({ ...prev, blocks: reorderedBlocks }))
    }

    const handleReorderImages = (blockId, reorderedImages) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((b) =>
                b.id === blockId ? { ...b, images: reorderedImages } : b
            ),
        }))
    }

    const handleAddBlock = (type) => {
        if (!currentProject) return
        const newBlock = makeEmptyBlock(type, currentProject.settings.defaultWidth)
        updateCurrentProject((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }))
        setSelectedBlockId(newBlock.id)
        setSelectedImageId(null)
    }

    const handleChangeBlock = (updatedBlock) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((b) => (b.id === updatedBlock.id ? updatedBlock : b)),
        }))
    }

    const handleDeleteBlock = (blockId) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.filter((b) => b.id !== blockId),
        }))
        if (selectedBlockId === blockId) {
            setSelectedBlockId(null)
            setSelectedImageId(null)
        }
    }

    const handleChangeImage = (blockId, updatedImage) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((b) =>
                b.id === blockId
                    ? {
                          ...b,
                          images: b.images.map((img) =>
                              img.id === updatedImage.id ? updatedImage : img
                          ),
                      }
                    : b
            ),
        }))
    }

    const handleSave = async () => {
        try {
            await saveProject()
        } catch {
            // erro já fica disponível via projectError; sem tratamento extra aqui
        }
    }

    if (isProjectLoading) {
        return <p className={styles.centeredState}>Carregando projeto...</p>
    }

    if (projectError) {
        return (
            <div className={styles.centeredState}>
                <p>Erro ao carregar o projeto: {projectError}</p>
                <button onClick={() => navigate('/')}>Voltar para a Home</button>
            </div>
        )
    }

    if (!currentProject) {
        return <p className={styles.centeredState}>Projeto não encontrado.</p>
    }

    const selectedBlock = currentProject.blocks.find((b) => b.id === selectedBlockId) || null
    const selectedImage =
        selectedBlock?.images.find((img) => img.id === selectedImageId) || null

    return (
        <div className={styles.editorPage}>
            <header className={styles.header}>
                <button className={styles.backButton} onClick={() => navigate('/')}>
                    ← Voltar
                </button>
                <h1 className={styles.title}>{currentProject.name}</h1>
                <button className={styles.previewToggleButton} onClick={() => setTogglePreview((prev) => !prev)}>
                    {togglePreview ? 'Ver HTML' : 'Ver Preview'}
                </button>
                <button className={styles.settingsButton} onClick={() => setIsSettingsOpen(true)}>
                    ⚙️
                </button>
                <button className={styles.saveButton} onClick={handleSave} disabled={isSaving}>
                    {isSaving ? 'Salvando...' : hasUnsavedChanges ? 'Salvar' : 'Salvo'}
                </button>
            </header>

            <div className={styles.columns}>
                <div className={styles.column}>
                    <BlockList
                        blocks={currentProject.blocks}
                        selectedBlockId={selectedBlockId}
                        selectedImageId={selectedImageId}
                        onSelectBlock={handleSelectBlock}
                        onSelectImage={handleSelectImage}
                        onReorderBlocks={handleReorderBlocks}
                        onReorderImages={handleReorderImages}
                        onAddBlock={handleAddBlock}
                    />
                </div>

                <div className={styles.column}>
                    {selectedImage && selectedBlock ? (
                        <ImageConfigPanel
                            image={selectedImage}
                            onChange={(updatedImage) => handleChangeImage(selectedBlock.id, updatedImage)}
                        />
                    ) : selectedBlock ? (
                        <BlockConfigPanel
                            block={selectedBlock}
                            onChangeBlock={handleChangeBlock}
                            onDeleteBlock={() => handleDeleteBlock(selectedBlock.id)}
                        />
                    ) : (
                        <p className={styles.emptyState}>Selecione um bloco ou imagem para editar.</p>
                    )}
                </div>

                <div className={styles.column}>
                    {togglePreview ? (
                        <Preview html={generateHtml(currentProject)} />
                    ) : (
                        <HtmlOutput html={generateHtml(currentProject)} />
                    )}
                </div>
            </div>

            {isSettingsOpen && (
                <ProjectSettingsModal
                    project={currentProject}
                    onChange={(updatedProject) => updateCurrentProject(() => updatedProject)}
                    onClose={() => setIsSettingsOpen(false)}
                />
            )}
        </div>
    )
}

export default EditorPage