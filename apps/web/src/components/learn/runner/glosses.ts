/**
 * One or two plain sentences per common error code, for readers who know
 * Python. Each one restates the first line of the code's page in the
 * official error index (doc.rust-lang.org/error_codes); check it there
 * before editing.
 */
const GLOSSES: Record<string, string> = {
  E0004:
    "A `match` is missing a case. Add an arm for the case the error names.",
  E0046:
    "An `impl` of a trait is missing one of the trait's methods. Add the method the error names, with the same signature.",
  E0106:
    "A reference in a type or signature needs a lifetime, and Rust can't work out which one, so you have to name it (like 'a).",
  E0117:
    "You can implement a trait for a type only if your crate defines the trait or the type. Convert with a function instead, such as `map_err`.",
  E0277:
    "A value is used somewhere that needs an ability (a trait) its type doesn't have, such as printing with {} or adding with +.",
  E0282:
    "Rust can't work out a type here. A line that tells it, such as the one that adds to the collection, is missing: fix that, not the type.",
  E0308:
    "A value has a different type from the one the code expects here, and Rust won't convert it for you.",
  E0368:
    "This `+=` isn't on a plain number. If the compiler's help shows a `*`, add it: `*` means \"the number in that slot\".",
  E0373:
    "A closure (often a thread's) may outlive a variable it borrows. Add `move` so it owns the value, or use a scope such as `thread::scope`.",
  E0382:
    "The value was moved to another variable or function, so the old name can't be used any more.",
  E0384:
    "Variables can't be changed by default; write `let mut` where it is declared if it needs to change.",
  E0425:
    "Rust can't find anything with this name here: check the spelling, and that it is defined or in scope.",
  E0433:
    "Rust can't find this module, crate or type: check the spelling, or bring it in with `use`.",
  E0499:
    "A value can have only one mutable borrow (`&mut`) at a time, and here a second one starts while the first is still in use.",
  E0502:
    "A value can't be borrowed as mutable while it is also borrowed as read-only (or the other way round) and the first borrow is still in use.",
  E0507:
    "The code tries to take a value out of something it only borrows, which would leave a hole. Borrow it with `&`, or make a copy with `.clone()`.",
  E0515:
    "A function returns a reference to a value it made itself, which is freed when the function ends. Return the owned value instead.",
  E0594:
    "The code assigns through a `&` reference or to a variable made without `mut`. Borrow it with `&mut`, or add `mut`.",
  E0596:
    "The code changes a value through something that only lets it read. Either the variable needs `let mut`, or a `&` (such as `&self`) needs to be `&mut`.",
  E0597:
    "A value is freed at the end of its block while something still borrows it. Keep the value alive longer, or store an owned copy.",
  E0599:
    "This type has no method with that name: check the spelling, or whether the method belongs to a different type.",
  E0603:
    "The item is private to its module, so code outside it can't use it. Mark it `pub`, or use the public path the error suggests.",
  E0606:
    "This `as` cast isn't allowed between these types. Often the value is a reference: write `*` in front to cast the value it points at.",
  E0716:
    "A temporary value is thrown away at the end of the statement while something still borrows it; store it in a `let` variable first.",
  E0765:
    'A string opened with `"` is never closed. The missing quote is often on an earlier line than the one shown.',
};

/** Errors rustc gives no code, matched by the start of the message. */
const MESSAGE_GLOSSES: [RegExp, string][] = [
  [
    // A `"` inside a string ends it early; what follows is the "found" token.
    /^expected .+, found `"/,
    'A string ended earlier than you meant. Look for a `"` inside the text: write it as `\\"`, or use other words.',
  ],
  [
    /^invalid format string/,
    "Inside `{}` goes a plain name or nothing, not `n + 1` or `counts.len()`. Work the value out first (`let next = n + 1;`), then print `{next}`.",
  ],
];

/** Plain-English one-liner for an error code like `E0382`, if there is one. */
export function glossFor(code: string): string | undefined {
  return GLOSSES[code];
}

/** The same for an error without a code, by rustc's message. */
export function glossForMessage(message: string): string | undefined {
  return MESSAGE_GLOSSES.find(([match]) => match.test(message))?.[1];
}

/** The official error index page for a code like `E0382`. */
export function errorDocUrl(code: string): string | undefined {
  return /^E\d{4}$/.test(code)
    ? `https://doc.rust-lang.org/error_codes/${code}.html`
    : undefined;
}
