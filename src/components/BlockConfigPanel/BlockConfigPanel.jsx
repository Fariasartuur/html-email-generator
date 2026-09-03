import ImageConfigPanel from '../ImageConfigPanel/ImageConfigPanel'
import styles from './BlockConfigPanel.module.css'

function makeEmptyImage() {
    return {
        id: crypto.randomUUID(),
        url: '',
        originalWidth: 0,
        originalHeight: 0,
        calculatedWidth: 0,
        alt: '',
        link: { mode: 'none', path: '', href: '', utmContent: '' },
    }
}

/**
 * BlockConfigPanel
 *
 * - Bloco "single": mostra direto o ImageConfigPanel da única imagem (cria uma
 *   automaticamente se ainda não existir).
 * - Bloco "group": mostra os campos sourceWidth/targetWidth do bloco e um
 *   botão para adicionar novas imagens ao grupo. A edição de cada imagem em
 *   si acontece ao selecioná-la na lista (ver EditorPage).
 */
const BlockConfigPanel = ({ block, onChangeBlock, onDeleteBlock }) => {
    const handleFieldChange = (field, value) => {
        onChangeBlock({ ...block, [field]: value })
    }

    const handleAddImageToGroup = () => {
        onChangeBlock({ ...block, images: [...block.images, makeEmptyImage()] })
    }

    if (block.type === 'single') {
        const image = block.images[0] || makeEmptyImage()

        const handleSingleImageChange = (updatedImage) => {
            onChangeBlock({ ...block, images: [updatedImage] })
        }

        return (
            <div className={styles.panel}>
                <div className={styles.blockHeader}>
                    <span>Bloco único</span>
                    <button className={styles.deleteButton} onClick={onDeleteBlock}>
                        Apagar bloco
                    </button>
                </div>
                <ImageConfigPanel image={image} onChange={handleSingleImageChange} />
            </div>
        )
    }

    // type === "group"
    return (
        <div className={styles.panel}>
            <div className={styles.blockHeader}>
                <span>Bloco de grupo ({block.images.length} imagens)</span>
                <button className={styles.deleteButton} onClick={onDeleteBlock}>
                    Apagar bloco
                </button>
            </div>

            <label className={styles.field}>
                <span>Largura da arte original (sourceWidth)</span>
                <input
                    type="number"
                    value={block.sourceWidth}
                    onChange={(e) => handleFieldChange('sourceWidth', Number(e.target.value))}
                />
            </label>

            <label className={styles.field}>
                <span>Largura final do bloco (targetWidth)</span>
                <input
                    type="number"
                    value={block.targetWidth}
                    onChange={(e) => handleFieldChange('targetWidth', Number(e.target.value))}
                />
            </label>

            <button className={styles.addImageButton} onClick={handleAddImageToGroup}>
                + Adicionar nova imagem ao grupo
            </button>

            <p className={styles.hint}>
                Clique numa imagem na lista à esquerda para editar o link e o alt dela.
            </p>
        </div>
    )
}

export default BlockConfigPanel