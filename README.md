# PRA3006
## Henriette Rückert i6397668

## Live Webpage

https://henrietterueckert.github.io/PRA3006/

## Research Questions

1. **Shared vs. unique genes:** Which human genes associated with breast cancer are also associated with other cancers, and which are unique to breast cancer?
2. **Chromosomal distribution:** Are breast cancer-associated genes distributed differently across chromosomes compared to genes associated with other cancers?
3. **Future extension (out of scope for current version):** Do breast-cancer-specific and shared/other cancer genes differ in the cellular processes or pathways they participate in? *(Not implemented due to time constraints, though extendable via Gene Ontology annotations in Wikidata.)*


## External Dependencies & Data Sources
D3.js v7 (https://d3js.org/d3.v7.min.js)
Wikidata Query Service (https://query.wikidata.org/sparql)

## Features & Visual Output
Shared vs. Unique Gene Summary: Displays live counts of genes linked to Breast cancer only, Breast + other cancers, and Other cancers only.

Chromosome Distribution Chart (D3.js SVG): Grouped bar chart comparing breast cancer genes and other cancer genes across chromosomes 1–22, X, Y, MT (mitochondrial DNA), and Unknown. You can switch between percentage of each group and raw gene count.

Gene Explorer Table: Searchable by gene sname and filterable by category, showing each gene's chromosome, category, and associated cancer terms.

## Findings based of current (December 2026) Wikidata coverage
Based on the live Wikidata query results:


* Out of 417 cancer-linked human genes, 35 are only linked to breast cancer, 17 are linked to both breast and other cancers, and 365 are only linked to other cancers.
* Breast cancer genes have the highest share on chromosomes 10 and 17 (around 11–12% each), while other cancer genes have higher shares on chromosomes like 2 and 3 (around 9–10% each).
* Chromosome X has a small share in both groups, MT is nearly absent, and a small share has an unknown chromosome.
* These results reflect what is currently recorded in Wikidata, not cell mechanisms or every gene in biology.[cite: 4, 6]