# Rust course corpus

`corpus.txt` is the training text for stages 6 and 7 of the Rust course (`/learn/rust`). Learners download it from GitHub, so the site doesn't serve it. Don't edit it: lesson outputs (line counts, merges, token ids) depend on these exact bytes.

It is five novels joined by blank lines. All five authors died in 1930 or earlier, so the texts are public domain in the United States. `make_corpus.py` built it from plain-text editions and removed every header, footer, credit, transcriber note, URL and `[Illustration]` marker.

| Title | Author | Died |
|---|---|---|
| Pride and Prejudice | Jane Austen | 1817 |
| Moby-Dick; or, The Whale | Herman Melville | 1891 |
| Frankenstein; or, The Modern Prometheus | Mary Shelley | 1851 |
| The Adventures of Sherlock Holmes | Arthur Conan Doyle | 1930 |
| A Tale of Two Cities | Charles Dickens | 1870 |

3,728,180 bytes, SHA-256 `5d46772eac8d77ee4898675f266ded5b0fe76b10eae5b3f7335ddfd4ba05f88a`.
