import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import ImageListItem from './ImageListItem'

/**
 * ImageList
 *
 * Lista sortable das imagens de um bloco tipo "group". Cada instância desse
 * componente tem seu próprio DndContext, isolado do DndContext dos blocks —
 * por isso o drag-and-drop de imagens nunca "escapa" para outro bloco.
 */
const ImageList = ({ blockId, images, selectedImageId, onSelectImage, onReorderImages }) => {
    const handleDragEnd = (event) => {
        const { active, over } = event
        if (!over || active.id === over.id) return

        const oldIndex = images.findIndex((img) => img.id === active.id)
        const newIndex = images.findIndex((img) => img.id === over.id)
        const reordered = arrayMove(images, oldIndex, newIndex)
        onReorderImages(blockId, reordered)
    }

    return (
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={images.map((img) => img.id)} strategy={verticalListSortingStrategy}>
                {images.map((image) => (
                    <ImageListItem
                        key={image.id}
                        image={image}
                        isSelected={image.id === selectedImageId}
                        onSelect={(imageId) => onSelectImage(blockId, imageId)}
                    />
                ))}
            </SortableContext>
        </DndContext>
    )
}

export default ImageList