import { useState } from 'react'

import { listProfiles } from '../../services/storage'

import styles from '../ProjectSettingsModal/ProjectSettingsModal.module.css'

/**
 * Novo projeto: escolhe o nome e o perfil de cliente (header/footer e
 * configurações). O projeto atual é descartado.
 */
const NewProjectModal = ({ currentProfileId, onCreate, onClose, onManageProfiles }) => {
    const [profiles] = useState(listProfiles)
    const [name, setName] = useState('')
    const [profileId, setProfileId] = useState(
        profiles.some((p) => p.id === currentProfileId) ? currentProfileId : ''
    )

    const handleCreate = () => {
        onCreate({
            name: name.trim() || 'Novo projeto',
            profile: profiles.find((p) => p.id === profileId) || null,
        })
    }

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>Novo projeto</h2>
                    <button className={styles.closeButton} onClick={onClose} aria-label="Fechar">
                        ×
                    </button>
                </div>

                <div className={styles.body}>
                    <label className={styles.field}>
                        <span>Nome do projeto</span>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                            placeholder="ex.: Black Friday 2026"
                            autoFocus
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Perfil de cliente</span>
                        <select value={profileId} onChange={(e) => setProfileId(e.target.value)}>
                            <option value="">Sem perfil (manter configurações atuais)</option>
                            {profiles.map((profile) => (
                                <option key={profile.id} value={profile.id}>
                                    {profile.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    {profiles.length === 0 && (
                        <p className={styles.hint}>
                            Nenhum perfil salvo.{' '}
                            <button type="button" className={styles.linkButton} onClick={onManageProfiles}>
                                Importar ou criar um perfil
                            </button>
                        </p>
                    )}

                    <p className={styles.hint}>
                        O projeto atual será descartado. Exporte o JSON antes se quiser guardá-lo.
                    </p>
                </div>

                <div className={styles.footer}>
                    <button className={styles.doneButton} onClick={handleCreate}>
                        Criar projeto
                    </button>
                </div>
            </div>
        </div>
    )
}

export default NewProjectModal
