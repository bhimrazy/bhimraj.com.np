"""Build corpus.txt for stages 6 and 7: five public-domain novels with every
Project Gutenberg reference removed. Download the five plain-text files
(Gutenberg ebooks 1342, 2701, 84, 1661, 98) into one folder first; this
script only reads and strips them, then checks the result.

    python3 -I make_corpus.py corpus.txt raw/pg1342.txt raw/pg2701.txt \
        raw/pg84.txt raw/pg1661.txt raw/pg98.txt

It exits with an error if any forbidden string is left in the output.
"""
import re
import sys

# A paragraph (text between blank lines) with any of these is dropped.
DROP = re.compile(
    r"gutenberg|proofread|transcriber|https?:|www\.|"
    r"produced by|e-text prepared|etext prepared|"
    r"updated editions|release date|character set encoding",
    re.IGNORECASE,
)
# Must not appear anywhere in the output.
FORBIDDEN = ["Gutenberg", "gutenberg", "Distributed Proofread", "Transcriber",
             "http", "www."]


def strip_illustrations(text):
    """Remove [Illustration ...] markers, including nested brackets."""
    out, i = [], 0
    while True:
        j = text.find("[Illustration", i)
        if j < 0:
            out.append(text[i:])
            return "".join(out)
        out.append(text[i:j])
        depth, k = 0, j
        while k < len(text):
            if text[k] == "[":
                depth += 1
            elif text[k] == "]":
                depth -= 1
                if depth == 0:
                    break
            k += 1
        i = k + 1


def clean(raw):
    raw = raw.replace("\r\n", "\n")
    start = raw.index("\n", raw.index("*** START OF")) + 1
    end = raw.index("*** END OF")
    body = strip_illustrations(raw[start:end])
    paragraphs = re.split(r"\n\s*\n", body)
    kept = [p for p in paragraphs if not DROP.search(p)]
    return re.sub(r"\n{3,}", "\n\n", "\n\n".join(kept)).strip()


def main(out_path, in_paths):
    parts = [clean(open(p, encoding="utf-8-sig").read()) for p in in_paths]
    text = "\n\n".join(parts) + "\n"
    bad = [s for s in FORBIDDEN if s in text]
    if bad:
        sys.exit(f"check failed, still in the text: {bad}")
    if re.search(r"\[Illustration", text):
        sys.exit("check failed: [Illustration] left in the text")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"ok: {len(text.encode()):,} bytes, no forbidden strings")


main(sys.argv[1], sys.argv[2:])
