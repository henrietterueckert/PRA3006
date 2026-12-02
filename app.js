// Language: JavaScript (uses D3.js for drawing the SVG chart)
// What it does: Loads gene data, draws the summary cards, creates the SVG
// chromosome bar chart, and updates the searchable gene table.

"use strict"; //so common mistakes (like using an undeclared variable) throw errors instead of failing silently

let genes = []; // app's main data store, it starts empty and gets filled once Wikidata responds. Every render function reads from it.


// A lookup table mapping each category key to a display name and color. 
// Both the summary cards and the table use it. 
// Each gene has a category property (set in buildGenes) matching one of these keys.
// Names and colors for the three gene categories
const CATEGORIES = {
  "breast-only": { name: "Breast cancer only", color: "#d41a5b" },
  shared: { name: "Breast + other cancers", color: "#7c5cbf" },
  "other-only": { name: "Other cancers only", color: "#3b82c4" },
};


// sort chromosomes: 1..22, then X, Y, MT, then anything else
function chromSort(a, b) {
  // IF-THEN  Picks the sort number based on the chromosome name
  const rank = (c) =>
    /^\d+$/.test(c) ? +c : c === "X" ? 23 : c === "Y" ? 24 : c === "MT" ? 25 : 99;
  return rank(a) - rank(b);
}
// A comparison function for .sort(). It converts each chromosome name into a number:
// If the name is all digits (/^\d+$/), use that number ("17" becomes 17).
// X becomes 23, Y becomes 24, MT (mitochondrial) becomes 25.
// Anything else becomes 99, so it goes last.
// Subtracting the ranks gives a negative, zero, or positive result, which is what sort needs. This fixes the problem that plain text sorting would put "10" before "2".



// Draws the SVG bar chart of genes per chromosome using D3. Builds two lists. 
// Each gene has two Sets: breast-related diseases and other diseases. 
function renderChromosomes(mode) { // mode is either "percent" or a count
  // Genes linked to breast cancer (shared genes are included here too)
  const breast = genes.filter((g) => g.breastDiseases.size > 0); 
  // Genes linked to other cancers (shared genes are included here too)
  const other = genes.filter((g) => g.otherDiseases.size > 0);
  // // All unique chromosomes, sorted with chromSort
  const chroms = [...new Set(genes.map((g) => g.chromosome))].sort(chromSort);
  // OVERALL: Takes every gene's chromosome, removes duplicates with a Set, spreads it back into an array, and sorts it with chromSort. 
  // This is the list of x-axis categories.

  // For each chromosome, count how many breast genes and how many other-cancer genes sit on it. 
  // In percent mode, each count is divided by the size of its own group, 
  // so the result is "what share of breast genes are on this chromosome".
  //  This makes the two groups comparable even though they differ in size.
  const data = chroms.map((c) => {
    const b = breast.filter((g) => g.chromosome === c).length;
    const o = other.filter((g) => g.chromosome === c).length;
    return {
      chrom: c,
      Breast: mode === "percent" ? (100 * b) / breast.length : b, // Use % if mode is "percent", otherwise use count `b`
      Other: mode === "percent" ? (100 * o) / other.length : o, //Use % if mode is "percent", otherwise use count `o`
    };
  });


  // drawing area
  // Sets the drawing size and margins (top, right, bottom, left). Then it 
  // selects the #chrom-chart container, clears any old chart with .html(""), 
  // and adds a new <svg>. The viewBox makes it scale responsively.
  const W = 900, H = 380, m = { t: 20, r: 20, b: 50, l: 55 };   // Chart size (W x H) and margins (`m`: top, right, bottom, left)
  const svg = d3.select("#chrom-chart").html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`); // Clear old chart and create a new responsive <svg> element

  // d3 scales: they convert data values into pixel positions
  const x0 = d3.scaleBand().domain(chroms).range([m.l, W - m.r]).padding(0.2);
  const x1 = d3.scaleBand().domain(["Breast", "Other"]).range([0, x0.bandwidth()]).padding(0.05);
  const y = d3.scaleLinear()
    .domain([0, d3.max(data, (d) => Math.max(d.Breast, d.Other)) * 1.1])
    .nice()
    .range([H - m.b, m.t]);

  // axes, axes labels in svg
  svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x0));
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y));
  svg.append("text").attr("x", W / 2).attr("y", H - 10).attr("text-anchor", "middle").text("Chromosome");
  svg.append("text").attr("transform", "rotate(-90)").attr("x", -H / 2).attr("y", 15)
    .attr("text-anchor", "middle")
    .text(mode === "percent" ? "% of that group's genes" : "Number of genes"); // Choose y-axis label based on `mode`

  // bars: one <g> per chromosome, two <rect> inside each. Draw grouped SVG <rect> bars and show/hide tooltip on hover
  const tip = d3.select("#tooltip");
  svg.selectAll("g.chrom")
    .data(data)
    .join("g")
    .attr("class", "chrom")
    .attr("transform", (d) => `translate(${x0(d.chrom)},0)`)
    .selectAll("rect")
    .data((d) => ["Breast", "Other"].map((k) => ({ key: k, value: d[k], chrom: d.chrom })))
    .join("rect")
    .attr("x", (d) => x1(d.key))
    .attr("y", (d) => y(d.value))
    .attr("width", x1.bandwidth())
    .attr("height", (d) => y(0) - y(d.value))
    // Pink for Breast bars, blue for Other bars
    .attr("fill", (d) => (d.key === "Breast" ? "#d6336c" : "#3b82c4"))
    .on("mousemove", (event, d) => {
      // Add "%" sign in percent mode, nothing in count mode
      const unit = mode === "percent" ? "%" : "";
      tip.style("opacity", 1)
        .style("left", event.pageX + 12 + "px")
        .style("top", event.pageY + 12 + "px")
        // Pick label ("breast"/"other") and decimals (1 or 0)
        .text(`Chr ${d.chrom}, ${d.key === "Breast" ? "breast" : "other"}: ${d.value.toFixed(mode === "percent" ? 1 : 0)}${unit}`);
    })
    .on("mouseleave", () => tip.style("opacity", 0));


  // Draw the color legend in the top-right corner of the SVG
  [["Breast cancer genes", "#d6336c"], ["Other cancer genes", "#3b82c4"]].forEach(([t, c], i) => {
    svg.append("rect").attr("x", W - 200).attr("y", m.t + i * 20).attr("width", 12).attr("height", 12).attr("fill", c);
    svg.append("text").attr("x", W - 183).attr("y", m.t + 11 + i * 20).text(t);
  });
}

// Creates the summary cards showing how many genes are in each category
function renderSummary() {
  let html = "";

  // Loop through each category key (`cat`) in CATEGORIES
  for (const cat in CATEGORIES) {
    const n = genes.filter((g) => g.category === cat).length;
    html += `<div class="card" style="border-top:6px solid ${CATEGORIES[cat].color}">
      <div class="big">${n}</div><div>${CATEGORIES[cat].name}</div></div>`;
  }
  document.getElementById("summary").innerHTML = html;
}

// Escapes special characters so text from data doesn't break HTML tags
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

// Filters and displays matching genes in the table (capped at 500 rows for speed)
function renderTable() {
  const q = document.getElementById("search").value.trim().toLowerCase();
  const cat = document.getElementById("category-filter").value;
  const matches = genes
    .filter((g) => (cat === "all" || g.category === cat) && g.label.toLowerCase().includes(q))
    .sort((a, b) => a.label.localeCompare(b.label));

  const shown = matches.slice(0, 500);
  document.querySelector("#gene-table tbody").innerHTML = shown
    .map((g) => {
      const cancers = [...g.breastDiseases, ...g.otherDiseases].sort().join(", ");
      return `<tr>
        <td>${escapeHtml(g.label)}</td>
        <td>${escapeHtml(g.chromosome)}</td>
        <td>${CATEGORIES[g.category].name}</td>
        <td>${escapeHtml(cancers)}</td>
      </tr>`;
    })
    .join("");

// Show a note if more than 500 genes match
  document.getElementById("table-count").textContent =
    matches.length > 500
      ? "Showing first 500 of " + matches.length + " genes. Refine your search to see more."
      : matches.length + " genes";
}

// Runs when the page loads: fetches data from Wikidata and renders the page
async function init() {
  const status = document.getElementById("status");
  try {
    status.textContent = "Querying Wikidata…";
    // Run both SPARQL queries at the same time
    const [rows, breastRows] = await Promise.all([
      runQuery(SPARQL_QUERY),
      runQuery(BREAST_DISEASE_QUERY),
    ]);
    const breastIds = new Set(breastRows.map((r) => idFromUri(r.disease.value)));
    genes = buildGenes(rows, breastIds);
    status.textContent = "Loaded " + genes.length + " genes.";
    renderSummary();
    renderChromosomes(document.getElementById("chrom-mode").value);
    renderTable();
    // show error message if something goes wrong
  } catch (e) {
    status.textContent = "Error: " + e.message;
  }
}
// re-draw when the dropdown changes i.e. update the page when the user interacts with the controls. redraw when mode changes
document.getElementById("chrom-mode").onchange = (e) => {
  if (genes.length) renderChromosomes(e.target.value);
};

// Update table as user types in search box
document.getElementById("search").oninput = () => { if (genes.length) renderTable(); };

// Update table when category filter changes
document.getElementById("category-filter").onchange = () => { if (genes.length) renderTable(); };

// Start loading data
init();

