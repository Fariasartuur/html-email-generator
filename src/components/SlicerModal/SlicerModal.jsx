import { useEffect, useMemo, useRef, useState } from 'react'
import JSZip from 'jszip'

import {
    buildSlices,
    detectUniformCuts,
    sliceFileBase,
    slicesToBlocks,
} from '../../services/slicer'
import { filenameSlug } from '../../services/autoLayout'
import { useBackdrop } from '../../hooks/useTheme'
import BackdropPicker from '../BackdropPicker/BackdropPicker'

import styles from './SlicerModal.module.css'

const ZOOMS = [
    { id: 'fit', label: 'Ajustar' },
    { id: 0.25, label: '25%' },
    { id: 0.5, label: '50%' },
    { id: 1, label: '100%' },
]

function formatKb(bytes) {
    return bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
        : `${Math.round(bytes / 1024)} KB`
}

function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar PNG.'))),
            'image/png'
        )
    })
}

/**
 * SlicerModal
 *
 * Fatiador de arte: carrega um PNG/JPG, o usuário define cortes horizontais
 * (faixas) e verticais (colunas dentro de uma faixa), e o app exporta as
 * fatias em PNG num ZIP e/ou cria os blocos no projeto (sem URL ainda — as
 * URLs são preenchidas depois do upload no SFMC, pelo "Colar URLs").
 */
const SlicerModal = ({ settings, existingImageBlocks, onCreateBlocks, onClose }) => {
    const [art, setArt] = useState(null) // { name, url, width, height, imageData }
    const [hCuts, setHCuts] = useState([])
    const [vCuts, setVCuts] = useState([]) // { x, y }
    const [tool, setTool] = useState('h')
    const [zoom, setZoom] = useState('fit')
    const [hover, setHover] = useState(null) // { x, y } em px da arte
    const [minRun, setMinRun] = useState(16)
    const [prefix, setPrefix] = useState('')
    const [sizes, setSizes] = useState(null) // nome -> bytes
    const [isExporting, setIsExporting] = useState(false)
    const [error, setError] = useState(null)
    const [isDragOver, setIsDragOver] = useState(false)
    const [backdrop, setBackdrop] = useBackdrop('slicer', 'checker')

    const viewportRef = useRef(null)
    const stageRef = useRef(null)
    const dragRef = useRef(null)
    const [viewportWidth, setViewportWidth] = useState(800)

    useEffect(() => {
        const el = viewportRef.current
        if (!el) return undefined
        const observer = new ResizeObserver(([entry]) => setViewportWidth(entry.contentRect.width))
        observer.observe(el)
        return () => observer.disconnect()
    }, [art])

    useEffect(() => () => art && URL.revokeObjectURL(art.url), [art])

    const scale = useMemo(() => {
        if (!art) return 1
        if (zoom === 'fit') return Math.min(1, (viewportWidth - 32) / art.width)
        return zoom
    }, [art, zoom, viewportWidth])

    const bands = useMemo(
        () => (art ? buildSlices({ width: art.width, height: art.height, hCuts, vCuts }) : []),
        [art, hCuts, vCuts]
    )

    const loadFile = (file) => {
        setError(null)
        if (!file) return
        if (!/^image\/(png|jpeg)$/.test(file.type)) {
            setError('Use um arquivo PNG ou JPG.')
            return
        }

        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => {
            const canvas = document.createElement('canvas')
            canvas.width = img.naturalWidth
            canvas.height = img.naturalHeight
            const ctx = canvas.getContext('2d')
            ctx.drawImage(img, 0, 0)
            setArt({
                name: file.name,
                url,
                image: img,
                width: img.naturalWidth,
                height: img.naturalHeight,
                imageData: ctx.getImageData(0, 0, canvas.width, canvas.height),
            })
            setHCuts([])
            setVCuts([])
            setSizes(null)
            setPrefix(filenameSlug(file.name))
        }
        img.onerror = () => setError('Não foi possível abrir essa imagem.')
        img.src = url
    }

    // --- coordenadas -------------------------------------------------------

    const toArtCoords = (event) => {
        const rect = stageRef.current.getBoundingClientRect()
        return {
            x: Math.round(Math.min(art.width, Math.max(0, (event.clientX - rect.left) / scale))),
            y: Math.round(Math.min(art.height, Math.max(0, (event.clientY - rect.top) / scale))),
        }
    }

    const bandAt = (y) => bands.find((band) => y >= band.y && y < band.y + band.height)

    // --- interação ---------------------------------------------------------

    const handleStageClick = (event) => {
        if (dragRef.current?.moved) return
        const { x, y } = toArtCoords(event)
        setSizes(null)
        if (tool === 'h') {
            setHCuts((cuts) => [...cuts, y])
        } else {
            setVCuts((cuts) => [...cuts, { x, y }])
        }
    }

    const startDrag = (event, kind, index) => {
        event.stopPropagation()
        event.preventDefault()
        dragRef.current = { kind, index, moved: false }

        const handleMove = (moveEvent) => {
            const { x, y } = toArtCoords(moveEvent)
            dragRef.current.moved = true
            if (kind === 'h') {
                setHCuts((cuts) => cuts.map((c, i) => (i === index ? y : c)))
            } else {
                setVCuts((cuts) => cuts.map((c, i) => (i === index ? { ...c, x } : c)))
            }
        }

        const handleUp = () => {
            window.removeEventListener('pointermove', handleMove)
            window.removeEventListener('pointerup', handleUp)
            setSizes(null)
            // deixa o click que vem logo depois do pointerup ser ignorado
            setTimeout(() => {
                dragRef.current = null
            }, 0)
        }

        window.addEventListener('pointermove', handleMove)
        window.addEventListener('pointerup', handleUp)
    }

    const removeCut = (event, kind, index) => {
        event.stopPropagation()
        setSizes(null)
        if (kind === 'h') setHCuts((cuts) => cuts.filter((_, i) => i !== index))
        else setVCuts((cuts) => cuts.filter((_, i) => i !== index))
    }

    // --- sugestões ---------------------------------------------------------

    const suggestHorizontal = () => {
        setHCuts(detectUniformCuts(art.imageData, 'y', { minRun }))
        setVCuts([])
        setSizes(null)
    }

    const suggestVertical = () => {
        const suggested = bands.flatMap((band) =>
            detectUniformCuts(art.imageData, 'x', {
                crossStart: band.y,
                crossEnd: band.y + band.height,
                minRun,
            }).map((x) => ({ x, y: band.y + Math.floor(band.height / 2) }))
        )
        setVCuts(suggested)
        setSizes(null)
    }

    const clearCuts = () => {
        setHCuts([])
        setVCuts([])
        setSizes(null)
    }

    // --- exportação --------------------------------------------------------

    const renderSlices = async () => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        const files = []

        for (const band of bands) {
            for (const column of band.columns) {
                canvas.width = column.width
                canvas.height = band.height
                ctx.clearRect(0, 0, canvas.width, canvas.height)
                ctx.drawImage(
                    art.image,
                    column.x, band.y, column.width, band.height,
                    0, 0, column.width, band.height
                )
                files.push({
                    name: `${sliceFileBase(prefix, column.name)}.png`,
                    blob: await canvasToPngBlob(canvas),
                })
            }
        }
        return files
    }

    const handleDownloadZip = async () => {
        setIsExporting(true)
        setError(null)
        try {
            const files = await renderSlices()
            const zip = new JSZip()
            files.forEach((file) => zip.file(file.name, file.blob))
            const blob = await zip.generateAsync({ type: 'blob' })

            const link = document.createElement('a')
            link.href = URL.createObjectURL(blob)
            link.download = `${prefix || 'fatias'}.zip`
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            setTimeout(() => URL.revokeObjectURL(link.href), 1000)

            setSizes(Object.fromEntries(files.map((file) => [file.name, file.blob.size])))
        } catch (err) {
            setError(err.message || 'Erro ao gerar o ZIP.')
        } finally {
            setIsExporting(false)
        }
    }

    const handleCreateBlocks = () => {
        onCreateBlocks(
            slicesToBlocks(bands, {
                prefix,
                defaultWidth: settings.defaultWidth,
                linkMode: settings.baseUrl ? 'utm-global' : 'none',
                utmContentPattern: settings.utmContentPattern || 'filename',
                firstBlockNumber: existingImageBlocks + 1,
            })
        )
        onClose()
    }

    const sliceCount = bands.reduce((acc, band) => acc + band.columns.length, 0)
    const totalSize = sizes ? Object.values(sizes).reduce((a, b) => a + b, 0) : 0

    // --- render ------------------------------------------------------------

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <div className={styles.header}>
                    <h2>Fatiar arte</h2>
                    <button className={styles.closeButton} onClick={onClose} aria-label="Fechar">
                        ×
                    </button>
                </div>

                {!art ? (
                    <label
                        className={`${styles.dropzone} ${isDragOver ? styles.dragOver : ''}`}
                        onDragOver={(e) => {
                            e.preventDefault()
                            setIsDragOver(true)
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(e) => {
                            e.preventDefault()
                            setIsDragOver(false)
                            loadFile(e.dataTransfer.files?.[0])
                        }}
                    >
                        <input
                            type="file"
                            accept="image/png,image/jpeg"
                            onChange={(e) => loadFile(e.target.files?.[0])}
                        />
                        <strong>Arraste a arte aqui ou clique para escolher</strong>
                        <span>PNG ou JPG, na resolução original. As fatias saem em PNG.</span>
                        {error && <span className={styles.error}>{error}</span>}
                    </label>
                ) : (
                    <div className={styles.workspace}>
                        <div className={styles.viewer}>
                            <div className={styles.toolbar}>
                                <div className={styles.segmented}>
                                    <button
                                        className={tool === 'h' ? styles.active : ''}
                                        onClick={() => setTool('h')}
                                        title="Clique na arte para criar uma faixa"
                                    >
                                        ― Corte horizontal
                                    </button>
                                    <button
                                        className={tool === 'v' ? styles.active : ''}
                                        onClick={() => setTool('v')}
                                        title="Clique dentro de uma faixa para dividi-la em colunas"
                                    >
                                        | Corte vertical
                                    </button>
                                </div>

                                <div className={styles.segmented}>
                                    {ZOOMS.map((z) => (
                                        <button
                                            key={z.id}
                                            className={zoom === z.id ? styles.active : ''}
                                            onClick={() => setZoom(z.id)}
                                        >
                                            {z.label}
                                        </button>
                                    ))}
                                </div>

                                <BackdropPicker value={backdrop} onChange={setBackdrop} />

                                <span className={styles.coords}>
                                    {art.width}×{art.height}px
                                    {hover && ` · x ${hover.x}, y ${hover.y}`}
                                </span>
                            </div>

                            <div className={styles.viewport} ref={viewportRef}>
                                <div
                                    ref={stageRef}
                                    className={`${styles.stage} ${tool === 'h' ? styles.toolH : styles.toolV} bg-${backdrop}`}
                                    style={{ width: art.width * scale, height: art.height * scale }}
                                    onClick={handleStageClick}
                                    onPointerMove={(e) => setHover(toArtCoords(e))}
                                    onPointerLeave={() => setHover(null)}
                                >
                                    <img src={art.url} alt="" draggable={false} />

                                    {/* guia que acompanha o mouse */}
                                    {hover && tool === 'h' && (
                                        <div className={styles.guideH} style={{ top: hover.y * scale }} />
                                    )}
                                    {hover && tool === 'v' && bandAt(hover.y) && (
                                        <div
                                            className={styles.guideV}
                                            style={{
                                                left: hover.x * scale,
                                                top: bandAt(hover.y).y * scale,
                                                height: bandAt(hover.y).height * scale,
                                            }}
                                        />
                                    )}

                                    {/* rótulos das fatias */}
                                    {bands.flatMap((band) =>
                                        band.columns.map((column) => (
                                            <span
                                                key={column.name}
                                                className={styles.sliceLabel}
                                                style={{ left: column.x * scale + 4, top: band.y * scale + 4 }}
                                            >
                                                {column.name}
                                            </span>
                                        ))
                                    )}

                                    {hCuts.map((y, index) => (
                                        <div
                                            key={`h${index}`}
                                            className={styles.cutH}
                                            style={{ top: y * scale }}
                                            onPointerDown={(e) => startDrag(e, 'h', index)}
                                            onClick={(e) => e.stopPropagation()}
                                            title={`y = ${y}px · arraste para mover`}
                                        >
                                            <button onPointerDown={(e) => e.stopPropagation()} onClick={(e) => removeCut(e, 'h', index)}>
                                                ×
                                            </button>
                                        </div>
                                    ))}

                                    {vCuts.map((cut, index) => {
                                        const band = bandAt(cut.y)
                                        if (!band) return null
                                        return (
                                            <div
                                                key={`v${index}`}
                                                className={styles.cutV}
                                                style={{
                                                    left: cut.x * scale,
                                                    top: band.y * scale,
                                                    height: band.height * scale,
                                                }}
                                                onPointerDown={(e) => startDrag(e, 'v', index)}
                                                onClick={(e) => e.stopPropagation()}
                                                title={`x = ${cut.x}px · arraste para mover`}
                                            >
                                                <button onPointerDown={(e) => e.stopPropagation()} onClick={(e) => removeCut(e, 'v', index)}>
                                                    ×
                                                </button>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>

                        <aside className={styles.sidebar}>
                            <section>
                                <h3>Sugestão automática</h3>
                                <p className={styles.hint}>
                                    Detecta faixas de cor uniforme (espaços entre seções) e corta no
                                    meio delas. Depois é só ajustar.
                                </p>
                                <label className={styles.field}>
                                    <span>Espaço mínimo (px)</span>
                                    <input
                                        type="number"
                                        min={2}
                                        value={minRun}
                                        onChange={(e) => setMinRun(Math.max(2, Number(e.target.value) || 2))}
                                    />
                                </label>
                                <div className={styles.buttonRow}>
                                    <button className={styles.secondaryButton} onClick={suggestHorizontal}>
                                        Sugerir faixas
                                    </button>
                                    <button className={styles.secondaryButton} onClick={suggestVertical}>
                                        Sugerir colunas
                                    </button>
                                </div>
                                <button className={styles.linkButton} onClick={clearCuts}>
                                    Limpar todos os cortes
                                </button>
                            </section>

                            <section>
                                <h3>Fatias ({sliceCount})</h3>
                                <ol className={styles.sliceList}>
                                    {bands.flatMap((band) =>
                                        band.columns.map((column) => {
                                            const fileName = `${sliceFileBase(prefix, column.name)}.png`
                                            const size = sizes?.[fileName]
                                            return (
                                                <li key={column.name}>
                                                    <span>{fileName}</span>
                                                    <small>
                                                        {column.width}×{band.height}
                                                        {size != null && ` · ${formatKb(size)}`}
                                                    </small>
                                                </li>
                                            )
                                        })
                                    )}
                                </ol>
                                {sizes && (
                                    <p className={totalSize > 1024 * 1024 ? styles.warning : styles.hint}>
                                        Total: {formatKb(totalSize)}
                                        {totalSize > 1024 * 1024 &&
                                            ' — pesado para email; considere comprimir os PNGs antes do upload.'}
                                    </p>
                                )}
                            </section>

                            <section>
                                <h3>Exportar</h3>
                                <label className={styles.field}>
                                    <span>Prefixo dos arquivos</span>
                                    <input
                                        type="text"
                                        value={prefix}
                                        onChange={(e) => {
                                            setPrefix(e.target.value)
                                            setSizes(null)
                                        }}
                                        placeholder="ex.: bf_comgas"
                                    />
                                </label>

                                {error && <p className={styles.error}>{error}</p>}

                                <button
                                    className={styles.secondaryButton}
                                    onClick={handleDownloadZip}
                                    disabled={isExporting}
                                >
                                    {isExporting ? 'Gerando…' : `Baixar ZIP (${sliceCount} PNG)`}
                                </button>
                                <button className={styles.primaryButton} onClick={handleCreateBlocks}>
                                    Criar {bands.length} bloco(s) no projeto
                                </button>
                                <p className={styles.hint}>
                                    Os blocos são criados sem URL. Depois de subir as imagens no SFMC,
                                    use “Colar várias URLs” para preenchê-las (pelo nome do arquivo ou
                                    pela ordem).
                                </p>
                                <button
                                    className={styles.linkButton}
                                    onClick={() => {
                                        setArt(null)
                                        setError(null)
                                    }}
                                >
                                    Trocar arte
                                </button>
                            </section>
                        </aside>
                    </div>
                )}
            </div>
        </div>
    )
}

export default SlicerModal
