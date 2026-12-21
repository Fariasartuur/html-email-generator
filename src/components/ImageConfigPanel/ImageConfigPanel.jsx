import { useState } from 'react'
import { getImageDimensions } from '../../services/imageUtils'
import SlicePreview from '../ImagePreview/SlicePreview'
import RowPreview from '../ImagePreview/RowPreview'
import styles from './ImageConfigPanel.module.css'

/**
 * ImageConfigPanel
 *
 * Formulário de edição de uma imagem: URL (com leitura automática de
 * dimensões), alt text, e o link (UTM Global / Custom / Sem link).
 * No fim, o preview da fatia na largura final e, se a imagem fizer parte
 * de um grupo, a linha inteira (clicar numa imagem troca a seleção).
 *
 * @param {number} [finalWidth] largura com que a imagem sai no email
 * @param {{ block, widths, targetWidth, onSelectImage }} [row] contexto do grupo
 */
const ImageConfigPanel = ({ image, onChange, finalWidth, row }) => {
    const [isLoadingDimensions, setIsLoadingDimensions] = useState(false)
    const [dimensionsError, setDimensionsError] = useState(null)

    const handleUrlBlur = async (event) => {
        const url = event.target.value.trim()
        if (!url || url === image.url) return

        setIsLoadingDimensions(true)
        setDimensionsError(null)
        try {
            const { width, height } = await getImageDimensions(url)
            onChange({ ...image, url, originalWidth: width, originalHeight: height })
        } catch (err) {
            setDimensionsError(err.message)
            onChange({ ...image, url })
        } finally {
            setIsLoadingDimensions(false)
        }
    }

    const handleLinkModeChange = (mode) => {
        onChange({ ...image, link: { ...image.link, mode } })
    }

    const handleLinkFieldChange = (field, value) => {
        onChange({ ...image, link: { ...image.link, [field]: value } })
    }

    return (
        <div className={styles.panel}>
            <label className={styles.field}>
                <span>URL da imagem</span>
                <input
                    type="text"
                    defaultValue={image.url}
                    onBlur={handleUrlBlur}
                    placeholder="https://..."
                />
            </label>

            {isLoadingDimensions && <p className={styles.hint}>Lendo dimensões...</p>}
            {dimensionsError && <p className={styles.error}>{dimensionsError}</p>}
            {!isLoadingDimensions && image.originalWidth > 0 && (
                <p className={styles.hint}>
                    Dimensões originais: {image.originalWidth}×{image.originalHeight}px
                </p>
            )}

            <label className={styles.field}>
                <span>Alt</span>
                <input
                    type="text"
                    value={image.alt}
                    onChange={(e) => onChange({ ...image, alt: e.target.value })}
                />
            </label>

            <div className={styles.segmented}>
                <button
                    className={image.link.mode === 'utm-global' ? styles.active : ''}
                    onClick={() => handleLinkModeChange('utm-global')}
                >
                    UTM Global
                </button>
                <button
                    className={image.link.mode === 'custom' ? styles.active : ''}
                    onClick={() => handleLinkModeChange('custom')}
                >
                    Custom
                </button>
                <button
                    className={image.link.mode === 'none' ? styles.active : ''}
                    onClick={() => handleLinkModeChange('none')}
                >
                    Sem link
                </button>
            </div>

            {image.link.mode === 'utm-global' && (
                <>
                    <label className={styles.field}>
                        <span>Path ou URL completa (opcional)</span>
                        <input
                            type="text"
                            value={image.link.path || ''}
                            onChange={(e) => handleLinkFieldChange('path', e.target.value)}
                            placeholder="/produto/exemplo ou https://link-de-reserva..."
                        />
                    </label>
                    <label className={styles.field}>
                        <span>UTM Content</span>
                        <input
                            type="text"
                            value={image.link.utmContent || ''}
                            onChange={(e) => handleLinkFieldChange('utmContent', e.target.value)}
                            placeholder="produto_1"
                        />
                    </label>
                </>
            )}

            {image.link.mode === 'custom' && (
                <label className={styles.field}>
                    <span>URL completa</span>
                    <input
                        type="text"
                        value={image.link.href || ''}
                        onChange={(e) => handleLinkFieldChange('href', e.target.value)}
                        placeholder="https://..."
                    />
                </label>
            )}

            {image.link.mode === 'none' && (
                <p className={styles.hint}>Essa imagem não terá link (href="#").</p>
            )}

            <SlicePreview image={image} finalWidth={finalWidth} />

            {row && row.block.images.length > 1 && (
                <RowPreview
                    block={row.block}
                    widths={row.widths}
                    targetWidth={row.targetWidth}
                    selectedImageId={image.id}
                    onSelectImage={row.onSelectImage}
                    compact
                />
            )}
        </div>
    )
}

export default ImageConfigPanel