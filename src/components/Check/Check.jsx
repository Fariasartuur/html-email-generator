import { useEffect, useMemo, useState } from "react";
import { auditEmail } from "@emailens/engine";

import styles from "./Check.module.css";
import {
    PROVIDERS,
    getSeverityLabel,
    getIssueIcon,
    normalizeProvider,
    uniqueIssues,
    checkSalesforceUnsubscribe,
    checkSalesforceOpenTracking,
} from "../../utils/checkUtils.js";

const Check = ({ html }) => {
    const [result, setResult] = useState(null);
    const [isChecking, setIsChecking] = useState(false);
    const [error, setError] = useState(null);
    const [provider, setProvider] = useState("all");

    useEffect(() => {
        let cancelled = false;

        const checkEmail = () => {
            if (!html || !html.trim()) {
                setResult(null);
                setError(null);
                return;
            }

            setIsChecking(true);
            setError(null);

            try {
                const auditResult = auditEmail(html);

                if (!cancelled) {
                    setResult(auditResult);
                }
            } catch (err) {
                console.error("Erro ao analisar email:", err);

                if (!cancelled) {
                    setError("Não foi possível analisar o HTML.");

                    setResult(null);
                }
            } finally {
                if (!cancelled) {
                    setIsChecking(false);
                }
            }
        };

        const timeout = setTimeout(checkEmail, 150);

        return () => {
            cancelled = true;
            clearTimeout(timeout);
        };
    }, [html]);

    const salesforceChecks = useMemo(() => {
        return {
            unsubscribe: checkSalesforceUnsubscribe(html),

            openTracking: checkSalesforceOpenTracking(html),
        };
    }, [html]);

    const data = useMemo(() => {
        if (!result) {
            return null;
        }

        const compatibilityWarnings = result.compatibility?.warnings || [];

        const filteredCompatibility = compatibilityWarnings.filter((issue) => {
            if (issue.severity !== "error" && issue.severity !== "warning") {
                return false;
            }

            if (provider === "all") {
                return true;
            }

            return normalizeProvider(issue.client) === provider;
        });

        const compatibilityIssues = uniqueIssues(
            filteredCompatibility,
            (issue) =>
                `${issue.client}-${issue.property}-${issue.rule}-${issue.message}`,
        );

        const overflowIssues = result.overflow?.issues || [];

        const responsiveIssues = overflowIssues.filter(
            (issue) =>
                issue.severity === "error" || issue.severity === "warning",
        );

        const spamIssues = result.spam?.issues || [];

        const accessibilityIssues = result.accessibility?.issues || [];

        const accessibilityErrors = uniqueIssues(
            accessibilityIssues.filter(
                (issue) =>
                    issue.severity === "error" &&
                    issue.rule !== "link-no-accessible-name",
            ),
            (issue) => `${issue.rule}-${issue.message}`,
        );

        const accessibilityWarnings = uniqueIssues(
            accessibilityIssues.filter((issue) => issue.severity === "warning"),
            (issue) => `${issue.rule}-${issue.message}`,
        );

        const accessibilityInfo = uniqueIssues(
            accessibilityIssues.filter(
                (issue) =>
                    issue.severity === "info" &&
                    issue.rule !== "img-empty-alt" &&
                    issue.rule !== "table-missing-role",
            ),
            (issue) => `${issue.rule}-${issue.message}`,
        );

        const inaccessibleLinksCount = accessibilityIssues.filter(
            (issue) => issue.rule === "link-no-accessible-name",
        ).length;

        const emptyAltCount = accessibilityIssues.filter(
            (issue) => issue.rule === "img-empty-alt",
        ).length;

        const links = result.links?.links || [];

        const placeholderLinksCount = links.filter(
            (link) => link.isPlaceholder || link.href === "#",
        ).length;

        const httpsCount = links.filter((link) =>
            link.href?.startsWith("https://"),
        ).length;

        const salesforceWarnings = [];

        if (!salesforceChecks.unsubscribe) {
            salesforceWarnings.push({
                severity: "warning",
                rule: "salesforce-unsubscribe",
            });
        }

        if (!salesforceChecks.openTracking) {
            salesforceWarnings.push({
                severity: "warning",
                rule: "salesforce-opencounter",
            });
        }

        const visibleIssues = [
            ...spamIssues,
            ...compatibilityIssues,
            ...responsiveIssues,
            ...accessibilityErrors,
            ...accessibilityWarnings,
            ...salesforceWarnings,

            ...(placeholderLinksCount > 0
                ? [
                      {
                          severity: "warning",
                          rule: "placeholder-links",
                      },
                  ]
                : []),
        ];

        const errors = visibleIssues.filter(
            (issue) => issue.severity === "error",
        ).length;

        const warnings = visibleIssues.filter(
            (issue) => issue.severity === "warning",
        ).length;

        return {
            compatibilityIssues,
            responsiveIssues,
            spamIssues,

            accessibilityErrors,
            accessibilityWarnings,
            accessibilityInfo,

            inaccessibleLinksCount,
            emptyAltCount,

            placeholderLinksCount,
            httpsCount,

            totalLinks: result.links?.totalLinks || links.length,

            errors,
            warnings,

            htmlSize: result.size?.humanSize || "-",

            imageCount: result.images?.total || 0,

            clipped: result.size?.clipped ?? false,

            spamScore: result.spam?.score ?? null,

            spamLevel: result.spam?.level || null,

            accessibilityScore: result.accessibility?.score ?? null,
        };
    }, [result, provider, salesforceChecks]);

    if (isChecking && !result) {
        return (
            <div className={styles.loading}>
                <div className={styles.spinner} />

                <p>Analisando email...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className={styles.check}>
                <div className={styles.errorBox}>
                    <span className={styles.errorIcon}>!</span>

                    <div>
                        <strong>Erro na análise</strong>

                        <p>{error}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!result || !data) {
        return (
            <div className={styles.empty}>
                <div className={styles.emptyIcon}>✓</div>

                <h2>Nenhum email para analisar</h2>

                <p>Adicione ou gere o HTML do email para começar a análise.</p>
            </div>
        );
    }

    const status =
        data.errors > 0 ? "error" : data.warnings > 0 ? "warning" : "success";

    const statusText = {
        error: "Precisa de atenção",

        warning: "Alguns pontos para revisar",

        success: "Email está tudo certo",
    };

    return (
        <div className={styles.check}>
            {/* HEADER */}

            <div className={styles.topBar}>
                <div>
                    <h2 className={styles.title}>Check</h2>
                    <p className={styles.subtitle}>
                        Análise automática do seu email
                    </p>
                </div>

                {isChecking && (
                    <div className={styles.analyzing}>
                        <span className={styles.smallSpinner} />
                        Analisando...
                    </div>
                )}
            </div>

            <div className={styles.providerBar}>
                <span className={styles.providerLabel}>Provedor</span>

                <div className={styles.providerTabs}>
                    {PROVIDERS.map((item) => (
                        <button
                            key={item.id}
                            className={
                                provider === item.id
                                    ? styles.providerActive
                                    : styles.provider
                            }
                            onClick={() => setProvider(item.id)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className={`${styles.status} ${styles[`status${status}`]}`}>
                <div className={styles.statusMain}>
                    <div className={styles.statusIcon}>
                        {status === "success" ? "✓" : "!"}
                    </div>

                    <div>
                        <strong>{statusText[status]}</strong>

                        <span>
                            {data.errors > 0 &&
                                `${data.errors} ${data.errors === 1 ? "erro" : "erros"}`}

                            {data.errors > 0 && data.warnings > 0 && " · "}

                            {data.warnings > 0 &&
                                `${data.warnings} ${data.warnings === 1 ? "aviso" : "avisos"}`}

                            {data.errors === 0 &&
                                data.warnings === 0 &&
                                "Nenhum problema encontrado"}
                        </span>
                    </div>
                </div>

                <div className={styles.statusStats}>
                    {data.spamScore !== null && (
                        <div className={styles.statusStat}>
                            <span>Spam</span>

                            <strong>{data.spamScore}</strong>
                        </div>
                    )}

                    {data.accessibilityScore !== null && (
                        <div className={styles.statusStat}>
                            <span>Acessibilidade</span>

                            <strong>{data.accessibilityScore}</strong>
                        </div>
                    )}
                </div>
            </div>

            <div className={styles.content}>
                <section className={styles.section}>
                    <div className={styles.sectionHeader}>
                        <div>
                            <h3>Salesforce Marketing Cloud</h3>

                            <span>Validações específicasdo SFMC</span>
                        </div>

                        <div className={styles.salesforceLogo}>SFMC</div>
                    </div>

                    <div className={styles.salesforceChecks}>
                        <div className={styles.salesforceCheck}>
                            <div
                                className={
                                    salesforceChecks.unsubscribe
                                        ? styles.salesforceSuccessIcon
                                        : styles.salesforceWarningIcon
                                }
                            >
                                {salesforceChecks.unsubscribe ? "✓" : "!"}
                            </div>

                            <div className={styles.salesforceCheckBody}>
                                <strong>Descadastro</strong>

                                <p>
                                    {salesforceChecks.unsubscribe
                                        ? "Mecanismo de descadastro identificado no HTML."
                                        : "Nenhum mecanismo de descadastro do Salesforce foi identificado."}
                                </p>
                            </div>

                            <span
                                className={
                                    salesforceChecks.unsubscribe
                                        ? styles.salesforceSuccessBadge
                                        : styles.salesforceWarningBadge
                                }
                            >
                                {salesforceChecks.unsubscribe
                                    ? "Detectado"
                                    : "Revisar"}
                            </span>
                        </div>

                        {/* OPEN COUNTER */}

                        <div className={styles.salesforceCheck}>
                            <div
                                className={
                                    salesforceChecks.openTracking
                                        ? styles.salesforceSuccessIcon
                                        : styles.salesforceWarningIcon
                                }
                            >
                                {salesforceChecks.openTracking ? "✓" : "!"}
                            </div>

                            <div className={styles.salesforceCheckBody}>
                                <strong>Open tracking</strong>

                                <p>
                                    {salesforceChecks.openTracking
                                        ? "Tag opencounter identificada no HTML."
                                        : "A tag opencounter não foi encontrada. O tracking de abertura pode não funcionar."}
                                </p>
                            </div>

                            <span
                                className={
                                    salesforceChecks.openTracking
                                        ? styles.salesforceSuccessBadge
                                        : styles.salesforceWarningBadge
                                }
                            >
                                {salesforceChecks.openTracking
                                    ? "Detectado"
                                    : "Revisar"}
                            </span>
                        </div>
                    </div>
                </section>

                {/* SPAM */}

                {data.spamIssues.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Spam</h3>

                                <span>
                                    Risco {data.spamLevel || "desconhecido"}
                                </span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.spamIssues.length}
                            </div>
                        </div>

                        <div className={styles.issues}>
                            {data.spamIssues.map((issue, index) => (
                                <Issue
                                    key={`${issue.rule}-${index}`}
                                    issue={issue}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* COMPATIBILIDADE */}

                {data.compatibilityIssues.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Compatibilidade</h3>

                                <span>
                                    {provider === "all"
                                        ? "Problemas encontrados entre provedores"
                                        : "Problemas para o provedor selecionado"}
                                </span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.compatibilityIssues.length}
                            </div>
                        </div>

                        <div className={styles.issues}>
                            {data.compatibilityIssues.map((issue, index) => (
                                <Issue
                                    key={`${issue.rule}-${index}`}
                                    issue={issue}
                                    showClient
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* RESPONSIVIDADE */}

                {data.responsiveIssues.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Responsividade</h3>

                                <span>Layout em telas menores</span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.responsiveIssues.length}
                            </div>
                        </div>

                        <div className={styles.issues}>
                            {data.responsiveIssues.map((issue, index) => (
                                <Issue
                                    key={`${issue.rule}-${index}`}
                                    issue={issue}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* ACESSIBILIDADE */}

                {(data.accessibilityErrors.length > 0 ||
                    data.accessibilityWarnings.length > 0 ||
                    data.inaccessibleLinksCount > 0) && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Acessibilidade</h3>

                                <span>Estrutura e navegação</span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.accessibilityErrors.length +
                                    data.accessibilityWarnings.length +
                                    (data.inaccessibleLinksCount > 0 ? 1 : 0)}
                            </div>
                        </div>

                        <div className={styles.issues}>
                            {data.accessibilityErrors.map((issue, index) => (
                                <Issue
                                    key={`error-${issue.rule}-${index}`}
                                    issue={issue}
                                />
                            ))}

                            {data.accessibilityWarnings.map((issue, index) => (
                                <Issue
                                    key={`warning-${issue.rule}-${index}`}
                                    issue={issue}
                                />
                            ))}

                            {data.inaccessibleLinksCount > 0 && (
                                <Issue
                                    issue={{
                                        severity: "error",

                                        rule: "link-no-accessible-name",

                                        message: `${data.inaccessibleLinksCount} links não possuem nome acessível.`,
                                    }}
                                />
                            )}
                        </div>
                    </section>
                )}

                {/* LINKS */}

                {(data.placeholderLinksCount > 0 || data.totalLinks > 0) && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Links</h3>

                                <span>{data.totalLinks} links encontrados</span>
                            </div>
                        </div>

                        <div className={styles.linkStats}>
                            <div>
                                <strong>{data.totalLinks}</strong>

                                <span>Total</span>
                            </div>

                            <div>
                                <strong>{data.httpsCount}</strong>

                                <span>HTTPS</span>
                            </div>

                            <div>
                                <strong>{data.placeholderLinksCount}</strong>

                                <span>Placeholders</span>
                            </div>
                        </div>

                        {data.placeholderLinksCount > 0 && (
                            <div className={styles.linkWarning}>
                                <span>!</span>

                                <p>
                                    Existem{" "}
                                    <strong>
                                        {data.placeholderLinksCount}
                                    </strong>{" "}
                                    links usando <code>#</code> como destino.
                                </p>
                            </div>
                        )}
                    </section>
                )}

                {/* RESUMO */}

                <section className={styles.section}>
                    <div className={styles.sectionHeader}>
                        <div>
                            <h3>Resumo do email</h3>

                            <span>Informações gerais</span>
                        </div>
                    </div>

                    <div className={styles.emailStats}>
                        <div>
                            <span>Tamanho</span>

                            <strong>{data.htmlSize}</strong>
                        </div>

                        <div>
                            <span>Imagens</span>

                            <strong>{data.imageCount}</strong>
                        </div>

                        <div>
                            <span>Links</span>

                            <strong>{data.totalLinks}</strong>
                        </div>

                        <div>
                            <span>Clipping</span>

                            <strong>
                                {data.clipped ? "Detectado" : "Não detectado"}
                            </strong>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};

const Issue = ({ issue, showClient = false }) => {
    const severity = issue.severity || "info";

    return (
        <div className={styles.issue}>
            <div
                className={`${styles.issueIcon} ${styles[`issue${severity}`]}`}
            >
                {getIssueIcon(severity)}
            </div>

            <div className={styles.issueBody}>
                <div className={styles.issueTop}>
                    <strong>
                        {issue.rule
                            ? issue.rule.replaceAll("-", " ")
                            : getSeverityLabel(severity)}
                    </strong>

                    {showClient && issue.client && (
                        <span className={styles.client}>{issue.client}</span>
                    )}
                </div>

                {issue.message && <p>{issue.message}</p>}

                {issue.suggestion && (
                    <div className={styles.suggestion}>{issue.suggestion}</div>
                )}
            </div>
        </div>
    );
};

export default Check;
