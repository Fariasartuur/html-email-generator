import { useState, useEffect } from 'react'
import styles from './HtmlOutput.module.css'

/**
 * HtmlOutput
 *
 * Mostra o HTML gerado a partir do project em uma textarea editável.
 * Por enquanto, edição manual não é sincronizada de volta para os blocks
 * (isso é um passo futuro) — o campo apenas reflete o HTML gerado sempre
 * que o project mudar, a menos que o usuário esteja editando manualmente.
 */
const HtmlOutput = ({ html }) => {
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        setCopied(false)
    }, [html])

    const handleCopy = async () => {
        await navigator.clipboard.writeText(html)
        setCopied(true)
    }

    return (
        <div className={styles.container}>
            <div className={styles.toolbar}>
                <span className={styles.label}>HTML gerado</span>
                <button className={styles.copyButton} onClick={handleCopy}>
                    {copied ? 'Copiado!' : 'Copiar'}
                </button>
            </div>
            <textarea className={styles.textarea} value={html} readOnly spellCheck={false} />
        </div>
    )
}

export default HtmlOutput