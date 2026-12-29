const fs = require("fs");
const path = require("path");

/**
 * `import { X } from "lucide-react-native"` pulls in all 1,700 icons, more than
 * half of the app's modules. This points each name at its own file instead.
 */
function lucideIconFiles({ types: t }) {
  const esm = path.join(path.dirname(require.resolve("lucide-react-native")), "../esm");
  const index = fs.readFileSync(path.join(esm, "lucide-react-native.mjs"), "utf8");
  const files = {};
  for (const [, names, file] of index.matchAll(/export \{([^}]+)\} from '\.\/(icons\/[^']+)'/g))
    for (const [, name] of names.matchAll(/default as (\w+)/g)) files[name] = path.join(esm, file);

  return {
    visitor: {
      ImportDeclaration(p) {
        const { node } = p;
        if (node.source.value !== "lucide-react-native" || node.importKind === "type") return;
        const isIcon = (s) => t.isImportSpecifier(s) && s.importKind !== "type" && files[s.imported.name];
        const icons = node.specifiers.filter(isIcon);
        if (!icons.length) return;
        const rest = node.specifiers.filter((s) => !isIcon(s));
        p.replaceWithMultiple([
          ...(rest.length ? [t.importDeclaration(rest, node.source)] : []),
          ...icons.map((s) => t.importDeclaration([t.importDefaultSpecifier(s.local)], t.stringLiteral(files[s.imported.name]))),
        ]);
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    plugins: [lucideIconFiles],
  };
};
