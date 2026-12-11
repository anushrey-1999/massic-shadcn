import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, posix } from "node:path";
import ts from "typescript";

const args = process.argv.slice(2);
if (args.length !== 0 && (args.length !== 2 || args[0] !== "--base")) {
  console.error("Usage: npm run check:ui -- [--base <git-ref>]");
  process.exit(2);
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
process.chdir(git("rev-parse", "--show-toplevel").trim());
const base = git("rev-parse", "--verify", "--end-of-options", `${args[1] ?? "HEAD"}^{commit}`).trim();
const changed = git("diff", "--name-only", "-z", "--no-renames", "--diff-filter=ACMT", base, "--", "src");
const untracked = git("ls-files", "-z", "--others", "--exclude-standard", "--", "src");
const files = [...new Set((changed + untracked).split("\0"))].filter(
  (file) => /^src\/.*\.[cm]?[jt]sx?$/.test(file)
);
const guideChanged = git("diff", "--name-only", base, "--", "docs/massic-ui-style-guide.md").length > 0;

const intrinsicControls = new Set(["button", "input", "select", "textarea", "table"]);
const tabRoles = new Set(["tab", "tablist", "tabpanel"]);
const appearance = /^!?(?:rounded(?:-|$)|shadow(?:-|$)|border(?:-|$)|bg-|ring(?:-|$)|outline(?:-|$)|font-|text-(?:xs|sm|base|lg|xl|\d+xl|\[)|(?:min-|max-)?h-|size-|p[xytrblse]?-)/;
const nativeInputTypes = new Set(["hidden", "file"]);

function attribute(node, name) {
  return node.attributes.properties.find((prop) =>
    ts.isJsxAttribute(prop) && prop.name.getText() === name
  )?.initializer;
}

function staticAttribute(node, name) {
  const value = attribute(node, name);
  if (value && ts.isStringLiteral(value)) return value.text;
  if (value && ts.isJsxExpression(value) && value.expression && ts.isStringLiteralLike(value.expression)) {
    return value.expression.text;
  }
}

function componentModule(file, specifier) {
  const resolved = specifier.startsWith(".")
    ? posix.normalize(posix.join(dirname(file), specifier))
    : specifier.replace(/^@\//, "src/");
  return /^src\/components\/(?:ui|filter-table)(?:\/|$)/.test(resolved);
}

function violations(file, contents) {
  const source = ts.createSourceFile(file, contents, ts.ScriptTarget.Latest, true);
  const sharedPrimitive = file.startsWith("src/components/ui/");
  const sharedComponents = new Set();
  const sharedNamespaces = new Set();
  const classVariables = new Map();
  const found = [];

  function report(node, message) {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    found.push({ line: line + 1, message });
  }

  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
    const name = node.moduleSpecifier.text;
    if (!sharedPrimitive && /^(?:@radix-ui\/|radix-ui$|@base-ui\/|@animate-ui\/|react-aria-components$|@ark-ui\/|@headlessui\/)/.test(name)
      && !node.importClause?.isTypeOnly) {
      report(node, `Use Massic's shared components instead of importing ${name} in a feature.`);
    }
    if (!componentModule(file, name)) continue;
    const clause = node.importClause;
    if (clause?.name) sharedComponents.add(clause.name.text);
    const bindings = clause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) sharedComponents.add(element.name.text);
    } else if (bindings && ts.isNamespaceImport(bindings)) {
      sharedNamespaces.add(bindings.name.text);
    }
  }

  function collectConstants(node) {
    if (ts.isVariableDeclarationList(node) && node.flags & ts.NodeFlags.Const) {
      for (const { name, initializer } of node.declarations) {
        if (!ts.isIdentifier(name) || !initializer) continue;
        // Only resolve names that are unambiguous within this file.
        classVariables.set(name.text, classVariables.has(name.text) ? null : initializer);
      }
    }
    ts.forEachChild(node, collectConstants);
  }

  function readClasses(node, classes, seen = new Set()) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      for (const token of node.text.split(/\s+/)) {
        const utility = token.split(/:(?![^\[]*\])/).at(-1);
        if (appearance.test(utility)) classes.add(token);
      }
    } else if (ts.isIdentifier(node)) {
      const initializer = classVariables.get(node.text);
      if (initializer && !seen.has(initializer)) {
        seen.add(initializer);
        readClasses(initializer, classes, seen);
      }
    } else {
      ts.forEachChild(node, (child) => readClasses(child, classes, seen));
    }
  }

  function visit(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "cva") {
      if (!sharedPrimitive) {
        report(node, "Define component variants in the shared UI layer.");
      } else if (!guideChanged) {
        const config = node.arguments[1];
        const variants = config && ts.isObjectLiteralExpression(config)
          ? config.properties.find((prop) => ts.isPropertyAssignment(prop) && prop.name.getText() === "variants")
          : undefined;
        if (variants && ts.isObjectLiteralExpression(variants.initializer)) {
          for (const group of variants.initializer.properties) {
            if (!ts.isPropertyAssignment(group) || !ts.isObjectLiteralExpression(group.initializer)) continue;
            for (const option of group.initializer.properties) {
              if (ts.isPropertyAssignment(option)) {
                report(option, `Document the shared ${group.name.getText()} option "${option.name.getText()}" in the Massic guide.`);
              }
            }
          }
        }
      }
    }
    if (!sharedPrimitive && (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))) {
      const name = node.tagName.getText(source);
      const type = staticAttribute(node, "type");
      if (intrinsicControls.has(name) && !(name === "input" && nativeInputTypes.has(type))) {
        report(node, `Use a shared Massic component for <${name}>.`);
      }
      const role = staticAttribute(node, "role");
      if (tabRoles.has(role) && /^[a-z][\w-]*$/.test(name)) {
        report(node, `Use the shared Tabs components for role="${role}".`);
      }
      const value = attribute(node, "className");
      if (value) {
        const classes = new Set();
        readClasses(value, classes);
        const usesSharedComponent = sharedComponents.has(name) || sharedNamespaces.has(name.split(".")[0]);
        for (const token of classes) {
          if (/(?:^|[:-])focus(?:-visible|-within)?:!?ring(?:$|-(?!0$))/.test(token)) {
            report(node, `Use the shared focus border instead of "${token}".`);
          } else if (usesSharedComponent) {
            report(node, `<${name}> overrides shared appearance with "${token}". Use an approved variant.`);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  collectConstants(source);
  visit(source);
  return found;
}

let failures = 0;
for (const file of files) {
  const previous = spawnSync("git", ["show", `${base}:${file}`], { encoding: "utf8" });
  const allowance = new Map();
  if (previous.status === 0) {
    for (const { message } of violations(file, previous.stdout)) {
      allowance.set(message, (allowance.get(message) ?? 0) + 1);
    }
  }
  for (const { line, message } of violations(file, readFileSync(file, "utf8"))) {
    if (allowance.get(message) > 0) {
      allowance.set(message, allowance.get(message) - 1);
    } else {
      console.error(`${file}:${line} ${message}`);
      failures++;
    }
  }
}

if (failures) {
  console.error(`Massic UI check found ${failures} new violations. See docs/massic-ui-style-guide.md.`);
  process.exitCode = 1;
} else {
  console.log(`Massic UI check passed for ${files.length} changed source files.`);
}
