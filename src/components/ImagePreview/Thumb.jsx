import { useState } from 'react'

import styles from './ImagePreview.module.css'

/**
 * Miniatura quadrada de uma imagem (lista de blocos). Mostra um ícone quando
 * a imagem ainda não tem URL ou não carregou.
 */
const Thumb = ({ url, size = 28, fallback = '🖼️' }) => {
    const [failedUrl, setFailedUrl] = useState(null)
    const failed = failedUrl === url

    return (
        <span
            className={`${styles.thumb} bg-checker`}
            style={{ width: size, height: size }}
            aria-hidden="true"
        >
            {url && !failed ? (
                <img
                    src={url}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    onError={() => setFailedUrl(url)}
                />
            ) : (
                <span className={styles.thumbFallback}>{fallback}</span>
            )}
        </span>
    )
}

export default Thumb
