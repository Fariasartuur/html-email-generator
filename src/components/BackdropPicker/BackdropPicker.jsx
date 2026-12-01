import styles from './BackdropPicker.module.css'

const OPTIONS = [
    { id: 'light', label: 'Fundo claro', swatch: styles.swatchLight },
    { id: 'dark', label: 'Fundo escuro', swatch: styles.swatchDark },
    { id: 'checker', label: 'Fundo xadrez (mostra a transparência)', swatch: styles.swatchChecker },
]

/** Botões para trocar o fundo de trás de imagens com transparência. */
const BackdropPicker = ({ value, onChange }) => (
    <div className={styles.picker} role="radiogroup" aria-label="Fundo da visualização">
        {OPTIONS.map((option) => (
            <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={value === option.id}
                title={option.label}
                aria-label={option.label}
                className={`${styles.option} ${value === option.id ? styles.active : ''}`}
                onClick={() => onChange(option.id)}
            >
                <span className={`${styles.swatch} ${option.swatch}`} />
            </button>
        ))}
    </div>
)

export default BackdropPicker
