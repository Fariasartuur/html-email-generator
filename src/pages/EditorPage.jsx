import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import BlockList from '../components/BlockList/BlockList'
import BlockConfigPanel from '../components/BlockConfigPanel/BlockConfigPanel'
import ImageConfigPanel from '../components/ImageConfigPanel/ImageConfigPanel'
import HtmlOutput from '../components/HtmlOutput/HtmlOutput'
import Preview from '../components/Preview/Preview'
import ProjectSettingsModal from '../components/ProjectSettingsModal/ProjectSettingsModal'
import HelpModal from '../components/HelpModal/HelpModal'

import { generateHtml } from '../services/htmlGenerator'

import styles from './EditorPage.module.css'

/**
 * Cria um bloco novo vazio.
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

const DEFAULT_PROJECT = {
    id: crypto.randomUUID(),
    name: 'Novo projeto',
    settings: {
        defaultWidth: 600,
        baseUrl: '',
        utm: {
            source: 'salesforce',
            medium: 'email',
            campaign: '',
        },
    },
    blocks: [],
}

const EditorPage = () => {
    const navigate = useNavigate()

    const [isHelpOpen, setIsHelpOpen] = useState(false)

    const [currentProject, setCurrentProject] = useState(DEFAULT_PROJECT)

    const [togglePreview, setTogglePreview] = useState(false)
    const [selectedBlockId, setSelectedBlockId] = useState(null)
    const [selectedImageId, setSelectedImageId] = useState(null)
    const [isSettingsOpen, setIsSettingsOpen] = useState(false)

    useEffect(() => {
        const handleBeforeUnload = (event) => {
            event.preventDefault()
            event.returnValue = ''
        }

        window.addEventListener('beforeunload', handleBeforeUnload)

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload)
        }
    }, [])

    const updateCurrentProject = (updater) => {
        setCurrentProject(updater)
    }

    const handleSelectBlock = (blockId) => {
        setSelectedBlockId((prev) => (
            prev === blockId ? null : blockId
        ))

        setSelectedImageId(null)
    }

    const handleSelectImage = (blockId, imageId) => {
        setSelectedBlockId(blockId)

        setSelectedImageId((prev) => (
            prev === imageId ? null : imageId
        ))
    }

    const handleReorderBlocks = (reorderedBlocks) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: reorderedBlocks,
        }))
    }

    const handleReorderImages = (blockId, reorderedImages) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((block) =>
                block.id === blockId
                    ? {
                        ...block,
                        images: reorderedImages,
                    }
                    : block
            ),
        }))
    }

    const handleAddBlock = (type) => {
        const newBlock = makeEmptyBlock(
            type,
            currentProject.settings.defaultWidth
        )

        updateCurrentProject((prev) => ({
            ...prev,
            blocks: [
                ...prev.blocks,
                newBlock,
            ],
        }))

        setSelectedBlockId(newBlock.id)
        setSelectedImageId(null)
    }

    const handleChangeBlock = (updatedBlock) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((block) =>
                block.id === updatedBlock.id
                    ? updatedBlock
                    : block
            ),
        }))
    }

    const handleDeleteBlock = (blockId) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.filter(
                (block) => block.id !== blockId
            ),
        }))

        if (selectedBlockId === blockId) {
            setSelectedBlockId(null)
            setSelectedImageId(null)
        }
    }

    const handleChangeImage = (blockId, updatedImage) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((block) =>
                block.id === blockId
                    ? {
                        ...block,
                        images: block.images.map((image) =>
                            image.id === updatedImage.id
                                ? updatedImage
                                : image
                        ),
                    }
                    : block
            ),
        }))
    }

    const handleRemoveImage = (blockId, imageId) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((block) =>
                block.id === blockId
                    ? {
                        ...block,
                        images: block.images.filter(
                            (image) => image.id !== imageId
                        ),
                    }
                    : block
            ),
        }))

        if (selectedImageId === imageId) {
            setSelectedImageId(null)
        }
    }

    const selectedBlock =
        currentProject.blocks.find(
            (block) => block.id === selectedBlockId
        ) || null

    const selectedImage =
        selectedBlock?.images.find(
            (image) => image.id === selectedImageId
        ) || null

    const html = generateHtml(currentProject)

    return (
        <div className={styles.editorPage}>

            <header className={styles.header}>
                <h1 className={styles.title}>
                    HTML Email Generator
                </h1>

                <div className={styles.headerActions}>
                    <button
                        className={styles.previewToggleButton}
                        onClick={() =>
                            setTogglePreview((prev) => !prev)
                        }
                    >
                        {togglePreview ? 'Ver Codigo' : 'Ver Preview'}
                    </button>

                    <button
                        className={styles.helpButton}
                        onClick={() => setIsHelpOpen(true)}
                        title="Como funciona?"
                        aria-label="Como funciona?"
                    >
                        ?
                    </button>

                    <button
                        className={styles.settingsButton}
                        onClick={() => setIsSettingsOpen(true)}
                    >
                        ⚙️
                    </button>
                </div>

            </header>

            <div className={styles.columns}>

                {/* Lista de blocos */}
                <div className={styles.column}>
                    <BlockList
                        blocks={currentProject.blocks}
                        selectedBlockId={selectedBlockId}
                        selectedImageId={selectedImageId}
                        onSelectBlock={handleSelectBlock}
                        onSelectImage={handleSelectImage}
                        onReorderBlocks={handleReorderBlocks}
                        onReorderImages={handleReorderImages}
                        onRemoveImage={handleRemoveImage}
                        onAddBlock={handleAddBlock}
                    />
                </div>

                {/* Configuração */}
                <div className={styles.column}>

                    {selectedImage && selectedBlock ? (

                        <ImageConfigPanel
                            image={selectedImage}
                            onChange={(updatedImage) =>
                                handleChangeImage(
                                    selectedBlock.id,
                                    updatedImage
                                )
                            }
                        />

                    ) : selectedBlock ? (

                        <BlockConfigPanel
                            block={selectedBlock}
                            onChangeBlock={handleChangeBlock}
                            onDeleteBlock={() =>
                                handleDeleteBlock(selectedBlock.id)
                            }
                        />

                    ) : (

                        <p className={styles.emptyState}>
                            Selecione um bloco ou imagem para editar.
                        </p>

                    )}

                </div>

                {/* HTML / Preview */}
                <div className={styles.column}>

                    {togglePreview ? (
                        <Preview html={html} />
                    ) : (
                        <HtmlOutput html={html} />
                    )}

                </div>

            </div>

            {isSettingsOpen && (
                <ProjectSettingsModal
                    project={currentProject}
                    onChange={(updatedProject) =>
                        updateCurrentProject(() => updatedProject)
                    }
                    onClose={() => setIsSettingsOpen(false)}
                />
            )}

            {isHelpOpen && (
                <HelpModal
                    onClose={() => setIsHelpOpen(false)}
                />
            )}

        </div>
    )
}

export default EditorPage