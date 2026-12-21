import { useState } from 'react'

import BackdropPicker from '../BackdropPicker/BackdropPicker'
import { useBackdrop } from '../../hooks/useTheme'

import styles from './ImagePreview.module.css'

/**
 * Preview de uma linha do email (bloco de grupo): as imagens lado a lado
 * com as larguras finais. Clicar numa imagem abre a configuração dela.
 */
const RowPreview = ({ block, widths, targetWidth, selectedImageId, onSelectImage, compact = false }) => {
    const [backdrop, setBackdrop] = useBackdrop('slice-preview', 'checker')
    const [failed, setFailed] = useState({})

    const images = block?.images ?? []
    if (images.length === 0) return null

    const total = widths.reduce((acc, w) => acc + w, 0)
    const fits = total === targetWidth

    return (
        <section className={styles.rowPreview} aria-label="Preview da linha">
            <div className={styles.previewHeader}>
                <span className={styles.previewTitle}>
                    {compact ? 'Na linha do email' : 'Preview da linha'}
                </span>
                {!compact && <BackdropPicker value={backdrop} onChange={setBackdrop} />}
            </div>

            <div className={`${styles.stage} bg-${backdrop}`}>
                <div className={styles.row} style={{ width: targetWidth }}>
                    {images.map((image, index) => {
                        const width = widths[index] || 0
                        const isSelected = image.id === selectedImageId
                        const ok = image.url && failed[image.id] !== image.url
                        return (
                            <button
                                key={image.id}
                                type="button"
                                className={`${styles.cell} ${isSelected ? styles.cellSelected : ''}`}
                                style={{ width }}
                                onClick={() => onSelectImage?.(image.id)}
                                title={`Imagem ${String(index + 1).padStart(2, '0')} · ${width}px — clique para editar`}
                            >
                                {ok ? (
                                    <img
                                        src={image.url}
                                        alt=""
                                        draggable={false}
                                        onError={() => setFailed((prev) => ({ ...prev, [image.id]: image.url }))}
                                    />
                                ) : (
                                    <span className={styles.cellEmpty}>
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                )}
                                <span className={styles.cellLabel}>{width}px</span>
                            </button>
                        )
                    })}
                </div>
            </div>

            <p className={fits ? styles.previewMeta : styles.previewWarning}>
                {widths.join(' + ')} = {total}px
                {fits ? ` (fecha os ${targetWidth}px)` : ` — a linha deveria somar ${targetWidth}px`}
            </p>
        </section>
    )
}

export default RowPreview
