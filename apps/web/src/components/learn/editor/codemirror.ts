/**
 * Everything CodeMirror, in one module that lesson blocks load with a
 * dynamic `import()`, so none of it is in the page's first JavaScript.
 * Colours and metrics come from CSS (`.lesson-code` in globals.css), the
 * same rules the server-rendered Shiki block uses, so the swap doesn't move.
 */
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
} from "@codemirror/commands";
import { rust } from "@codemirror/lang-rust";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  Compartment,
  EditorState,
  type Extension,
  Prec,
  StateEffect,
  StateField,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  lineNumbers,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

/** Lezer tags onto the GitHub palette Shiki uses (`--code-*` in globals.css). */
const highlight = HighlightStyle.define([
  {
    tag: [
      t.keyword,
      t.definitionKeyword,
      t.moduleKeyword,
      t.modifier,
      t.controlKeyword,
      t.operatorKeyword,
      t.self,
      t.operator,
      t.updateOperator,
      t.arithmeticOperator,
      t.logicOperator,
      t.bitwiseOperator,
      t.compareOperator,
      t.definitionOperator,
      t.derefOperator,
      t.punctuation,
      t.special(t.variableName),
    ],
    color: "var(--code-keyword)",
  },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.definition(t.variableName)),
      t.function(t.propertyName),
      t.namespace,
      t.typeName,
      t.macroName,
    ],
    color: "var(--code-entity)",
  },
  { tag: [t.bool, t.integer, t.float], color: "var(--code-constant)" },
  {
    tag: [t.string, t.character, t.special(t.string)],
    color: "var(--code-string)",
  },
  { tag: [t.lineComment, t.blockComment], color: "var(--code-comment)" },
]);

/** Metrics from `.lesson-code` in globals.css, shared with the Shiki block. */
const theme = EditorView.theme({
  "&": {
    color: "var(--code-text)",
    backgroundColor: "transparent",
    fontSize: "var(--lc-font-size)",
    // Long programs scroll inside, so Run stays near the code.
    maxHeight: "var(--lc-max-height)",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "var(--lc-line-height)",
    overflow: "auto",
    overscrollBehavior: "contain",
  },
  // Wrapped lines continue under their own indent, not at column 0.
  ".cm-lineWrapping .cm-hang": {
    paddingLeft: "calc(var(--indent) * 1ch)",
    textIndent: "calc(var(--indent) * -1ch)",
  },
  // No break between the indent and the first token, so a long first token
  // can't leave the first row empty.
  ".cm-lineWrapping .cm-indent": { whiteSpace: "pre" },
  ".cm-content": {
    padding: "var(--lc-pad-y) 0",
    caretColor: "var(--site-text)",
  },
  ".cm-line": { padding: "0 var(--lc-pad-x) 0 0" },
  ".cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
    color: "var(--site-text-tertiary)",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    boxSizing: "border-box",
    minWidth: "var(--lc-gutter)",
    padding: "0 var(--lc-pad-x) 0 0",
  },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--site-text)" },
  ".cm-target-line, .cm-marked-line": {
    backgroundColor: "var(--site-accent-subtle)",
    boxShadow: "inset 2px 0 var(--site-accent)",
  },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "var(--site-bg-tertiary)",
  },
});

/** Marks the line "Go to line" jumped to, until the next edit. */
const markLine = StateEffect.define<number | null>();
const targetLine = StateField.define({
  create: () => Decoration.none,
  update(marks, tr) {
    if (tr.docChanged) return Decoration.none;
    for (const e of tr.effects) {
      if (e.is(markLine)) {
        if (e.value === null) return Decoration.none;
        const line = tr.state.doc.line(e.value);
        return Decoration.set(
          Decoration.line({ class: "cm-target-line" }).range(line.from),
        );
      }
    }
    return marks.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** Lines marked from outside, e.g. where a solution differs. */
const markLines = StateEffect.define<number[]>();
const markedLines = StateField.define({
  create: () => Decoration.none,
  update(marks, tr) {
    for (const e of tr.effects) {
      if (e.is(markLines)) {
        const { doc } = tr.state;
        return Decoration.set(
          e.value
            .filter((n) => n >= 1 && n <= doc.lines)
            .map((n) =>
              Decoration.line({ class: "cm-marked-line" }).range(
                doc.line(n).from,
              ),
            ),
          true,
        );
      }
    }
    return marks.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const indentMark = Decoration.mark({ class: "cm-indent" });

/** A hanging indent for each visible line that starts with whitespace. */
function hangingIndents(view: EditorView): DecorationSet {
  const marks = [];
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to;) {
      const line = view.state.doc.lineAt(pos);
      const indent = /^[ \t]*/.exec(line.text)?.[0] ?? "";
      if (indent.length > 0 && indent.length < line.length) {
        const width = indent.replace(/\t/g, "    ").length;
        marks.push(
          Decoration.line({
            attributes: { class: "cm-hang", style: `--indent: ${width}` },
          }).range(line.from),
          indentMark.range(line.from, line.from + indent.length),
        );
      }
      pos = line.to + 1;
    }
  }
  return Decoration.set(marks, true);
}

const hangingIndent = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = hangingIndents(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = hangingIndents(update.view);
      }
    }
  },
  { decorations: (v) => v.decorations },
);

/** Narrow screens wrap long lines; a sideways scroll inside a page is hard on a phone. */
const narrow = () => window.matchMedia("(max-width: 639px)").matches;
const coarse = () => window.matchMedia("(pointer: coarse)").matches;

export type EditorOptions = {
  parent: HTMLElement;
  doc: string;
  /** Accessible name, e.g. "Rust code, exercise". */
  label: string;
  /** Id of the visible "Esc, then Tab" hint. */
  describedBy?: string;
  readOnly?: boolean;
  onChange?: (code: string) => void;
  /** Ctrl/Cmd+Enter. */
  onRun?: () => void;
};

export type EditorHandle = {
  view: EditorView;
  code(): string;
  /** Replaces the whole document; one undo step unless `history` is false. */
  replace(code: string, opts?: { history?: boolean }): void;
  /** Moves the cursor to a line (and column) and shows it. */
  goTo(line: number, column?: number | null): void;
  /** Marks these lines, replacing any marked before. */
  mark(lines: number[]): void;
  undo(): void;
  destroy(): void;
};

export function createEditor(options: EditorOptions): EditorHandle {
  const wrapping = new Compartment();
  const extensions: Extension[] = [
    lineNumbers(),
    theme,
    syntaxHighlighting(highlight),
    rust(),
    targetLine,
    markedLines,
    hangingIndent,
    wrapping.of(narrow() ? EditorView.lineWrapping : []),
    EditorView.contentAttributes.of({
      "aria-label": options.label,
      ...(options.describedBy && { "aria-describedby": options.describedBy }),
      // Phone keyboards' autocorrect and capitals mangle code.
      autocapitalize: "off",
      autocorrect: "off",
      spellcheck: "false",
    }),
  ];
  if (options.readOnly) {
    extensions.push(
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
    );
  } else {
    extensions.push(
      history(),
      indentOnInput(),
      bracketMatching(),
      // Above the default keymap, which binds Mod-Enter to "insert blank line".
      Prec.highest(
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              options.onRun?.();
              return true;
            },
          },
        ]),
      ),
      keymap.of([
        ...(coarse() ? [] : closeBracketsKeymap),
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) options.onChange?.(update.state.doc.toString());
      }),
    );
    // Auto-closing fights phone keyboards' composition.
    if (!coarse()) extensions.push(closeBrackets());
  }

  const view = new EditorView({
    parent: options.parent,
    state: EditorState.create({ doc: options.doc, extensions }),
  });

  const media = window.matchMedia("(max-width: 639px)");
  const onMedia = () =>
    view.dispatch({
      effects: wrapping.reconfigure(
        media.matches ? EditorView.lineWrapping : [],
      ),
    });
  media.addEventListener("change", onMedia);
  // The font size follows the pointer type (CSS); re-measure when it flips.
  const pointer = window.matchMedia("(pointer: coarse)");
  const onPointer = () => view.requestMeasure();
  pointer.addEventListener("change", onPointer);

  return {
    view,
    code: () => view.state.doc.toString(),
    replace(code, opts = {}) {
      if (opts.history === false) {
        // A fresh state: a restored draft isn't an edit to undo.
        view.setState(EditorState.create({ doc: code, extensions }));
        return;
      }
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: code },
      });
    },
    goTo(line, column) {
      const doc = view.state.doc;
      const n = Math.min(Math.max(line, 1), doc.lines);
      const l = doc.line(n);
      const pos = Math.min(l.from + Math.max((column ?? 1) - 1, 0), l.to);
      view.dispatch({
        selection: { anchor: pos },
        effects: [
          markLine.of(n),
          EditorView.scrollIntoView(pos, { y: "center" }),
        ],
      });
      view.focus();
    },
    mark: (lines) => view.dispatch({ effects: markLines.of(lines) }),
    undo: () => {
      undo(view);
      view.focus();
    },
    destroy() {
      media.removeEventListener("change", onMedia);
      pointer.removeEventListener("change", onPointer);
      view.destroy();
    },
  };
}
