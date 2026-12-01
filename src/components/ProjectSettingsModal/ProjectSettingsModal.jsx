import styles from './ProjectSettingsModal.module.css'
import { useState } from 'react'

import { fillEmptyUtmContent } from '../../services/autoLayout'
import ProfilesTab from './ProfilesTab'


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

            <div className={styles.sectionTitle}>utm_content automático</div>

            <label className={styles.field}>
                <span>Padrão</span>
                <select
                    value={project.settings.utmContentPattern || 'filename'}
                    onChange={(e) => handleSettingChange('utmContentPattern', e.target.value)}
                >
                    <option value="filename">Nome do arquivo</option>
                    <option value="position">Posição (bloco1, bloco2_1…)</option>
                    <option value="none">Deixar vazio</option>
                </select>
            </label>

            <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                    onChange({
                        ...project,
                        blocks: fillEmptyUtmContent(
                            project.blocks,
                            project.settings.utmContentPattern || 'filename'
                        ),
                    })
                }
            >
                Preencher utm_content vazios
            </button>
        </>
    );
}

const ProjectSettingsModal = ({ project, onChange, onClose, initialTab = 'settings' }) => {
    const [tab, setTab] = useState(initialTab)

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>Configurações do projeto</h2>
                    <button className={styles.closeButton} onClick={onClose} aria-label="Fechar">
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
                        Perfis de cliente
                    </button>
                </div>

                <div className={styles.body}>
                    {tab === 'settings' && (
                        <ConfigTab project={project} onChange={onChange} />
                    )}
                    {tab === 'template' && (
                        <ProfilesTab project={project} onChange={onChange} />
                    )}
                </div>
            </div>
        </div>
    )
}

export default ProjectSettingsModal