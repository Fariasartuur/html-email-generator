import { useRef, useState } from 'react'

import {
    importProfile,
    normalizeProfile,
    profileSnapshot,
    profileToZip,
    settingsFromProfile,
    slugify,
} from '../../services/clientProfile'
import { listProfiles, saveProfile, deleteProfile } from '../../services/storage'
import { downloadBlob } from '../../utils/download'

import styles from './ProjectSettingsModal.module.css'

const SECTION_LABEL = {
    none: 'nenhum',
    html: 'HTML',
    contentBlock: 'bloco do SFMC',
}

function describeSection(section) {
    if (!section || section.type === 'none') return SECTION_LABEL.none
    if (section.type === 'contentBlock') return `${SECTION_LABEL.contentBlock} (${section.key})`
    return SECTION_LABEL.html
}

/**
 * Aba "Perfis de cliente": perfis ficam neste navegador e podem ser
 * importados/exportados como pasta .zip (client.json + header.html +
 * footer.html) para backup, outro computador ou outra pessoa.
 */
const ProfilesTab = ({ project, onChange }) => {
    const [profiles, setProfiles] = useState(listProfiles)
    const [name, setName] = useState('')
    const [message, setMessage] = useState(null) // { type: 'error' | 'ok', text }
    const fileInputRef = useRef(null)

    const applyToProject = (profile) => {
        onChange({
            ...project,
            settings: settingsFromProfile(profile, project.settings),
            profile: profileSnapshot(profile),
        })
        setMessage({ type: 'ok', text: `Perfil "${profile.name}" aplicado a este projeto.` })
    }

    const handleImport = async (event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return

        try {
            const profile = await importProfile(file.name, await file.arrayBuffer())
            const exists = profiles.some((p) => p.id === profile.id)
            if (exists && !window.confirm(`Já existe um perfil "${profile.name}". Substituir?`)) {
                return
            }
            setProfiles(saveProfile(profile))
            setMessage({ type: 'ok', text: `Perfil "${profile.name}" importado.` })
        } catch (error) {
            setMessage({ type: 'error', text: error.message || 'Não foi possível importar o perfil.' })
        }
    }

    const handleExport = async (profile) => {
        downloadBlob(await profileToZip(profile), `${profile.id}.zip`)
    }

    const handleDelete = (profile) => {
        if (window.confirm(`Excluir o perfil "${profile.name}" deste navegador?`)) {
            setProfiles(deleteProfile(profile.id))
        }
    }

    const handleCreate = () => {
        if (!name.trim()) return
        try {
            // campanha só vira padrão do perfil se for variável do SFMC
            // (ex.: %%Emailname_%%); uma campanha avulsa é do email, não do cliente
            const { campaign, ...utm } = project.settings.utm || {}
            const profile = normalizeProfile({
                name,
                settings: {
                    ...project.settings,
                    utm: campaign && campaign.includes('%%') ? { ...utm, campaign } : utm,
                },
                // aproveita header/footer do perfil atual do projeto, se houver
                header: project.profile?.header,
                footer: project.profile?.footer,
                sfmc: project.profile?.sfmc,
            })
            if (profiles.some((p) => p.id === profile.id) &&
                !window.confirm(`Já existe um perfil "${profile.name}". Substituir?`)) {
                return
            }
            setProfiles(saveProfile(profile))
            setName('')
            setMessage({ type: 'ok', text: `Perfil "${profile.name}" criado. Exporte em .zip para editar o header/footer.` })
        } catch (error) {
            setMessage({ type: 'error', text: error.message })
        }
    }

    return (
        <>
            <div className={styles.currentProfile}>
                <div>
                    <span className={styles.sectionTitle}>Perfil deste projeto</span>
                    {project.profile ? (
                        <>
                            <strong>{project.profile.name}</strong>
                            <small>
                                Header: {describeSection(project.profile.header)} · Footer:{' '}
                                {describeSection(project.profile.footer)}
                                {project.profile.layout && ' · Layout próprio'}
                            </small>
                        </>
                    ) : (
                        <small>Nenhum. O email sai só com os blocos, sem header/footer fixos.</small>
                    )}
                </div>
                {project.profile && (
                    <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => onChange({ ...project, profile: null })}
                    >
                        Remover
                    </button>
                )}
            </div>

            {message && (
                <p className={message.type === 'error' ? styles.errorText : styles.okText}>
                    {message.text}
                </p>
            )}

            <div className={styles.sectionTitle}>Perfis salvos neste navegador</div>

            {profiles.length === 0 ? (
                <p className={styles.hint}>
                    Nenhum perfil ainda. Importe a pasta de um cliente (.zip com client.json,
                    header.html e footer.html) ou crie um a partir das configurações atuais.
                </p>
            ) : (
                <ul className={styles.presetList}>
                    {profiles.map((profile) => (
                        <li key={profile.id}>
                            <div>
                                <strong>{profile.name}</strong>
                                <small>
                                    {profile.settings.defaultWidth}px · header {describeSection(profile.header)} ·
                                    footer {describeSection(profile.footer)}
                                    {profile.layout && ' · com layout'}
                                </small>
                            </div>
                            <button type="button" className={styles.secondaryButton} onClick={() => applyToProject(profile)}>
                                Aplicar
                            </button>
                            <button
                                type="button"
                                className={styles.iconButton}
                                onClick={() => handleExport(profile)}
                                title="Exportar .zip"
                                aria-label={`Exportar ${profile.name}`}
                            >
                                ⬇
                            </button>
                            <button
                                type="button"
                                className={styles.iconButtonDanger}
                                onClick={() => handleDelete(profile)}
                                title="Excluir"
                                aria-label={`Excluir ${profile.name}`}
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept=".zip,.json,application/zip,application/json"
                style={{ display: 'none' }}
                onChange={handleImport}
            />
            <button type="button" className={styles.secondaryButton} onClick={() => fileInputRef.current?.click()}>
                Importar perfil (.zip ou .json)
            </button>

            <div className={styles.sectionTitle}>Criar perfil com as configurações atuais</div>

            <div className={styles.inlineForm}>
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                    placeholder="Nome do cliente"
                />
                <button type="button" className={styles.doneButton} onClick={handleCreate} disabled={!name.trim()}>
                    Criar
                </button>
            </div>
            {name.trim() && (
                <p className={styles.hint}>Id do perfil: {slugify(name)}</p>
            )}

            <p className={styles.hint}>
                O header e o footer são editados nos arquivos da pasta do perfil: exporte, edite
                o header.html/footer.html (ou troque por um bloco do SFMC no client.json) e
                importe de novo.
            </p>
        </>
    )
}

export default ProfilesTab
