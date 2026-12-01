import {
    DndContext,
    closestCenter,
} from '@dnd-kit/core'

import {
    SortableContext,
    verticalListSortingStrategy,
    arrayMove,
} from '@dnd-kit/sortable'

import BlockListItem from './BlockListItem'

import styles from './BlockList.module.css'

const BLOCK_TYPES = {
    single: {
        label: 'Imagem',
        description: 'Um único banner ou imagem',
        icon: '🖼️',
    },

    group: {
        label: 'Grupo de imagens',
        description: 'Duas ou mais imagens lado a lado',
        icon: '▦',
    },

    amp: {
        label: 'AMPscript',
        description: 'Código AMPscript do Salesforce',
        icon: '%%',
    },

    'raw-html': {
        label: 'HTML',
        description: 'Bloco de HTML personalizado',
        icon: '</>',
    },
}

const BlockList = ({
    blocks,
    selectedBlockId,
    selectedImageId,
    onSelectBlock,
    onSelectImage,
    onReorderBlocks,
    onReorderImages,
    onRemoveImage,
    onAddBlock,
    onOpenBulkPaste,
    onOpenSlicer,
}) => {
    const handleDragEnd = (event) => {
        const { active, over } = event

        if (!over || active.id === over.id) {
            return
        }

        const oldIndex = blocks.findIndex(
            (block) => block.id === active.id
        )

        const newIndex = blocks.findIndex(
            (block) => block.id === over.id
        )

        if (oldIndex === -1 || newIndex === -1) {
            return
        }

        onReorderBlocks(
            arrayMove(blocks, oldIndex, newIndex)
        )
    }

    return (
        <div className={styles.blockList}>

            <div className={styles.header}>
                <div>
                    <h2 className={styles.title}>
                        Estrutura do e-mail
                    </h2>

                    <p className={styles.description}>
                        Organize os blocos que formam seu e-mail.
                    </p>
                </div>

                <span className={styles.blockCount}>
                    {blocks.length}
                </span>
            </div>

            <div className={styles.scrollArea}>
                {blocks.length === 0 ? (
                    <div className={styles.emptyState}>
                        <div className={styles.emptyIcon}>
                            ✨
                        </div>

                        <strong>
                            Seu e-mail está vazio
                        </strong>

                        <p>
                            Comece adicionando uma imagem ou um
                            grupo de imagens.
                        </p>
                    </div>
                ) : (
                    <DndContext
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                    >
                        <SortableContext
                            items={blocks.map((block) => block.id)}
                            strategy={verticalListSortingStrategy}
                        >
                            <div className={styles.items}>
                                {blocks.map((block, index) => (
                                    <BlockListItem
                                        key={block.id}
                                        block={block}
                                        index={index}
                                        isExpanded={block.id === selectedBlockId}
                                        selectedBlockId={selectedBlockId}
                                        selectedImageId={selectedImageId}
                                        onSelectBlock={onSelectBlock}
                                        onSelectImage={onSelectImage}
                                        onReorderImages={onReorderImages}
                                        onRemoveImage={onRemoveImage}
                                    />
                                ))}
                            </div>
                        </SortableContext>
                    </DndContext>
                )}
            </div>

            <div className={styles.addSection}>

                <span className={styles.addLabel}>
                    Adicionar bloco
                </span>

                <div className={styles.addBlockButtons}>

                    {Object.entries(BLOCK_TYPES).map(
                        ([type, config]) => (
                            <button
                                key={type}
                                className={styles.addBlockButton}
                                onClick={() => onAddBlock(type)}
                            >
                                <span className={styles.buttonIcon}>
                                    {config.icon}
                                </span>

                                <span className={styles.buttonContent}>
                                    <strong>
                                        {config.label}
                                    </strong>

                                    <small>
                                        {config.description}
                                    </small>
                                </span>
                            </button>
                        )
                    )}

                </div>

                <div className={styles.automationButtons}>
                    <button
                        className={styles.bulkPasteButton}
                        onClick={onOpenSlicer}
                        title="Cortar uma arte inteira em fatias PNG"
                    >
                        ✂️ Fatiar arte
                    </button>

                    <button
                        className={styles.bulkPasteButton}
                        onClick={onOpenBulkPaste}
                    >
                        📋 Colar URLs
                    </button>
                </div>

            </div>

        </div>
    )
}

export default BlockList