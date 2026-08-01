import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import BlockListItem from './BlockListItem'
import styles from './BlockList.module.css'

/**
 * BlockList
 *
 * Lista sortable dos blocks do projeto (nível 1). Cada block, se for do tipo
 * "group", expande inline mostrando suas imagens (nível 2, com seu próprio
 * DndContext isolado dentro de ImageList) quando selecionado.
 */
const BlockList = ({
    blocks,
    selectedBlockId,
    selectedImageId,
    onSelectBlock,
    onSelectImage,
    onReorderBlocks,
    onReorderImages,
    onAddBlock,
}) => {
    const handleDragEnd = (event) => {
        const { active, over } = event
        if (!over || active.id === over.id) return

        const oldIndex = blocks.findIndex((b) => b.id === active.id)
        const newIndex = blocks.findIndex((b) => b.id === over.id)
        onReorderBlocks(arrayMove(blocks, oldIndex, newIndex))
    }

    return (
        <div className={styles.blockList}>
            <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                    {blocks.map((block) => (
                        <BlockListItem
                            key={block.id}
                            block={block}
                            isExpanded={block.id === selectedBlockId}
                            selectedBlockId={selectedBlockId}
                            selectedImageId={selectedImageId}
                            onSelectBlock={onSelectBlock}
                            onSelectImage={onSelectImage}
                            onReorderImages={onReorderImages}
                        />
                    ))}
                </SortableContext>
            </DndContext>

            <div className={styles.addBlockButtons}>
                <button className={styles.addBlockButton} onClick={() => onAddBlock('single')}>
                    + Add single
                </button>
                <button className={styles.addBlockButton} onClick={() => onAddBlock('group')}>
                    + Add group
                </button>
            </div>
        </div>
    )
}

export default BlockList