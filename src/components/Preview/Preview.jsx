import styles from './Preview.module.css';
import { useState, useRef } from 'react';

const Preview = ({ html }) => {
    const iframeRef = useRef(null);

    const [zoom, setZoom] = useState(100);

    const handleZoomOut = () => {
        setZoom((current) => Math.max(20, current - 10))
    }

    const handleZoomIn = () => {
        setZoom((current) => Math.min(200, current + 10))
    }

    const handleReload = () => {
        iframeRef.current?.contentWindow?.location.reload()
    }

    return (
        <div className={styles.container}>
            <div className={styles.toolbar}>
                <span className={styles.label}>
                    PREVIEW
                </span>

                <div className={styles.controls}>

                    <button
                        className={styles.button}
                        onClick={handleZoomOut}
                        disabled={zoom <= 25}
                    >
                        −
                    </button>

                    <span className={styles.zoom}>
                        {zoom}%
                    </span>

                    <button
                        className={styles.button}
                        onClick={handleZoomIn}
                        disabled={zoom >= 200}
                    >
                        +
                    </button>

                    <button
                        className={styles.reloadButton}
                        onClick={handleReload}
                    >
                        ↻
                    </button>

                </div>
            </div>

            <div className={styles.preview}>

                <div
                    className={styles.iframeWrapper}
                    style={{
                        transform: `scale(${zoom / 100})`,
                    }}
                >
                    <iframe
                        ref={iframeRef}
                        className={styles.iframe}
                        srcDoc={html}
                        title="Preview"
                        sandbox="allow-same-origin"
                    />
                </div>

            </div>
        </div>
    )
}

export default Preview