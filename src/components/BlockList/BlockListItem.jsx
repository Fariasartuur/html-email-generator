import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import ImageList from './ImageList'

import Thumb from '../ImagePreview/Thumb'
import styles from './BlockListItem.module.css'

const BLOCK_INFO = {
    single: {
        icon: '🖼️',
        label: 'Imagem',
    },

    group: {
        icon: '▦',
        label: 'Grupo de imagens',
    },

    amp: {
        icon: '%%',
        label: 'AMPscript',
    },

    'raw-html': {
        icon: '</>',
        label: 'HTML',
    },
}

const BlockListItem = ({
    block,
    index,
    isExpanded,
    selectedBlockId,
    selectedImageId,
    onSelectBlock,
    onSelectImage,
    onReorderImages,
    onRemoveImage,
}) => {

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: block.id,
    })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    const isSelected = block.id === selectedBlockId

    const info = BLOCK_INFO[block.type] || {
        icon: '?',
        label: 'Bloco',
    }

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={styles.blockWrapper}
        >

            <div
                className={`${styles.blockItem} ${
                    isSelected ? styles.selected : ''
                }`}
                onClick={() => onSelectBlock(block.id)}
            >

                <span
                    className={styles.dragHandle}
                    {...attributes}
                    {...listeners}
                    title="Arraste para alterar a ordem"
                    onClick={(event) => event.stopPropagation()}
                >
                    ⋮⋮
                </span>

                <span className={styles.blockNumber}>
                    {String(index + 1).padStart(2, '0')}
                </span>

                {block.type === 'single' ? (
                    <Thumb url={block.images?.[0]?.url} size={30} fallback={info.icon} />
                ) : (
                    <span className={styles.blockIcon}>
                        {info.icon}
                    </span>
                )}

                <span className={styles.blockLabel}>
                    {info.label}
                </span>

                {block.type === 'group' && (
                    <>
                        <span className={styles.imageCount}>
                            {block.images.length}{' '}
                            {block.images.length === 1
                                ? 'imagem'
                                : 'imagens'}
                        </span>

                        <span
                            className={`${styles.expandIcon} ${
                                isExpanded ? styles.expanded : ''
                            }`}
                        >
                            ›
                        </span>
                    </>
                )}

            </div>

            {isExpanded && block.type === 'group' && (

                <div className={styles.imageList}>

                    <ImageList
                        blockId={block.id}
                        images={block.images}
                        selectedImageId={selectedImageId}
                        onSelectImage={onSelectImage}
                        onReorderImages={onReorderImages}
                        onRemoveImage={onRemoveImage}
                    />

                </div>

            )}

        </div>
    )
}

export default BlockListItem