import { useState, useEffect, useRef } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { useTheme } from "../../hooks/useTheme";
import { html as htmlLanguage } from "@codemirror/lang-html";

import styles from "./HtmlOutput.module.css";

const DEBOUNCE_MS = 500;

/**
 * HtmlOutput
 *
 * Textarea controlada e editável. Não sabe nada sobre blocks ou parsing —
 * só mantém o texto em edição e avisa o pai (via onChange, com debounce)
 * sempre que o usuário para de digitar por DEBOUNCE_MS.
 *
 * `html`: o HTML gerado atualmente pelo EditorPage (fonte da verdade quando
 *   o usuário não está editando, ex: após mudar algo pela UI de blocks).
 * `onChange(newText)`: chamado após o debounce, com o texto atual editado.
 * `syncError`: mensagem de erro vinda do parser (ex: estrutura alterada
 *   demais para sincronizar), exibida abaixo da textarea sem bloquear a edição.
 */
const HtmlOutput = ({ html, onChange, syncError }) => {
    const { theme } = useTheme();
    const [text, setText] = useState(html);
    const [copied, setCopied] = useState(false);

    const debounceRef = useRef(null);
    const isEditingRef = useRef(false);

    // Reflete mudanças vindas de fora (ex: editou um alt pelo painel lateral)
    // — mas só quando o usuário não estiver editando o texto no momento,
    // para não sobrescrever o que ele está digitando.
    useEffect(() => {
        if (!isEditingRef.current) {
            setText(html);
        }
    }, [html]);

    useEffect(() => {
        setCopied(false);
    }, [html]);

    useEffect(() => {
        return () => clearTimeout(debounceRef.current);
    }, []);

    const handleTextChange = (newText) => {
        setText(newText);

        isEditingRef.current = true;

        clearTimeout(debounceRef.current);

        debounceRef.current = setTimeout(() => {
            onChange(newText);
            isEditingRef.current = false;
        }, DEBOUNCE_MS);
    };

    const handleCopy = async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
    };

    return (
        <div className={styles.container}>
            <div className={styles.toolbar}>
                <span className={styles.label}>HTML</span>

                <button className={styles.copyButton} onClick={handleCopy}>
                    {copied ? "Copiado!" : "Copiar"}
                </button>
            </div>

            <div className={styles.editorWrapper}>
                <CodeMirror
                    theme={theme === 'dark' ? oneDark : 'light'}
                    value={text}
                    extensions={[htmlLanguage()]}
                    onChange={handleTextChange}
                    basicSetup={{
                        lineNumbers: true,
                        foldGutter: true,
                        highlightActiveLine: true,
                        highlightActiveLineGutter: true,
                        bracketMatching: true,
                        closeBrackets: true,
                        autocompletion: true,
                    }}
                />
            </div>

            {syncError && <p className={styles.syncError}>{syncError}</p>}
        </div>
    );
};

export default HtmlOutput;
