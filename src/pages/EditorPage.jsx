import { useEffect, useState, useRef } from 'react'

import BlockList from '../components/BlockList/BlockList'
import BlockConfigPanel from '../components/BlockConfigPanel/BlockConfigPanel'
import ImageConfigPanel from '../components/ImageConfigPanel/ImageConfigPanel'
import HtmlOutput from '../components/HtmlOutput/HtmlOutput'
import Preview from '../components/Preview/Preview'
import ProjectSettingsModal from '../components/ProjectSettingsModal/ProjectSettingsModal'
import HelpModal from '../components/HelpModal/HelpModal'
import Header from '../components/Header/Header'
import Check from '../components/Check/Check'

import { generateHtml } from '../services/htmlGenerator'
import { parseHtmlToBlocks } from '../services/htmlParser'
import { makeDefaultProject, normalizeProject } from '../services/project'
import { loadAutosave, saveAutosave, clearAutosave } from '../services/storage'
import { profileSnapshot, settingsFromProfile } from '../services/clientProfile'
import NewProjectModal from '../components/NewProjectModal/NewProjectModal'
import BulkPasteModal from '../components/BulkPasteModal/BulkPasteModal'
import SlicerModal from '../components/SlicerModal/SlicerModal'
import { listEmptyImageSlots } from '../services/autoLayout'
import { blockFinalWidths } from '../utils/rounding'

import styles from './EditorPage.module.css'

function makeEmptyBlock(type, defaultWidth) {

    if (type === 'amp') {
        return {
            id: crypto.randomUUID(),
            type: 'amp',
            content: `%%[

            ]%%`,
        }
    }

    if (type === 'raw-html') {
        return {
            id: crypto.randomUUID(),
            type: 'raw-html',
            content: '',
        }
    }

    return {
        id: crypto.randomUUID(),
        type,
        // null = automático: soma das larguras originais das imagens do grupo
        sourceWidth: null,
        targetWidth: defaultWidth,
        images: [],
    }
}

const EditorPage = () => {
    const [tab, setTab] = useState('html')
    const [isHelpOpen, setIsHelpOpen] = useState(false)

    const [currentProject, setCurrentProject] = useState(() => loadAutosave() ?? makeDefaultProject())
    const [htmlSyncError, setHtmlSyncError] = useState(null)

    const [selectedBlockId, setSelectedBlockId] = useState(null)
    const [selectedImageId, setSelectedImageId] = useState(null)
    const [isSettingsOpen, setIsSettingsOpen] = useState(false)

    const [isBulkPasteOpen, setIsBulkPasteOpen] = useState(false)
    const [isSlicerOpen, setIsSlicerOpen] = useState(false)

    // Autosave no navegador: o projeto aberto sobrevive a fechar/recarregar a aba.
    useEffect(() => {
        const timeout = setTimeout(() => saveAutosave(currentProject), 400)
        return () => clearTimeout(timeout)
    }, [currentProject])

    const [isNewProjectOpen, setIsNewProjectOpen] = useState(false)
    const [settingsTab, setSettingsTab] = useState('settings')

    const openSettings = (tab = 'settings') => {
        setSettingsTab(tab)
        setIsSettingsOpen(true)
    }

    const handleNewProject = ({ name, profile }) => {
        const fresh = makeDefaultProject()
        fresh.name = name
        // sem perfil: mantém as configurações atuais, só zera a campanha
        const baseSettings = {
            ...currentProject.settings,
            utm: { ...currentProject.settings.utm, campaign: '' },
        }
        fresh.settings = profile ? settingsFromProfile(profile, baseSettings) : baseSettings
        fresh.profile = profile ? profileSnapshot(profile) : null

        clearAutosave()
        setCurrentProject(fresh)
        setSelectedBlockId(null)
        setSelectedImageId(null)
        setHtmlSyncError(null)
        setIsNewProjectOpen(false)
    }

    // Preenche URLs das imagens criadas pelo fatiador (pairs vêm do matchUrlsToSlots).
    const handleFillImages = (pairs) => {
        const byImageId = new Map(pairs.map((pair) => [pair.slot.image.id, pair.item]))
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: prev.blocks.map((block) =>
                block.images
                    ? {
                        ...block,
                        images: block.images.map((image) => {
                            const item = byImageId.get(image.id)
                            return item
                                ? {
                                    ...image,
                                    url: item.url,
                                    originalWidth: item.width || image.originalWidth,
                                    originalHeight: item.height || image.originalHeight,
                                }
                                : image
                        }),
                    }
                    : block
            ),
        }))
    }

    const handleAddBlocks = (newBlocks) => {
        updateCurrentProject((prev) => ({
            ...prev,
            blocks: [...prev.blocks, ...newBlocks],
        }))
        setSelectedBlockId(null)
        setSelectedImageId(null)
    }

    const columnsRef = useRef(null)

    const [columnWidths, setColumnWidths] = useState([
        300,
        360,
        null,
    ])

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
                block.id === blockId && block.images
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
                block.id === blockId && block.images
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

    const handleHtmlEdit = (editedHtml) => {
        const result = parseHtmlToBlocks(editedHtml, currentProject)

        if (!result.ok) {
            setHtmlSyncError(result.error)
            return
        }

        setHtmlSyncError(null)
        updateCurrentProject((prev) => ({ ...prev, blocks: result.blocks }))
    }

    const handleResizeStart = (dividerIndex, event) => {
        event.preventDefault()

        const container = columnsRef.current

        if (!container) {
            return
        }

        const columns = container.querySelectorAll(
            `.${styles.column}`
        )

        const leftColumn = columns[dividerIndex]
        const rightColumn = columns[dividerIndex + 1]

        if (!leftColumn || !rightColumn) {
            return
        }

        const startX = event.clientX

        const leftStartWidth =
            leftColumn.getBoundingClientRect().width

        const rightStartWidth =
            rightColumn.getBoundingClientRect().width

        const minWidth = 220

        const handleMouseMove = (moveEvent) => {
            const delta = moveEvent.clientX - startX

            let newLeftWidth =
                leftStartWidth + delta

            let newRightWidth =
                rightStartWidth - delta

            if (newLeftWidth < minWidth) {
                newLeftWidth = minWidth
                newRightWidth =
                    leftStartWidth +
                    rightStartWidth -
                    minWidth
            }

            if (newRightWidth < minWidth) {
                newRightWidth = minWidth
                newLeftWidth =
                    leftStartWidth +
                    rightStartWidth -
                    minWidth
            }

            setColumnWidths((current) => {
                const updated = [...current]

                updated[dividerIndex] =
                    newLeftWidth

                updated[dividerIndex + 1] =
                    newRightWidth

                return updated
            })
        }

        const handleMouseUp = () => {
            document.removeEventListener(
                'mousemove',
                handleMouseMove
            )

            document.removeEventListener(
                'mouseup',
                handleMouseUp
            )

            document.body.style.cursor = ''
            document.body.style.userSelect = ''
        }

        document.body.style.cursor = 'col-resize'
        document.body.style.userSelect = 'none'

        document.addEventListener(
            'mousemove',
            handleMouseMove
        )

        document.addEventListener(
            'mouseup',
            handleMouseUp
        )
    }

    const selectedBlock =
        currentProject.blocks.find(
            (block) => block.id === selectedBlockId
        ) || null

    const selectedImage =
        selectedBlock?.images?.find(
            (image) => image.id === selectedImageId
        ) || null

    // largura com que a imagem selecionada sai no email (para o preview da fatia)
    const selectedImageFinalWidth = selectedImage
        ? blockFinalWidths(selectedBlock)[selectedBlock.images.indexOf(selectedImage)]
        : undefined

    const html = generateHtml(currentProject)
    // preview troca blocos do SFMC (ContentBlockByKey) por uma faixa indicativa
    const previewHtml = generateHtml(currentProject, { preview: true })

    const exportJson = () => {
        const json = JSON.stringify(currentProject, null, 2);

        const blob = new Blob([json], {
            type: 'application/json',
        });

        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `${currentProject.name || 'projeto'}.json`;

        document.body.appendChild(link);
        link.click();

        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const importJson = (jsonFile) => {
        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const project = normalizeProject(JSON.parse(e.target.result));
                updateCurrentProject(project);
                setSelectedBlockId(null);
                setSelectedImageId(null);
                setHtmlSyncError(null);
            } catch (error) {
                console.error('Erro ao importar JSON:', error);
                window.alert(
                    error instanceof SyntaxError
                        ? 'Não foi possível importar: o arquivo não é um JSON válido.'
                        : `Não foi possível importar: ${error.message}`
                );
            }
        };

        reader.onerror = () => {
            window.alert('Não foi possível ler o arquivo selecionado.');
        };

        reader.readAsText(jsonFile);
    };

    return (
        <div className={styles.editorPage}>

            <Header
                styles={styles}
                setIsHelpOpen={setIsHelpOpen}
                setIsSettingsOpen={() => openSettings('settings')}
                onExportJson={exportJson}
                onImportJson={importJson}
                onNewProject={() => setIsNewProjectOpen(true)}
                projectName={currentProject.name}
                profileName={currentProject.profile?.name}
                onOpenProfiles={() => openSettings('template')}
            />

            <div className={styles.columns} ref={columnsRef}>

                {/* Lista de blocos — BlockList controla seu próprio padding/scroll interno */}
                <div className={styles.column} style={{
                    width: columnWidths[0] ?? undefined,
                }}>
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
                        onOpenBulkPaste={() => setIsBulkPasteOpen(true)}
                        onOpenSlicer={() => setIsSlicerOpen(true)}
                    />
                </div>

                <div
    className={styles.resizer}
    onMouseDown={(event) =>
        handleResizeStart(0, event)
    }
/>

                {/* Configuração — ainda sem padding/scroll próprio, usa columnPadded */}
                <div className={`${styles.column} ${styles.columnPadded}`}
                style={{
        width: columnWidths[1] ?? undefined,
    }}>
                    {selectedImage && selectedBlock ? (
                        <ImageConfigPanel
                            key={selectedImage.id}
                            image={selectedImage}
                            onChange={(updatedImage) =>
                                handleChangeImage(
                                    selectedBlock.id,
                                    updatedImage
                                )
                            }
                            finalWidth={selectedImageFinalWidth}
                            row={selectedBlock.type === 'group' ? {
                                block: selectedBlock,
                                widths: blockFinalWidths(selectedBlock),
                                targetWidth: selectedBlock.targetWidth,
                                onSelectImage: (imageId) => setSelectedImageId(imageId),
                            } : undefined}
                        />

                    ) : selectedBlock ? (

                        <BlockConfigPanel
                            block={selectedBlock}
                            onChangeBlock={handleChangeBlock}
                            onDeleteBlock={() =>
                                handleDeleteBlock(selectedBlock.id)
                            }
                            onSelectImage={(imageId) => setSelectedImageId(imageId)}
                        />

                    ) : (

                        <p className={styles.emptyState}>
                            Selecione um bloco ou imagem para editar.
                        </p>

                    )}
                </div>

                <div
    className={styles.resizer}
    onMouseDown={(event) =>
        handleResizeStart(1, event)
    }
/>

                {/* HTML / Preview — tabs fixas, conteúdo ocupa o resto e rola por dentro */}
                <div className={styles.column} 
                style={{
        width: columnWidths[2] ?? undefined,
    }}>
                    <div className={styles.tabs}>
                        <button
                            className={tab === 'html' ? styles.activeTab : styles.tab}
                            onClick={() => setTab('html')}
                        >
                            HTML
                        </button>
                        <button
                            className={tab === 'preview' ? styles.activeTab : styles.tab}
                            onClick={() => setTab('preview')}
                        >
                            Preview
                        </button>
                        <button
                            className={tab === 'check' ? styles.activeTab : styles.tab}
                            onClick={() => setTab('check')}
                        >
                            Check
                        </button>
                    </div>

                    <div className={styles.tabContent}>
                        {tab === 'html' && (
                            <HtmlOutput
                                html={html}
                                onChange={handleHtmlEdit}
                                syncError={htmlSyncError}
                            />
                        )}

                        {tab === 'preview' && (
                            <Preview html={previewHtml} />
                        )}

                        {tab === 'check' && (
                            <Check html={html} />
                        )}
                    </div>
                </div>

            </div>

            {isSettingsOpen && (
                <ProjectSettingsModal
                    project={currentProject}
                    onChange={(updatedProject) =>
                        updateCurrentProject(() => updatedProject)
                    }
                    onClose={() => setIsSettingsOpen(false)}
                    initialTab={settingsTab}
                />
            )}

            {isNewProjectOpen && (
                <NewProjectModal
                    currentProfileId={currentProject.profile?.id}
                    onCreate={handleNewProject}
                    onClose={() => setIsNewProjectOpen(false)}
                    onManageProfiles={() => {
                        setIsNewProjectOpen(false)
                        openSettings('template')
                    }}
                />
            )}

            {isBulkPasteOpen && (
                <BulkPasteModal
                    settings={currentProject.settings}
                    existingImageBlocks={
                        currentProject.blocks.filter((block) => block.images).length
                    }
                    emptySlots={listEmptyImageSlots(currentProject.blocks)}
                    onAddBlocks={handleAddBlocks}
                    onFillImages={handleFillImages}
                    onClose={() => setIsBulkPasteOpen(false)}
                />
            )}

            {isSlicerOpen && (
                <SlicerModal
                    settings={currentProject.settings}
                    existingImageBlocks={
                        currentProject.blocks.filter((block) => block.images).length
                    }
                    onCreateBlocks={handleAddBlocks}
                    onClose={() => setIsSlicerOpen(false)}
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