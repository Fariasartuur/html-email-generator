import styles from './Preview.module.css'

import { useState, useRef, useEffect } from 'react'

const Preview = ({ html }) => {

    const iframeRef = useRef(null)

    const [zoom, setZoom] = useState(80)

    const handleZoomOut = () => {
        setZoom((current) =>
            Math.max(20, current - 10)
        )
    }

    const handleZoomIn = () => {
        setZoom((current) =>
            Math.min(200, current + 10)
        )
    }

    const handleReload = () => {
        iframeRef.current?.contentWindow?.location.reload()
    }


    useEffect(() => {
        const iframe = iframeRef.current

        if (!iframe) return


        const applyPreviewBehavior = () => {

            const iframeDocument =
                iframe.contentDocument

            if (!iframeDocument?.body) {
                return
            }


            iframeDocument.body.style.zoom =
                `${zoom}%`


            const handleLinkClick = (event) => {

                const link =
                    event.target.closest('a')

                if (!link) {
                    return
                }

                event.preventDefault()
                event.stopPropagation()
            }


            iframeDocument.addEventListener(
                'click',
                handleLinkClick,
                true
            )


            return () => {
                iframeDocument.removeEventListener(
                    'click',
                    handleLinkClick,
                    true
                )
            }
        }


        let cleanupLinks = null


        const handleLoad = () => {

            cleanupLinks?.()

            cleanupLinks =
                applyPreviewBehavior()
        }


        iframe.addEventListener(
            'load',
            handleLoad
        )


        cleanupLinks =
            applyPreviewBehavior()


        return () => {

            iframe.removeEventListener(
                'load',
                handleLoad
            )

            cleanupLinks?.()
        }

    }, [zoom, html])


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
                        disabled={zoom <= 20}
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

                <iframe
                    ref={iframeRef}
                    className={styles.iframe}
                    srcDoc={html}
                    title="Preview"
                    sandbox="allow-same-origin"
                />

            </div>

        </div>
    )
}

export default Preview