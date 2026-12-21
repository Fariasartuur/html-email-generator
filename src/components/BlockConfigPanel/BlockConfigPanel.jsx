import { blockFinalWidths, calculateBlockWidths } from '../../utils/rounding'
import RowPreview from '../ImagePreview/RowPreview'
import ImageConfigPanel from '../ImageConfigPanel/ImageConfigPanel'
import AmpConfigPanel from '../AmpConfigPanel/AmpConfigPanel'
import RawHtmlConfigPanel from '../RawHtmlConfigPanel/RawHtmlConfigPanel'

import styles from './BlockConfigPanel.module.css'


function makeEmptyImage() {
    return {
        id: crypto.randomUUID(),

        url: '',

        originalWidth: 0,
        originalHeight: 0,

        calculatedWidth: 0,

        alt: '',

        link: {
            mode: 'none',
            path: '',
            href: '',
            utmContent: '',
        },
    }
}


/**
 * BlockConfigPanel
 *
 * - "single": configura diretamente uma imagem.
 * - "group": configura largura e permite adicionar imagens.
 * - "amp": permite editar AMPscript.
 * - "raw-html": permite editar HTML personalizado.
 */
const BlockConfigPanel = ({
    block,
    onChangeBlock,
    onDeleteBlock,
    onSelectImage,
}) => {

    const handleFieldChange = (field, value) => {
        onChangeBlock({
            ...block,
            [field]: value,
        })
    }


    const handleAddImageToGroup = () => {
        onChangeBlock({
            ...block,

            images: [
                ...block.images,
                makeEmptyImage(),
            ],
        })
    }


    if (block.type === 'single') {

        const image =
            block.images[0] ||
            makeEmptyImage()


        const handleSingleImageChange = (updatedImage) => {
            onChangeBlock({
                ...block,

                images: [
                    updatedImage,
                ],
            })
        }


        return (
            <div className={styles.panel}>

                <div className={styles.blockHeader}>

                    <span>
                        Bloco único
                    </span>

                    <button
                        className={styles.deleteButton}
                        onClick={onDeleteBlock}
                    >
                        Apagar bloco
                    </button>

                </div>


                <ImageConfigPanel
                    image={image}
                    onChange={handleSingleImageChange}
                    finalWidth={blockFinalWidths({ ...block, images: [image] })[0]}
                />

            </div>
        )
    }


    if (block.type === 'group') {

        const originalsSum = block.images.reduce(
            (acc, image) => acc + (image.originalWidth || 0),
            0
        )

        const isAutoSource = block.sourceWidth == null

        const { widths: finalWidths } = calculateBlockWidths(
            block.images.map((image) => image.originalWidth || 0),
            block.sourceWidth,
            block.targetWidth
        )

        return (
            <div className={styles.panel}>

                <div className={styles.blockHeader}>

                    <span>
                        Bloco de grupo ({block.images.length} imagens)
                    </span>

                    <button
                        className={styles.deleteButton}
                        onClick={onDeleteBlock}
                    >
                        Apagar bloco
                    </button>

                </div>


                <div className={styles.field}>

                    <span>
                        Largura da arte original (sourceWidth)
                    </span>

                    <label className={styles.checkbox}>
                        <input
                            type="checkbox"
                            checked={isAutoSource}
                            onChange={(event) =>
                                handleFieldChange(
                                    'sourceWidth',
                                    event.target.checked
                                        ? null
                                        : (originalsSum || block.targetWidth)
                                )
                            }
                        />
                        Automático (soma das imagens: {originalsSum || '—'} px)
                    </label>

                    {!isAutoSource && (
                        <input
                            type="number"
                            value={block.sourceWidth ?? ''}
                            onChange={(event) =>
                                handleFieldChange(
                                    'sourceWidth',
                                    event.target.value === ''
                                        ? null
                                        : Number(event.target.value)
                                )
                            }
                        />
                    )}

                </div>


                <label className={styles.field}>

                    <span>
                        Largura final do bloco (targetWidth)
                    </span>

                    <input
                        type="number"
                        value={block.targetWidth}
                        onChange={(event) =>
                            handleFieldChange(
                                'targetWidth',
                                Number(event.target.value)
                            )
                        }
                    />

                </label>


                {finalWidths.length > 0 && (
                    <RowPreview
                        block={block}
                        widths={finalWidths}
                        targetWidth={block.targetWidth}
                        onSelectImage={onSelectImage}
                    />
                )}


                <button
                    className={styles.addImageButton}
                    onClick={handleAddImageToGroup}
                >
                    + Adicionar nova imagem ao grupo
                </button>


                <p className={styles.hint}>
                    Clique numa imagem no preview da linha (ou na
                    lista à esquerda) para editar o link e o alt dela.
                </p>

            </div>
        )
    }


    if (block.type === 'amp') {

        return (
            <div className={styles.panel}>

                <div className={styles.blockHeader}>

                    <span>
                        AMPscript
                    </span>

                    <button
                        className={styles.deleteButton}
                        onClick={onDeleteBlock}
                    >
                        Apagar bloco
                    </button>

                </div>


                <AmpConfigPanel
                    block={block}
                    onChangeBlock={onChangeBlock}
                />

            </div>
        )
    }


    if (block.type === 'raw-html') {

        return (
            <div className={styles.panel}>

                <div className={styles.blockHeader}>

                    <span>
                        HTML personalizado
                    </span>

                    <button
                        className={styles.deleteButton}
                        onClick={onDeleteBlock}
                    >
                        Apagar bloco
                    </button>

                </div>


                <RawHtmlConfigPanel
                    block={block}
                    onChangeBlock={onChangeBlock}
                />

            </div>
        )
    }


    return null
}


export default BlockConfigPanel