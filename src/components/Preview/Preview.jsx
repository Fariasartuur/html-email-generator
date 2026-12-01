import styles from './Preview.module.css'

import { useState, useRef, useEffect } from 'react'

import BackdropPicker from '../BackdropPicker/BackdropPicker'
import { useBackdrop } from '../../hooks/useTheme'

// Fundo aplicado atrás do email dentro do iframe. Só afeta a visualização,
// nunca o HTML gerado.
const BACKDROP_CSS = {
    light: '#ffffff',
    dark: '#1a1a1a',
    checker: 'repeating-conic-gradient(#d9d9d9 0% 25%, #ffffff 0% 50%) 0 0 / 16px 16px',
}

const Preview = ({ html }) => {

    const iframeRef = useRef(null)

    const [zoom, setZoom] = useState(80)
    const [backdrop, setBackdrop] = useBackdrop('preview', 'light')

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

            // O email é sempre renderizado em esquema claro, independente
            // do tema da interface; só o fundo de trás muda.
            iframeDocument.documentElement.style.colorScheme = 'light'
            iframeDocument.documentElement.style.background =
                BACKDROP_CSS[backdrop]
            iframeDocument.documentElement.style.minHeight = '100%'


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

    }, [zoom, html, backdrop])


    return (
        <div className={styles.container}>

            <div className={styles.toolbar}>

                <span className={styles.label}>
                    PREVIEW
                </span>

                <div className={styles.controls}>

                    <BackdropPicker
                        value={backdrop}
                        onChange={setBackdrop}
                    />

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
                    style={{ background: BACKDROP_CSS[backdrop], colorScheme: 'light' }}
                    srcDoc={html}
                    title="Preview"
                    sandbox="allow-same-origin"
                />

            </div>

        </div>
    )
}

export default Preview