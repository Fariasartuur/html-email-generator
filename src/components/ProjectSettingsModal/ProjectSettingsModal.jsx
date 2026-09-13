import styles from './ProjectSettingsModal.module.css'
import { useState } from 'react'


const ConfigTab = ({ project, onChange }) => {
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
        <>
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
        </>
    );
}
const ProjectSettingsModal = ({ project, onChange, onClose }) => {
    const [tab, setTab] = useState('settings')

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>Configurações do projeto</h2>
                    <button className={styles.closeButton} onClick={onClose}>
                        ×
                    </button>
                </div>

                <div className={styles.tabs}>
                    <button
                        className={tab === 'settings' ? styles.activeTab : styles.tab}
                        onClick={() => setTab('settings')}
                    >
                        Configurações
                    </button>
                    <button
                        className={tab === 'template' ? styles.activeTab : styles.tab}
                        onClick={() => setTab('template')}
                    >
                        Templates
                    </button>
                </div>

                <div className={styles.body}>
                    {tab === 'settings' && (
                        <ConfigTab project={project} onChange={onChange} />
                    )}
                    {tab === 'template' && (
                        <div className={styles.templateTab}>
                            <p>Em breve...</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default ProjectSettingsModal