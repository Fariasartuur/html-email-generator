import { useState } from 'react'

import BackdropPicker from '../BackdropPicker/BackdropPicker'
import { useBackdrop } from '../../hooks/useTheme'

import styles from './ImagePreview.module.css'

/**
 * Preview de uma fatia no painel de configuração: a imagem na largura em
 * que vai sair no email (limitada à largura do painel), com fundo
 * claro/escuro/xadrez para enxergar transparência.
 */
const SlicePreview = ({ image, finalWidth }) => {
    const [backdrop, setBackdrop] = useBackdrop('slice-preview', 'checker')
    const [failedUrl, setFailedUrl] = useState(null)

    const hasUrl = Boolean(image?.url)
    const failed = hasUrl && failedUrl === image.url
    const name = image?.sliceName || (hasUrl ? image.url.split('/').pop().split('?')[0] : '')
    const ratio =
        image?.originalWidth > 0 && finalWidth > 0 ? finalWidth / image.originalWidth : null

    return (
        <section className={styles.slicePreview} aria-label="Preview da fatia">
            <div className={styles.previewHeader}>
                <span className={styles.previewTitle}>Preview da fatia</span>
                <BackdropPicker value={backdrop} onChange={setBackdrop} />
            </div>

            <div className={`${styles.stage} bg-${backdrop}`}>
                {hasUrl && !failed ? (
                    <img
                        key={image.url}
                        src={image.url}
                        alt=""
                        draggable={false}
                        style={{ width: finalWidth > 0 ? finalWidth : undefined }}
                        onError={() => setFailedUrl(image.url)}
                    />
                ) : (
                    <div className={styles.placeholder}>
                        {failed
                            ? 'Não foi possível carregar a imagem. Confira a URL.'
                            : image?.sliceName
                                ? `Fatia ${image.sliceName}: ainda sem URL`
                                : 'Cole a URL da imagem para ver o preview.'}
                    </div>
                )}
            </div>

            <p className={styles.previewMeta}>
                {image?.originalWidth > 0 ? (
                    <>
                        Original {image.originalWidth}×{image.originalHeight}px
                        {finalWidth > 0 && (
                            <>
                                {' '}→ no email <strong>{finalWidth}px</strong>
                                {ratio && Math.abs(ratio - 1) > 0.001 && ` (${Math.round(ratio * 100)}%)`}
                            </>
                        )}
                    </>
                ) : (
                    'Dimensões ainda não lidas'
                )}
                {name && <span className={styles.previewName} title={name}>{name}</span>}
            </p>
        </section>
    )
}

export default SlicePreview
