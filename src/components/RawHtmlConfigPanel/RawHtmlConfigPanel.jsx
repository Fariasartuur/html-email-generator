import CodeMirror from '@uiw/react-codemirror'
import { html as htmlLanguage } from '@codemirror/lang-html'

import styles from './RawHtmlConfigPanel.module.css'

const RawHtmlConfigPanel = ({
    block,
    onChangeBlock,
}) => {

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
                        HTML personalizado
                    </h3>

                    <p className={styles.description}>
                        Adicione HTML diretamente na estrutura do e-mail.
                    </p>
                </div>
            </div>

            <div className={styles.editorWrapper}>

                <CodeMirror
                    value={block.content || ''}
                    extensions={[
                        htmlLanguage(),
                    ]}
                    onChange={handleChange}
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

            <p className={styles.hint}>
                Esse código será inserido diretamente no HTML final.
            </p>

        </div>
    )
}

export default RawHtmlConfigPanel