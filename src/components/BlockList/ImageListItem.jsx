import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import Thumb from '../ImagePreview/Thumb'
import styles from './ImageListItem.module.css'

const ImageListItem = ({
    image,
    index,
    isSelected,
    onSelect,
    onRemove,
}) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: image.id,
    })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    const handleRemove = (event) => {
        event.stopPropagation()
        onRemove()
    }

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`${styles.imageItem} ${
                isSelected ? styles.selected : ''
            }`}
            onClick={() => onSelect(image.id)}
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

            <span className={styles.imageNumber}>
                {String(index + 1).padStart(2, '0')}
            </span>

            <Thumb url={image.url} size={24} />

            <span className={styles.imageName}>
                {image.alt ||
                    (image.sliceName && `Fatia ${image.sliceName}${image.url ? '' : ' (sem URL)'}`) ||
                    'Imagem sem nome'}
            </span>

            <button
                type="button"
                className={styles.removeButton}
                onClick={handleRemove}
                title="Remover imagem"
                aria-label={`Remover ${image.alt || 'imagem'}`}
            >
                ×
            </button>
        </div>
    )
}

export default ImageListItem