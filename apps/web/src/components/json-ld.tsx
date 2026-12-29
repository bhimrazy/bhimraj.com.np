import type { JsonLdObject } from "@/lib/structured-data";

/** One `<script type="application/ld+json">` per schema.org block. */
export function JsonLd({ data }: { data: JsonLdObject | JsonLdObject[] }) {
  const blocks = Array.isArray(data) ? data : [data];

  return (
    <>
      {blocks.map((block, index) => (
        <script
          // eslint-disable-next-line react/no-array-index-key -- fixed, short-lived list of structured-data blocks per page
          key={index}
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger -- JSON.stringify of typed, non-user data
          dangerouslySetInnerHTML={{
            // Escape "<" so a title containing "</script>" can't end the tag.
            __html: JSON.stringify(block).replace(/</g, "\\u003c"),
          }}
        />
      ))}
    </>
  );
}
