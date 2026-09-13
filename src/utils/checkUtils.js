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

export const checkSalesforceUnsubscribe = (html) => {
    if (!html?.trim()) {
        return false
    }

    const doc = new DOMParser().parseFromString(
        html,
        'text/html'
    )

    const links = [...doc.querySelectorAll('a')]

    const patterns = [
        'unsubscribe',
        'unsub',
        'descadastr',
        'optout',
        'opt-out',
        'opt_out',
        '%%unsub_center_url%%',
        'unsub_center_url',
        'unsubscribepage',
    ]

    return links.some((link) => {
        const href =
            link.getAttribute('href') || ''

        const text =
            link.textContent || ''

        const title =
            link.getAttribute('title') || ''

        const ariaLabel =
            link.getAttribute('aria-label') || ''

        const content = [
            href,
            text,
            title,
            ariaLabel,
        ]
            .join(' ')
            .toLowerCase()

        return patterns.some((pattern) =>
            content.includes(pattern.toLowerCase())
        )
    })
}

export const checkSalesforceOpenTracking = (html) => {
    if (!html?.trim()) {
        return false
    }

    const doc = new DOMParser().parseFromString(
        html,
        'text/html'
    )

    const customTags = [
        ...doc.querySelectorAll('custom'),
    ]

    const foundWithDom = customTags.some((tag) => {
        const name =
            tag.getAttribute('name') || ''

        return name.toLowerCase() === 'opencounter'
    })

    if (foundWithDom) {
        return true
    }

    return /<custom\b[^>]*\bname\s*=\s*["']opencounter["'][^>]*>/i.test(
        html
    )
}