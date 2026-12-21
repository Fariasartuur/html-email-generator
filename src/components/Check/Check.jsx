import { useEffect, useMemo, useState } from "react";
import { auditEmail } from "@emailens/engine";

import styles from "./Check.module.css";
import {
    PROVIDERS,
    getSeverityLabel,
    getIssueIcon,
    normalizeProvider,
    uniqueIssues,
} from "../../utils/checkUtils.js";
import { refineAudit } from "../../utils/sfmcAudit.js";

const UNSUB_STATUS = {
    found: { ok: true, badge: "Detectado", text: "Link de descadastro do SFMC identificado no HTML." },
    profileCenter: { ok: true, badge: "Central", text: "Descadastro pela central de preferências (%%profile_center_url%%)." },
    contentBlock: { ok: true, badge: "No bloco", text: "Não está no HTML, mas há bloco do SFMC (ContentBlockByKey) — normalmente o footer traz o descadastro. Confira no bloco." },
    missing: { ok: false, badge: "Revisar", text: "Nenhum descadastro do SFMC (%%unsub_center_url%% ou %%profile_center_url%%) foi identificado." },
};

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

    const data = useMemo(() => {
        if (!result) {
            return null;
        }

        // Ajuste ao padrão SFMC: tira falsos positivos e recalcula as notas
        const refined = refineAudit(result, html);

        const compatibilityIssues = uniqueIssues(
            refined.compatibility.filter(
                (issue) => provider === "all" || normalizeProvider(issue.client) === provider,
            ),
            (issue) =>
                `${issue.client}-${issue.property}-${issue.rule}-${issue.message}`,
        );

        const links = result.links?.links || [];

        const placeholderLinksCount = links.filter(
            (link) => link.isPlaceholder || link.href === "#",
        ).length;

        const httpsCount = links.filter((link) =>
            link.href?.startsWith("https://"),
        ).length;

        const salesforceWarnings = [];

        if (refined.sfmc.unsubscribe === "missing") {
            salesforceWarnings.push({ severity: "warning", rule: "salesforce-unsubscribe" });
        }

        if (!refined.sfmc.openTracking) {
            salesforceWarnings.push({ severity: "warning", rule: "salesforce-opencounter" });
        }

        const visibleIssues = [
            ...refined.spam.issues,
            ...compatibilityIssues,
            ...refined.responsive,
            ...refined.accessibility.errors,
            ...refined.accessibility.warnings,
            ...refined.pattern,
            ...salesforceWarnings,
        ];

        const errors = visibleIssues.filter((issue) => issue.severity === "error").length;
        const warnings = visibleIssues.filter((issue) => issue.severity === "warning").length;

        return {
            sfmc: refined.sfmc,
            compatibilityIssues,
            responsiveIssues: refined.responsive,
            spamIssues: refined.spam.issues,
            accessibilityErrors: refined.accessibility.errors,
            accessibilityWarnings: refined.accessibility.warnings,
            reminders: refined.reminders,
            patternIssues: refined.pattern,
            placeholderLinksCount,
            httpsCount,
            totalLinks: result.links?.totalLinks || links.length,
            errors,
            warnings,
            htmlSize: result.size?.humanSize || "-",
            imageCount: result.images?.total || 0,
            clipped: result.size?.clipped ?? false,
            spamScore: refined.spam.score,
            spamLevel: refined.spam.level,
            accessibilityScore: refined.accessibility.score,
        };
    }, [result, provider, html]);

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

                            <span>Validações específicas do SFMC</span>
                        </div>

                        <div className={styles.salesforceLogo}>SFMC</div>
                    </div>

                    <div className={styles.salesforceChecks}>
                        <SfmcCheck
                            ok={UNSUB_STATUS[data.sfmc.unsubscribe].ok}
                            title="Descadastro"
                            text={UNSUB_STATUS[data.sfmc.unsubscribe].text}
                            badge={UNSUB_STATUS[data.sfmc.unsubscribe].badge}
                        />

                        <SfmcCheck
                            ok={data.sfmc.physicalAddress}
                            title="Endereço do remetente"
                            text={
                                data.sfmc.physicalAddress
                                    ? "Variáveis %%Member_Addr%% / %%Member_City%% encontradas (o SFMC preenche no envio)."
                                    : "Não encontrei %%Member_Addr%% no HTML. Se o endereço estiver num bloco do SFMC, tudo bem."
                            }
                            badge={data.sfmc.physicalAddress ? "Detectado" : "Revisar"}
                        />

                        {/* OPEN COUNTER */}

                        <div className={styles.salesforceCheck}>
                            <div
                                className={
                                    data.sfmc.openTracking
                                        ? styles.salesforceSuccessIcon
                                        : styles.salesforceWarningIcon
                                }
                            >
                                {data.sfmc.openTracking ? "✓" : "!"}
                            </div>

                            <div className={styles.salesforceCheckBody}>
                                <strong>Open tracking</strong>

                                <p>
                                    {data.sfmc.openTracking
                                        ? "Tag opencounter identificada no HTML."
                                        : "A tag opencounter não foi encontrada. O tracking de abertura pode não funcionar."}
                                </p>
                            </div>

                            <span
                                className={
                                    data.sfmc.openTracking
                                        ? styles.salesforceSuccessBadge
                                        : styles.salesforceWarningBadge
                                }
                            >
                                {data.sfmc.openTracking
                                    ? "Detectado"
                                    : "Revisar"}
                            </span>
                        </div>
                    </div>
                </section>

                {/* PADRÃO DO EMAIL */}

                {data.patternIssues.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Padrão do email</h3>

                                <span>Variáveis, larguras e imagens</span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.patternIssues.length}
                            </div>
                        </div>

                        <div className={styles.issues}>
                            {data.patternIssues.map((issue, index) => (
                                <Issue key={`${issue.rule}-${index}`} issue={issue} />
                            ))}
                        </div>
                    </section>
                )}

                {/* LEMBRETES */}

                {data.reminders.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Lembretes</h3>

                                <span>Não contam como erro</span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.reminders.length}
                            </div>
                        </div>

                        <div className={styles.issues}>
                            {data.reminders.map((issue, index) => (
                                <Issue key={`${issue.rule}-${index}`} issue={issue} />
                            ))}
                        </div>
                    </section>
                )}

                {/* SPAM */}

                {data.spamIssues.length > 0 && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Spam</h3>

                                <span>
                                    Risco {data.spamLevel || "desconhecido"} · nota {data.spamScore}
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
                    data.accessibilityWarnings.length > 0) && (
                    <section className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h3>Acessibilidade</h3>

                                <span>Estrutura e navegação</span>
                            </div>

                            <div className={styles.sectionBadge}>
                                {data.accessibilityErrors.length +
                                    data.accessibilityWarnings.length}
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

const SfmcCheck = ({ ok, title, text, badge }) => (
    <div className={styles.salesforceCheck}>
        <div className={ok ? styles.salesforceSuccessIcon : styles.salesforceWarningIcon}>
            {ok ? "✓" : "!"}
        </div>

        <div className={styles.salesforceCheckBody}>
            <strong>{title}</strong>
            <p>{text}</p>
        </div>

        <span className={ok ? styles.salesforceSuccessBadge : styles.salesforceWarningBadge}>
            {badge}
        </span>
    </div>
);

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
