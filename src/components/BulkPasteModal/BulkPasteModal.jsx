import { useState } from 'react'

import { getImageDimensions } from '../../services/imageUtils'
import { parseUrlList, proposeLayout, layoutToBlocks } from '../../services/autoLayout'

import styles from './BulkPasteModal.module.css'

/**
 * BulkPasteModal
 *
 * Cola várias URLs de uma vez, lê as dimensões de todas e propõe a
 * estrutura de blocos (single/group). O usuário confere e adiciona.
 */
const BulkPasteModal = ({ settings, existingImageBlocks, onAddBlocks, onClose }) => {
    const [text, setText] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [proposal, setProposal] = useState(null)
    const [linkMode, setLinkMode] = useState(settings.baseUrl ? 'utm-global' : 'none')
    const [utmContentPattern, setUtmContentPattern] = useState(
        settings.utmContentPattern || 'filename'
    )

    const handleAnalyze = async () => {
        const lines = parseUrlList(text)
        if (lines.length === 0) return

        setIsLoading(true)

        const flat = lines.flatMap((urls, line) => urls.map((url) => ({ url, line })))

        const results = await Promise.allSettled(
            flat.map((item) => getImageDimensions(item.url))
        )

        const items = flat.map((item, index) => {
            const result = results[index]
            return result.status === 'fulfilled'
                ? { ...item, width: result.value.width, height: result.value.height }
                : { ...item, width: 0, height: 0, error: result.reason?.message || 'Erro ao carregar.' }
        })

        setProposal(proposeLayout(items))
        setIsLoading(false)
    }

    const handleConfirm = () => {
        const blocks = layoutToBlocks(proposal.groups, {
            defaultWidth: settings.defaultWidth,
            linkMode,
            utmContentPattern,
            firstBlockNumber: existingImageBlocks + 1,
        })
        onAddBlocks(blocks)
        onClose()
    }

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>Colar URLs em lote</h2>
                    <button className={styles.closeButton} onClick={onClose} aria-label="Fechar">
                        ×
                    </button>
                </div>

                <div className={styles.body}>
                    {!proposal && (
                        <>
                            <p className={styles.hint}>
                                Uma URL por linha, na ordem do email. A ferramenta lê as
                                dimensões e monta os blocos: imagem na largura da arte vira
                                bloco único; imagens estreitas seguidas, de mesma altura, viram
                                grupo. Para forçar um grupo, coloque as URLs na mesma linha
                                separadas por espaço.
                            </p>

                            <textarea
                                className={styles.textarea}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder={'https://image.s10.sfmc-content.com/.../01.jpg\nhttps://image.s10.sfmc-content.com/.../02_1.jpg\nhttps://image.s10.sfmc-content.com/.../02_2.jpg'}
                                rows={10}
                                autoFocus
                            />
                        </>
                    )}

                    {proposal && (
                        <>
                            <p className={styles.hint}>
                                Largura da arte detectada: <strong>{proposal.artWidth}px</strong>.
                                Confira a estrutura antes de adicionar.
                            </p>

                            <ol className={styles.proposal}>
                                {proposal.groups.map((group, index) => (
                                    <li key={index} className={group.warning ? styles.warn : ''}>
                                        <div className={styles.proposalHead}>
                                            <strong>
                                                {group.type === 'single'
                                                    ? 'Imagem'
                                                    : `Grupo (${group.items.length} imagens)`}
                                            </strong>
                                            <span>
                                                {group.items
                                                    .map((item) => item.width ? `${item.width}×${item.height}` : '?')
                                                    .join(' + ')}
                                            </span>
                                        </div>
                                        <div className={styles.thumbs}>
                                            {group.items.map((item, i) => (
                                                <img key={i} src={item.url} alt="" />
                                            ))}
                                        </div>
                                        {group.warning && (
                                            <small className={styles.warningText}>⚠ {group.warning}</small>
                                        )}
                                    </li>
                                ))}
                            </ol>

                            <div className={styles.options}>
                                <label>
                                    <span>Link das imagens</span>
                                    <select value={linkMode} onChange={(e) => setLinkMode(e.target.value)}>
                                        <option value="utm-global">UTM global</option>
                                        <option value="none">Sem link</option>
                                    </select>
                                </label>

                                {linkMode === 'utm-global' && (
                                    <label>
                                        <span>utm_content</span>
                                        <select
                                            value={utmContentPattern}
                                            onChange={(e) => setUtmContentPattern(e.target.value)}
                                        >
                                            <option value="filename">Nome do arquivo</option>
                                            <option value="position">Posição (bloco1, bloco2_1…)</option>
                                            <option value="none">Deixar vazio</option>
                                        </select>
                                    </label>
                                )}
                            </div>
                        </>
                    )}
                </div>

                <div className={styles.footer}>
                    {!proposal ? (
                        <button
                            className={styles.primaryButton}
                            onClick={handleAnalyze}
                            disabled={isLoading || !text.trim()}
                        >
                            {isLoading ? 'Lendo imagens…' : 'Analisar'}
                        </button>
                    ) : (
                        <>
                            <button className={styles.secondaryButton} onClick={() => setProposal(null)}>
                                Voltar
                            </button>
                            <button className={styles.primaryButton} onClick={handleConfirm}>
                                Adicionar {proposal.groups.length} bloco(s)
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}

export default BulkPasteModal
