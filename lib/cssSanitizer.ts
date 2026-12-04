import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
export function sanitizeCSS(css: string): string {
  if (css.length > 100000) throw Error('Stylesheet is too large (100 KB maximum).');
  // Reject escaped tokens, comments obfuscating values, external resource loads, and executable legacy CSS.
  if (
    /\\|@import|url\s*\(|expression\s*\(|javascript\s*:|behavior\s*:|-moz-binding|image-set\s*\(/i.test(
      css.replace(/\/\*[\s\S]*?\*\//g, ''),
    )
  )
    throw Error('External resources, imports, escapes, and executable CSS are not allowed.');
  const root = postcss.parse(css);
  root.walkAtRules((rule) => {
    if (!['media', 'supports', 'container'].includes(rule.name.toLowerCase()))
      throw Error(`@${rule.name} is not allowed.`);
  });
  root.walkDecls((decl) => {
    if (
      ['position', 'z-index', 'inset', 'top', 'left', 'right', 'bottom', 'pointer-events'].includes(
        decl.prop.toLowerCase(),
      )
    )
      throw Error(`${decl.prop} is restricted to protect editor controls.`);
    if (/fixed|sticky|url\s*\(|expression/i.test(decl.value)) throw Error('Unsafe CSS value.');
  });
  root.walkRules((rule) => {
    rule.selector = selectorParser((selectors) => {
      selectors.each((selector) => {
        selector.prepend(selectorParser.combinator({ value: ' ' }));
        selector.prepend(selectorParser.className({ value: 'vellum-theme-scope' }));
      });
    }).processSync(rule.selector);
  });
  return root.toString();
}
