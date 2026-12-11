/**
 * The Rust release the course is checked against. CI installs exactly this
 * toolchain (`scripts/check-rust.ts --print-rust-version`); bump it in a PR of
 * its own after the weekly stable run passes.
 */
export const RUST_VERSION = "1.100.1";
