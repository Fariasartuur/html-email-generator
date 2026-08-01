import styles from './ProjectSettingsModal.module.css'

/**
 * ProjectSettingsModal
 *
 * Modal para editar as configurações globais do projeto: nome, largura
 * padrão do email, baseUrl e UTMs (source/medium/campaign).
 */
const ProjectSettingsModal = ({ project, onChange, onClose }) => {
    const handleNameChange = (value) => {
        onChange({ ...project, name: value })
    }

    const handleSettingChange = (field, value) => {
        onChange({ ...project, settings: { ...project.settings, [field]: value } })
    }

    const handleUtmChange = (field, value) => {
        onChange({
            ...project,
            settings: { ...project.settings, utm: { ...project.settings.utm, [field]: value } },
        })
    }

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>Configurações do projeto</h2>
                    <button className={styles.closeButton} onClick={onClose}>
                        ×
                    </button>
                </div>

                <div className={styles.body}>
                    <label className={styles.field}>
                        <span>Nome do projeto</span>
                        <input
                            type="text"
                            value={project.name}
                            onChange={(e) => handleNameChange(e.target.value)}
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Largura padrão do email (px)</span>
                        <input
                            type="number"
                            value={project.settings.defaultWidth}
                            onChange={(e) =>
                                handleSettingChange('defaultWidth', Number(e.target.value))
                            }
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Base URL</span>
                        <input
                            type="text"
                            value={project.settings.baseUrl}
                            onChange={(e) => handleSettingChange('baseUrl', e.target.value)}
                            placeholder="https://www.suaempresa.com.br"
                        />
                    </label>

                    <div className={styles.sectionTitle}>UTM padrão</div>

                    <label className={styles.field}>
                        <span>utm_source</span>
                        <input
                            type="text"
                            value={project.settings.utm.source}
                            onChange={(e) => handleUtmChange('source', e.target.value)}
                            placeholder="salesforce"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>utm_medium</span>
                        <input
                            type="text"
                            value={project.settings.utm.medium}
                            onChange={(e) => handleUtmChange('medium', e.target.value)}
                            placeholder="email"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>utm_campaign</span>
                        <input
                            type="text"
                            value={project.settings.utm.campaign}
                            onChange={(e) => handleUtmChange('campaign', e.target.value)}
                            placeholder="email_broad_campanha"
                        />
                    </label>
                </div>

                <div className={styles.footer}>
                    <button className={styles.doneButton} onClick={onClose}>
                        Concluído
                    </button>
                </div>
            </div>
        </div>
    )
}

export default ProjectSettingsModal