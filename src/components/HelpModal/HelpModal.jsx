import styles from './HelpModal.module.css'

const HelpModal = ({ onClose }) => {
    return (
        <div
            className={styles.overlay}
            onClick={onClose}
        >
            <div
                className={styles.modal}
                onClick={(event) => event.stopPropagation()}
            >
                <div className={styles.header}>
                    <div>
                        <h2>Como funciona?</h2>
                        <p>
                            Crie e configure seu e-mail HTML em poucos passos.
                        </p>
                    </div>

                    <button
                        type="button"
                        className={styles.closeButton}
                        onClick={onClose}
                        aria-label="Fechar"
                    >
                        ×
                    </button>
                </div>

                <div className={styles.content}>
                    <div className={styles.step}>
                        <span className={styles.number}>01</span>

                        <div>
                            <strong>Adicione um bloco</strong>
                            <p>
                                Comece adicionando uma imagem ou um grupo de
                                imagens na estrutura do e-mail.
                            </p>
                        </div>
                    </div>

                    <div className={styles.step}>
                        <span className={styles.number}>02</span>

                        <div>
                            <strong>Configure as imagens</strong>
                            <p>
                                Selecione uma imagem para editar seu conteúdo,
                                tamanho, link e outras configurações.
                            </p>
                        </div>
                    </div>

                    <div className={styles.step}>
                        <span className={styles.number}>03</span>

                        <div>
                            <strong>Organize a estrutura</strong>
                            <p>
                                Arraste os blocos e as imagens para alterar
                                sua ordem no e-mail.
                            </p>
                        </div>
                    </div>

                    <div className={styles.step}>
                        <span className={styles.number}>04</span>

                        <div>
                            <strong>Configure o projeto</strong>
                            <p>
                                Use o botão ⚙️ para definir a largura padrão,
                                URL base e parâmetros UTM.
                            </p>
                        </div>
                    </div>

                    <div className={styles.step}>
                        <span className={styles.number}>05</span>

                        <div>
                            <strong>Confira o resultado</strong>
                            <p>
                                Use <b>Ver Preview</b> para visualizar o
                                resultado final ou <b>Ver Codigo</b> para
                                acessar o código gerado.
                            </p>
                        </div>
                    </div>

                    <div className={styles.warning}>
                        <span>⚠️</span>

                        <p>
                            <strong>Atenção:</strong> os dados do projeto são
                            mantidos apenas enquanto esta página estiver aberta.
                            Se você recarregar ou fechar a página, seu trabalho
                            será perdido.
                        </p>
                    </div>
                </div>

                <div className={styles.footer}>
                    <button
                        type="button"
                        className={styles.closeButtonFooter}
                        onClick={onClose}
                    >
                        Entendi
                    </button>
                </div>
            </div>
        </div>
    )
}

export default HelpModal

