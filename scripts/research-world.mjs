export function researchWorld(html, game) {
  if (html.includes('data-research-world=') || !/<body\b/i.test(html)) return html;
  return html
    .replace(/<body\b/i, `<body data-research-world="${game}"`)
    .replace('</head>', '<link rel="stylesheet" href="/assets/research-world.css"></head>');
}
