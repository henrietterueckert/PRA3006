// queries gene-cancer associations live from Wikidata and turns
// the raw SPARQL rows into gene objects

"use strict";

const SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";

// Genes (Q7187) found in humans (P703 = Homo sapiens) with a "genetic association" (P2293) to any cancer
// (Q12078 or a subclass of it), plus the gene's chromosome (P1057).
const SPARQL_QUERY = `
SELECT ?gene ?geneLabel ?chromosomeLabel ?disease ?diseaseLabel WHERE {
  # Triple 1: ?gene is an instance of (wdt:P31) Wikidata item "gene" (wd:Q7187)
  # Triple 2: same ?gene is found in taxon (wdt:P703) "Homo sapiens" (wd:Q15978631)
  # Triple 3: same ?gene has a genetic association (wdt:P2293) with ?disease
  ?gene wdt:P31 wd:Q7187;
        wdt:P703 wd:Q15978631;
        wdt:P2293 ?disease.

  # Triple 4: ?disease is a subclass of (wdt:P279) zero-or-more hops (*) from
  # "malignant neoplasm" / cancer (wd:Q12078) — includes cancer and all subtypes
  ?disease wdt:P279* wd:Q12078.

  # Optional pattern: if ?gene has a chromosome (wdt:P1057), bind ?chromosome;
  # genes without a recorded chromosome are still kept in results.
  OPTIONAL { ?gene wdt:P1057 ?chromosome. }

  # Wikibase label service: automatically resolves English ("en") labels such as
  # ?geneLabel, ?chromosomeLabel, and ?diseaseLabel for bound entities.
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;


// Secondary SPARQL query: fetches breast cancer (wd:Q128581) and all its subtypes
//  (wdt:P279* = subclass of, 0 or more steps) so app.js can classify
// whether a cancer-associated gene is linked to breast cancer or other cancers.
// Returned SPARQL variable: ?disease
// small and fast: returns only the URIs of breast cancer and its subtypes (idFromUri extracts the IDs)
const BREAST_DISEASE_QUERY = `
SELECT ?disease WHERE { ?disease wdt:P279* wd:Q128581. }`;


// Send a query to Wikidata and return the result rows (array of binding objects from the SPARQL JSON response)
async function runQuery(query) {
  //Build full query URL with URL-encoded SPARQL query, JSON format, and CORS origin
  const url = SPARQL_ENDPOINT + "?format=json&origin=*&query=" + encodeURIComponent(query);
  // External network call using browser Fetch API (no external HTTP library needed)
  const response = await fetch(url, { headers: { Accept: "application/sparql-results+json" } });
  // [IF-THEN STATEMENT #1] Guard clause: if HTTP status is not 200-299, throw an error
  if (!response.ok) {
    throw new Error("Wikidata returned HTTP " + response.status);
  }
  // Parse response body as JSON and return the bindings array (each item = 1 result row)
  const json = await response.json();
  return json.results.bindings;
}

// response.ok is true only for standard "success" HTTP status codes in the 200–299 range 
// (like 200 OK). If Wikidata returns an error code instead—such as 400 Bad Request,
//  404 Not Found, or 500/503 server/timeout errors—!response.ok is true, so 
// throw new Error(...) stops runQuery() and sends that error message to the catch (e) block in init() 
// so it displays on screen rather than trying to read non-existent JSON results.

// "human chromosome 17" -> "17"; unknown/missing -> "Unknown"
// Normalizes a raw chromosome label into a short label ("17", "X", "Y", "MT" or "Unknown");
// if no pattern matches, the original label is returned unchanged.
function cleanChromosome(label) {
  if (!label) return "Unknown"; // If label is missing/empty/undefined, return "Unknown"
  if (/mitochondrial/i.test(label)) return "MT"; // If the chromosome label mentions "mitochondrial" (in any upper/lowercase letters), this line returns "MT" for mitochondrial DNA.
  const m = label.match(/chromosome\s+(\w+)/i) || label.match(/(\w+)\s+chromosome/i); // Match either "chromosome <id>" or "<id> chromosome" (case-insensitive)
  return m ? m[1].toUpperCase() : label; // conditional!! If found, return it in uppercase; otherwise keep original label
}
 
// Wikidata id from a URI (".../entity/Q123" -> "Q123"). Gets just the ID (like "Q7187") from the end of a Wikidata link
function idFromUri(uri) {
  return uri.substring(uri.lastIndexOf("/") + 1);
}
 
// Combines multiple rows for the same gene into one object and picks its category:
// "breast-only", "shared", or "other-only"
function buildGenes(rows, breastIds) {
  const map = new Map(); // Stores one gene object per gene ID
  // Loop through every row returned by the main SPARQL query
  for (const r of rows) {
    const id = idFromUri(r.gene.value);
    // If we haven't seen this gene yet, create its entry in the map
    if (!map.has(id)) {
      map.set(id, {
        id,
        label: r.geneLabel.value,
        chromosome: cleanChromosome(r.chromosomeLabel && r.chromosomeLabel.value),
        breastDiseases: new Set(), // Set avoids duplicate disease names
        otherDiseases: new Set(),
      });
    }
    const g = map.get(id);
    // Check if this row's disease is breast cancer or a breast cancer subtype
    const isBreast = breastIds.has(idFromUri(r.disease.value));
    // Put disease in breastDiseases if breast cancer, else otherDiseases
    (isBreast ? g.breastDiseases : g.otherDiseases).add(r.diseaseLabel.value);
  }
  // Loop through each gene to decide its final category
  for (const g of map.values()) {
    const b = g.breastDiseases.size > 0; // Has at least one breast cancer link
    const o = g.otherDiseases.size > 0; // Has at least one other cancer link
    // "shared" if in both, "breast-only" if only breast, else "other-only"
    g.category = b && o ? "shared" : b ? "breast-only" : "other-only";
  }
  // Turn the map values into a regular array
  return [...map.values()];
}

