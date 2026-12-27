import { readFileSync } from "node:fs";
import { builtinRules } from "eslint/use-at-your-own-risk";

const GLOSSARY = new URL("docs/standards/naming.md", import.meta.url);

const EXTERNAL_CONSTRAINT = /^ External: \S/;
const FORMATTER = /^ prettier-ignore$/;

const bannedSynonyms = () =>
  new Map(
    readFileSync(GLOSSARY, "utf8")
      .split("\n")
      .map((line) => line.split("|").map((cell) => cell.trim()))
      .filter(([, term, , avoided]) => /^`\w+`$/.test(term) && avoided)
      .flatMap(([, term, , avoided]) =>
        avoided
          .split(",")
          .map((synonym) => /^`([a-z]+[A-Z]\w*)`$/.exec(synonym.trim())?.[1])
          .filter(Boolean)
          .map((synonym) => [synonym, term.replaceAll("`", "")]),
      ),
  );

const glossary = {
  create(context) {
    const terms = bannedSynonyms();
    if (terms.size === 0) {
      throw new Error(`No banned synonym found in ${GLOSSARY.pathname}`);
    }
    return {
      Identifier(node) {
        const term = terms.get(node.name);
        if (term) {
          context.report({
            node,
            message: `The glossary calls this "${term}", not "${node.name}". One concept, one name.`,
          });
        }
      },
    };
  },
};

const noComments = {
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const isAllowed =
            comment.type === "Line" &&
            (EXTERNAL_CONSTRAINT.test(comment.value) ||
              FORMATTER.test(comment.value));
          if (!isAllowed) {
            context.report({
              loc: comment.loc,
              message:
                'Name the thing or extract a function instead. The only comment allowed is one line on a constraint the code cannot show: "// External: ...".',
            });
          }
        }
      },
    };
  },
};

const noTemplateComments = {
  create(context) {
    return {
      Program() {
        const { sourceCode } = context;
        for (const { index } of sourceCode.text.matchAll(/<!--/g)) {
          context.report({
            loc: sourceCode.getLocFromIndex(index),
            message:
              "Delete the comment: a section worth naming is a component.",
          });
        }
      },
    };
  },
};

export default {
  rules: {
    glossary,
    "no-comments": noComments,
    "no-template-comments": noTemplateComments,
  },
};

const noRestrictedSyntax = builtinRules.get("no-restricted-syntax");

export const restrict = (name, { files, ignores = [], selectors }) => ({
  files,
  ignores,
  plugins: { [name]: { rules: { restricted: noRestrictedSyntax } } },
  rules: {
    [`${name}/restricted`]: [
      "error",
      ...selectors.map(([selector, message]) => ({ selector, message })),
    ],
  },
});
