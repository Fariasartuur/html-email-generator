import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import ImageList from './ImageList'
import styles from './BlockListItem.module.css'

const BlockListItem = ({
    block,
    isExpanded,
    selectedBlockId,
    selectedImageId,
    onSelectBlock,
    onSelectImage,
    onReorderImages,
}) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: block.id,
    })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    const isSelected = block.id === selectedBlockId

    return (
        <div ref={setNodeRef} style={style} className={styles.blockWrapper}>
            <div
                className={`${styles.blockItem} ${isSelected ? styles.selected : ''}`}
                onClick={() => onSelectBlock(block.id)}
            >
                <span className={styles.dragHandle} {...attributes} {...listeners}>
                    ⠿
                </span>
                <span className={styles.blockLabel}>
                    Block ({block.type === 'group' ? `${block.images.length} imagens` : 'única'})
                </span>
            </div>

            {isExpanded && block.type === 'group' && (
                <div className={styles.imageList}>
                    <ImageList
                        blockId={block.id}
                        images={block.images}
                        selectedImageId={selectedImageId}
                        onSelectImage={onSelectImage}
                        onReorderImages={onReorderImages}
                    />
                </div>
            )}
        </div>
    )
}

export default BlockListItem