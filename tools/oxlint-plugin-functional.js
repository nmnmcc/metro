/**
 * Pragmatic functional-style rules for Oxlint (ESLint-compatible JS plugin API). They are syntax-only, so no
 * type information is needed.
 *
 * - `no-let`: no module-level `let` (shared mutable state). `let` inside functions is allowed for contained
 *   local mutation, and in `for` loop heads.
 * - `no-classes`: use functions and closures.
 * - `no-this`: no `this`-based state.
 */

/** @typedef {{ type: string; kind?: string; parent?: AstNode; init?: AstNode; left?: AstNode }} AstNode */
/** @typedef {{ report: (descriptor: { node: AstNode; messageId: string }) => void }} RuleContext */

const functionTypes = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

/**
 * @param {AstNode} node The node to test.
 * @returns {boolean} Whether `node` is nested in a function.
 */
const insideFunction = (node) => {
  for (let current = node.parent; current; current = current.parent) {
    if (functionTypes.has(current.type)) return true;
  }
  return false;
};

/**
 * @param {AstNode} node A variable declaration.
 * @returns {boolean} Whether it is the head of a `for`, `for…of` or `for…in` loop.
 */
const isLoopHead = (node) => {
  const { parent } = node;
  if (!parent) return false;
  if (parent.type === "ForStatement") return parent.init === node;
  return (parent.type === "ForOfStatement" || parent.type === "ForInStatement") && parent.left === node;
};

const plugin = {
  meta: { name: "functional" },
  rules: {
    "no-let": {
      meta: { type: "suggestion", messages: { let: "Use `const`; module-level mutable bindings are not allowed." } },
      /** @param {RuleContext} context The rule context. */
      create: (context) => ({
        /** @param {AstNode} node A variable declaration. */
        VariableDeclaration: (node) => {
          if (node.kind === "let" && !insideFunction(node) && !isLoopHead(node))
            context.report({ node, messageId: "let" });
        },
      }),
    },
    "no-classes": {
      meta: { type: "suggestion", messages: { class: "Use functions and closures instead of classes." } },
      /** @param {RuleContext} context The rule context. */
      create: (context) => {
        /** @param {AstNode} node A class node. */
        const report = (node) => context.report({ node, messageId: "class" });
        return { ClassDeclaration: report, ClassExpression: report };
      },
    },
    "no-this": {
      meta: { type: "suggestion", messages: { this: "Avoid `this`; pass state explicitly." } },
      /** @param {RuleContext} context The rule context. */
      create: (context) => ({
        /** @param {AstNode} node A `this` expression. */
        ThisExpression: (node) => context.report({ node, messageId: "this" }),
      }),
    },
  },
};

export default plugin;
