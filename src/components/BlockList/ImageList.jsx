import { DndContext, closestCenter } from '@dnd-kit/core'
import {
    SortableContext,
    verticalListSortingStrategy,
    arrayMove,
} from '@dnd-kit/sortable'

import ImageListItem from './ImageListItem'

const ImageList = ({
    blockId,
    images,
    selectedImageId,
    onSelectImage,
    onReorderImages,
    onRemoveImage,
}) => {
    const handleDragEnd = (event) => {
        const { active, over } = event

        if (!over || active.id === over.id) {
            return
        }

        const oldIndex = images.findIndex(
            (img) => img.id === active.id
        )

        const newIndex = images.findIndex(
            (img) => img.id === over.id
        )

        if (oldIndex === -1 || newIndex === -1) {
            return
        }

        const reordered = arrayMove(
            images,
            oldIndex,
            newIndex
        )

        onReorderImages(blockId, reordered)
    }

    return (
        <DndContext
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
        >
            <SortableContext
                items={images.map((img) => img.id)}
                strategy={verticalListSortingStrategy}
            >
                {images.map((image, index) => (
                    <ImageListItem
                        key={image.id}
                        image={image}
                        index={index}
                        isSelected={image.id === selectedImageId}
                        onSelect={(imageId) =>
                            onSelectImage(blockId, imageId)
                        }
                        onRemove={() =>
                            onRemoveImage(blockId, image.id)
                        }
                    />
                ))}
            </SortableContext>
        </DndContext>
    )
}

export default ImageList