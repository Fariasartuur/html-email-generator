import {
    calculateBlockWidths,
    calculateSingleWidth
} from "../utils/rounding.js";

import { buildLink } from "./utmBuilder.js";
import { renderSection, renderSectionPreview, replaceContentBlocksForPreview, splitLayout } from "./clientProfile.js";


const IMG_STYLE = (width) =>
    `display: block; max-width: ${width}px; min-width: ${width}px; width: 100%;`;

/**
 * Escapa texto livre para uso dentro de um atributo entre aspas duplas.
 * Usado só no alt: src/href podem conter AMPscript (%%=...=%%) com aspas,
 * que o SFMC precisa receber intactas.
 */
function escapeAttr(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function renderImage(image, width) {
    const style = IMG_STYLE(width);
    const alt = escapeAttr(image.alt || "");

    return [
        `        <img`,
        `            src="${image.url}"`,
        `            alt="${alt}"`,
        `            width="${width}"`,
        `            style="${style}"`,
        `        />`
    ].join("\n");
}


/**
 * Gera o link envolvendo a imagem.
 */
function renderLinkedImage(image, width, projectSettings) {
    const href = buildLink(image.link, projectSettings);
    const imgTag = renderImage(image, width);

    if (href === "#" && image.link?.mode === "none") {
        return [
            `    <a href="#">`,
            imgTag,
            `    </a>`
        ].join("\n");
    }

    return [
        `    <a`,
        `        href="${href}"`,
        `        target="_blank"`,
        `    >`,
        imgTag,
        `    </a>`
    ].join("\n");
}


/**
 * Gera o HTML de uma única <img> envolvida por <a>,
 * dentro de um <td>.
 */
function renderImageCell(image, width, projectSettings) {
    const linkedImg = renderLinkedImage(
        image,
        width,
        projectSettings
    );

    return [
        `<td width="${width}">`,
        linkedImg,
        `</td>`
    ].join("\n");
}


/**
 * Adiciona indentação em todas as linhas de um HTML.
 */
function indent(html, spaces = 4) {
    const padding = " ".repeat(spaces);

    return html
        .split("\n")
        .map((line) => `${padding}${line}`)
        .join("\n");
}


/**
 * Gera o HTML de um bloco inteiro
 * (uma <table> com uma <tr>, contendo 1+ <td>).
 */
function renderBlock(block, projectSettings) {

    if (block.type === "amp") {
        return block.content || "";
    }

    if (block.type === "raw-html") {
        return block.content || "";
    }

    if (block.type === "single") {

        const image = block.images?.[0];

        if (!image) {
            return "";
        }

        const width = calculateSingleWidth(
            block.targetWidth
        );

        const cell = renderImageCell(
            image,
            width,
            projectSettings
        );

        return [
            `<table cellpadding="0" cellspacing="0" width="${block.targetWidth}" align="center">`,
            `    <tr>`,
            indent(cell, 8),
            `    </tr>`,
            `</table>`
        ].join("\n");
    }

    if (block.type === "group") {

        if (!block.images || block.images.length === 0) {
            return "";
        }

        const originalWidths = block.images.map(
            (img) => img.originalWidth || 0
        );

        const { widths } = calculateBlockWidths(
            originalWidths,
            block.sourceWidth,
            block.targetWidth
        );

        const cells = block.images
            .map((image, index) =>
                indent(
                    renderImageCell(
                        image,
                        widths[index],
                        projectSettings
                    ),
                    8
                )
            )
            .join("\n");

        return [
            `<table cellpadding="0" cellspacing="0" width="${block.targetWidth}" align="center">`,
            `    <tr>`,
            cells,
            `    </tr>`,
            `</table>`
        ].join("\n");
    }

    return "";
}


/** O header/footer/layout do perfil já tem a tag de open tracking? Evita duplicar. */
function hasOwnOpenCounter(profile) {
    const htmls = [
        ...["header", "footer"].filter((key) => profile?.[key]?.type === "html").map((key) => profile[key].html),
        profile?.layout?.html || "",
    ];
    return htmls.some((html) => /name=["']opencounter["']/i.test(html));
}

/**
 * Gera o HTML final do projeto.
 *
 * Estrutura: blocos AMP no topo, depois a tabela principal com
 * header do perfil + blocos + footer do perfil + tag de open tracking.
 *
 * @param {object} project
 * @param {{ preview?: boolean }} [options]
 *   preview: troca blocos do SFMC (ContentBlockByKey/Name/ID, em qualquer parte
 *   do HTML) por uma faixa indicativa, já que eles só existem dentro do SFMC.
 *   Nunca use no HTML que vai para o SFMC.
 *
 * Com layout no perfil, o resultado é layout-antes + (AMP + tabela) + layout-depois.
 */
export function generateHtml(project, options = {}) {
    const { preview = false } = options;
    const width = project.settings.defaultWidth;

    const ampBlocks = project.blocks
        .filter((block) => block.type === "amp")
        .map((block) => block.content || "")
        .filter(Boolean)
        .join("\n\n");

    const section = (key, label) => {
        const data = project.profile?.[key];
        return preview ? renderSectionPreview(data, label, width) : renderSection(data);
    };

    const bodyBlocks = [
        section("header", `Header ${project.profile?.name || ""}`.trim()),
        ...project.blocks
            .filter((block) => block.type !== "amp")
            .map((block) => renderBlock(block, project.settings)),
        section("footer", `Footer ${project.profile?.name || ""}`.trim()),
    ]
        .filter(Boolean)
        .map((html) => indent(html, 8))
        .join("\n\n");

    const bodyHtml = [
        `<table cellpadding="0" cellspacing="0" width="${width}" align="center">`,
        `    <tr>`,
        `        <td>`,
        bodyBlocks,
        ...(hasOwnOpenCounter(project.profile)
            ? []
            : [`        <custom name="opencounter" type="tracking" />`]),
        `        </td>`,
        `    </tr>`,
        `</table>`
    ].join("\n");

    const email = ampBlocks ? [ampBlocks, "", bodyHtml].join("\n") : bodyHtml;

    // Layout do perfil: a "casca" do documento em volta do email ({{EMAIL}}).
    const layout = splitLayout(project.profile?.layout);
    const html = layout ? `${layout[0]}${email}${layout[1]}` : email;

    return preview ? replaceContentBlocksForPreview(html, width) : html;
}
