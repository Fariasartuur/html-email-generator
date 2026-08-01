import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import styles from './ImageListItem.module.css'

const ImageListItem = ({ image, isSelected, onSelect }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: image.id,
    })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`${styles.imageItem} ${isSelected ? styles.selected : ''}`}
            onClick={() => onSelect(image.id)}
        >
            <span className={styles.dragHandle} {...attributes} {...listeners}>
                ⠿
            </span>
            <span className={styles.imageName}>{image.alt || 'Sem alt'}</span>
        </div>
    )
}

export default ImageListItem