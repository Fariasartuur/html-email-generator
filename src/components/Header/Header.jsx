import { useTheme } from '../../hooks/useTheme'

const Header = ({styles, setIsHelpOpen, setIsSettingsOpen, onExportJson, onImportJson, onNewProject, projectName, profileName, onOpenProfiles }) => {
    const { theme, toggleTheme } = useTheme()

    const handleImportClick = () => {
        document.getElementById('json-file-input').click()
    }

    const handleFileChange = (event) => {
        const file = event.target.files?.[0]

        if (!file) {
            return
        }

        onImportJson(file)

        event.target.value = ''
    }

    return (
        <header className={styles.header}>
            <h1 className={styles.title}>
                HTML Email Generator
                {projectName && (
                    <span className={styles.projectName}> · {projectName}</span>
                )}
            </h1>

            <button
                type="button"
                className={styles.profileBadge}
                onClick={onOpenProfiles}
                title="Perfil de cliente do projeto"
            >
                {profileName ? `Perfil: ${profileName}` : 'Sem perfil'}
            </button>

            <div className={styles.headerActions}>
                <input
                    id="json-file-input"
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                />

                <button
                    className={styles.importButton}
                    onClick={onNewProject}
                >
                    Novo projeto
                </button>

                <button
                    className={styles.importButton}
                    onClick={handleImportClick}
                >
                    Importar JSON
                </button>
                
                <button
                    className={styles.exportButton}
                    onClick={onExportJson}
                >
                    Exportar JSON
                </button>
                <button
                    className={styles.helpButton}
                    onClick={() => setIsHelpOpen(true)}
                    title="Como funciona?"
                    aria-label="Como funciona?"
                >
                    ?
                </button>

                <button
                    className={styles.helpButton}
                    onClick={toggleTheme}
                    title={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
                    aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
                >
                    {theme === 'dark' ? '☀️' : '🌙'}
                </button>

                <button
                    className={styles.settingsButton}
                    onClick={() => setIsSettingsOpen(true)}
                >
                    ⚙️
                </button>
            </div>

        </header>
    );
}

export default Header;