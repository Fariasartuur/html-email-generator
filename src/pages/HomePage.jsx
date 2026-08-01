import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGoogleAuth } from '../hooks/useGoogleAuth'
import { useProject } from '../contexts/ProjectContext'
import EmailCard from '../components/EmailCard/EmailCard'
import styles from './HomePage.module.css'

const HomePage = () => {
    const navigate = useNavigate()
    const { isSignedIn, isLoading: authLoading, error: authError, signIn, signOut } = useGoogleAuth()
    const {
        projects,
        isListLoading,
        listError,
        refreshProjectList,
        createNewProject,
        openProject,
        removeProject,
    } = useProject()

    useEffect(() => {
        if (isSignedIn) {
            refreshProjectList()
        }
    }, [isSignedIn, refreshProjectList])

    const handleCreateEmail = () => {
        // projeto novo ainda não existe no Drive: navega usando o id local (UUID),
        // a tela de editor detecta que não há driveFileId e usa o currentProject em memória
        const project = createNewProject('Novo Email')
        navigate(`/editor/${project.id}`)
    }

    const handleOpenEmail = (driveFile) => {
        // driveFile.id aqui é o driveFileId (retornado por listProjects), não o project.id interno
        navigate(`/editor/${driveFile.id}`)
    }

    const handleDeleteEmail = async (event, driveFileId) => {
        event.stopPropagation()
        if (window.confirm('Apagar este email? Essa ação não pode ser desfeita.')) {
            await removeProject(driveFileId)
        }
    }

    // ---- Estado: carregando autenticação ----
    if (authLoading) {
        return (
            <div className={styles.centeredState}>
                <p>Carregando...</p>
            </div>
        )
    }

    // ---- Estado: não autenticado ----
    if (!isSignedIn) {
        return (
            <div className={styles.centeredState}>
                <h1>HTML Email Generator</h1>
                <p>Entre com sua conta Google para começar.</p>
                <button className={styles.createEmailButton} onClick={signIn}>
                    Entrar com Google
                </button>
                {authError && <p className={styles.errorText}>{authError}</p>}
            </div>
        )
    }

    // ---- Estado: autenticado ----
    return (
        <>
            <header className={styles.header}>
                <h1>HTML Email Generator</h1>
                <div className={styles.headerActions}>
                    <button className={styles.createEmailButton} onClick={handleCreateEmail}>
                        Create Email
                    </button>
                    <button className={styles.signOutButton} onClick={signOut}>
                        Sair
                    </button>
                </div>
            </header>

            <div className={styles.homePage}>
                {isListLoading && <p>Carregando seus emails....</p>}
                {listError && <p className={styles.errorText}>{listError}</p>}

                {!isListLoading && !listError && projects.length === 0 && (
                    <p className={styles.emptyState}>
                        Você ainda não tem nenhum email. Clique em "Create Email" para começar.
                    </p>
                )}

                <div className={styles.emailCardContainer}>
                    {projects.map((project) => (
                        <EmailCard
                            key={project.id}
                            title={project.name.replace(/\.json$/, '')}
                            onClick={() => handleOpenEmail(project)}
                            onDelete={(event) => handleDeleteEmail(event, project.id)}
                        />
                    ))}
                </div>
            </div>
        </>
    )
}

export default HomePage