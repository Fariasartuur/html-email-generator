import styles from './ProjectSettingsModal.module.css'
import { useState } from 'react'

import { fillEmptyUtmContent } from '../../services/autoLayout'
import { listPresets, savePreset, deletePreset, applyPreset } from '../../services/storage'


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

const PresetsTab = ({ project, onChange }) => {
    const [presets, setPresets] = useState(listPresets)
    const [name, setName] = useState('')

    const handleSave = () => {
        if (!name.trim()) return
        setPresets(savePreset(name, project.settings))
        setName('')
    }

    const handleApply = (preset) => {
        onChange({ ...project, settings: applyPreset(project.settings, preset) })
    }

    const handleDelete = (preset) => {
        if (window.confirm(`Excluir o preset "${preset.name}"?`)) {
            setPresets(deletePreset(preset.id))
        }
    }

    return (
        <>
            <p className={styles.hint}>
                Presets guardam as configurações de um cliente (largura, base URL,
                utm_source/medium e padrão de utm_content) neste navegador. O
                utm_campaign não entra, porque muda a cada email.
            </p>

            {presets.length === 0 ? (
                <p className={styles.hint}>Nenhum preset salvo ainda.</p>
            ) : (
                <ul className={styles.presetList}>
                    {presets.map((preset) => (
                        <li key={preset.id}>
                            <div>
                                <strong>{preset.name}</strong>
                                <small>{preset.settings.baseUrl || 'sem base URL'}</small>
                            </div>
                            <button type="button" className={styles.secondaryButton} onClick={() => handleApply(preset)}>
                                Aplicar
                            </button>
                            <button type="button" className={styles.dangerButton} onClick={() => handleDelete(preset)}>
                                Excluir
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <div className={styles.sectionTitle}>Salvar configurações atuais</div>

            <div className={styles.inlineForm}>
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                    placeholder="Nome do cliente (ex.: Comgás)"
                />
                <button type="button" className={styles.doneButton} onClick={handleSave} disabled={!name.trim()}>
                    Salvar
                </button>
            </div>
        </>
    )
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
                        Presets de cliente
                    </button>
                </div>

                <div className={styles.body}>
                    {tab === 'settings' && (
                        <ConfigTab project={project} onChange={onChange} />
                    )}
                    {tab === 'template' && (
                        <PresetsTab project={project} onChange={onChange} />
                    )}
                </div>
            </div>
        </div>
    )
}

export default ProjectSettingsModal