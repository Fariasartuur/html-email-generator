import styles from './EmailCard.module.css'

const EmailCard = ({ title, onClick, onDelete }) => {
    return (
        <div className={styles.emailCard} onClick={onClick}>
            <h2>{title}</h2>
            {onDelete && (
                <button className={styles.deleteButton} onClick={onDelete} aria-label="Apagar email">
                    ×
                </button>
            )}
        </div>
    )
}

export default EmailCard