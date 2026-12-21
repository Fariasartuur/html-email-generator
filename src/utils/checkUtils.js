export const PROVIDERS = [
    {
        id: 'all',
        label: 'Todos',
    },
    {
        id: 'outlook-windows',
        label: 'Outlook',
    },
    {
        id: 'gmail',
        label: 'Gmail',
    },
    {
        id: 'apple-mail',
        label: 'Apple Mail',
    },
    {
        id: 'yahoo',
        label: 'Yahoo',
    },
]

export const getSeverityLabel = (severity) => {
    switch (severity) {
        case 'error':
            return 'Erro'

        case 'warning':
            return 'Aviso'

        case 'info':
            return 'Info'

        default:
            return 'Info'
    }
}

export const getIssueIcon = (severity) => {
    switch (severity) {
        case 'error':
            return '!'

        case 'warning':
            return '!'

        default:
            return 'i'
    }
}

export const normalizeProvider = (client = '') => {
    const value = client.toLowerCase()

    if (value.includes('outlook')) {
        return 'outlook-windows'
    }

    if (value.includes('gmail')) {
        return 'gmail'
    }

    if (value.includes('apple')) {
        return 'apple-mail'
    }

    if (value.includes('yahoo')) {
        return 'yahoo'
    }

    if (value.includes('samsung')) {
        return 'samsung-mail'
    }

    return null
}

export const uniqueIssues = (issues = [], getKey) => {
    const seen = new Set()

    return issues.filter((issue) => {
        const key = getKey(issue)

        if (seen.has(key)) {
            return false
        }

        seen.add(key)

        return true
    })
}

// As validações do SFMC (descadastro, opencounter, endereço) ficam em sfmcAudit.js.
