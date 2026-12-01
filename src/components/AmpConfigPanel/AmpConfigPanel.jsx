import CodeMirror from '@uiw/react-codemirror'
import { oneDark } from '@codemirror/theme-one-dark'
import { useTheme } from '../../hooks/useTheme'

import styles from './AmpConfigPanel.module.css'

const AmpConfigPanel = ({
    block,
    onChangeBlock,
}) => {
    const { theme } = useTheme()

    const handleChange = (value) => {
        onChangeBlock({
            ...block,
            content: value,
        })
    }

    return (
        <div className={styles.panel}>

            <div className={styles.header}>
                <div>
                    <h3 className={styles.title}>
                        AMPscript
                    </h3>

                    <p className={styles.description}>
                        Código AMPscript executado pelo Salesforce Marketing Cloud.
                    </p>
                </div>
            </div>

            <div className={styles.editorWrapper}>

                <CodeMirror
                    theme={theme === 'dark' ? oneDark : 'light'}
                    value={block.content || ''}
                    onChange={handleChange}
                    basicSetup={{
                        lineNumbers: true,
                        foldGutter: false,
                        highlightActiveLine: true,
                        highlightActiveLineGutter: true,
                        bracketMatching: true,
                        closeBrackets: true,
                        autocompletion: false,
                    }}
                />

            </div>

            <p className={styles.hint}>
                O conteúdo será inserido no HTML exatamente como estiver escrito.
            </p>

        </div>
    )
}

export default AmpConfigPanel