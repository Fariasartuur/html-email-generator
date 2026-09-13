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
                />

            </div>
        )
    }


    if (block.type === 'group') {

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


                <label className={styles.field}>

                    <span>
                        Largura da arte original (sourceWidth)
                    </span>

                    <input
                        type="number"
                        value={block.sourceWidth}
                        onChange={(event) =>
                            handleFieldChange(
                                'sourceWidth',
                                Number(event.target.value)
                            )
                        }
                    />

                </label>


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


                <button
                    className={styles.addImageButton}
                    onClick={handleAddImageToGroup}
                >
                    + Adicionar nova imagem ao grupo
                </button>


                <p className={styles.hint}>
                    Clique numa imagem na lista à esquerda
                    para editar o link e o alt dela.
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