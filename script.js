const chart = d3.select("#chart");
const details = d3.select("#details");
const limitMenu = d3.select("#artistLimit");
const modeMenu = d3.select("#rankingMode");

d3.csv("track_data_final.csv").then(function (rows) {
  // Turn a value like ['pop', 'dance pop'] into
  // the array ["pop", "dance pop"].
  function getGenres(value) {
    if (!value) return [];

    const matches = [...value.matchAll(/'([^']*)'|"([^"]*)"/g)];
    return matches.map(match => match[1] ?? match[2]);
  }

  function drawChart() {
    const mode = modeMenu.property("value");
    const limit = Number(limitMenu.property("value"));
    let counts;

    if (mode === "artist") {
      counts = d3.rollups(
        rows.filter(d => d.artist_name),
        tracks => tracks.length,
        d => d.artist_name
      ).map(([name, count]) => ({ name, count }));
    } else {
      // Count each track once for each genre in its genre list.
      const genreRows = rows.flatMap(row =>
        getGenres(row.artist_genres).map(genre => ({
          genre,
          row
        }))
      );

      counts = d3.rollups(
        genreRows,
        items => items.length,
        d => d.genre
      ).map(([name, count]) => ({ name, count }));
    }

    counts.sort((a, b) => d3.descending(a.count, b.count));
    const items = counts.slice(0, limit);

    const width = 900;
    const rowHeight = 30;
    const margin = { top: 10, right: 45, bottom: 35, left: 220 };
    const height = margin.top + items.length * rowHeight + margin.bottom;

    chart.attr("viewBox", `0 0 ${width} ${height}`);
    chart.selectAll("*").remove();

    const x = d3.scaleLinear()
      .domain([0, d3.max(items, d => d.count)])
      .range([margin.left, width - margin.right]);

    const y = d3.scaleBand()
      .domain(items.map(d => d.name))
      .range([margin.top, margin.top + items.length * rowHeight])
      .padding(0.2);

    chart.selectAll("rect")
      .data(items)
      .join("rect")
      .attr("class", "bar")
      .attr("x", margin.left)
      .attr("y", d => y(d.name))
      .attr("width", d => x(d.count) - margin.left)
      .attr("height", y.bandwidth())
      .on("click", (event, d) => showTracks(d.name, mode, rows, getGenres));

    chart.selectAll(".category-label")
      .data(items)
      .join("text")
      .attr("class", "artist-label")
      .attr("x", margin.left - 8)
      .attr("y", d => y(d.name) + y.bandwidth() / 2)
      .attr("text-anchor", "end")
      .attr("dominant-baseline", "middle")
      .text(d => d.name)
      .on("click", (event, d) => showTracks(d.name, mode, rows, getGenres));

    chart.selectAll(".count-label")
      .data(items)
      .join("text")
      .attr("class", "count-label")
      .attr("x", d => x(d.count) + 6)
      .attr("y", d => y(d.name) + y.bandwidth() / 2)
      .attr("dominant-baseline", "middle")
      .text(d => d.count);

    chart.append("g")
      .attr("transform", `translate(0, ${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(5));
  }

  function showTracks(name, mode, rows, getGenres) {
    const tracks = rows.filter(row => {
      if (mode === "artist") {
        return row.artist_name === name;
      }
      return getGenres(row.artist_genres).includes(name);
    });

    details.html(
      `<h2>Tracks tagged ${mode === "artist" ? "by" : "with"} ${name}</h2>`
    );

    details.append("p")
      .text(`${tracks.length} matching tracks. Showing up to 30.`);

    details.append("ol")
      .selectAll("li")
      .data(tracks.slice(0, 30))
      .join("li")
      .text(d =>
        `${d.track_name} — ${d.artist_name} (popularity: ${d.track_popularity})`
      );
  }

  modeMenu.on("change", drawChart);
  limitMenu.on("change", drawChart);
  drawChart();
}).catch(function (error) {
  document.querySelector("#details").textContent =
    `Could not load the CSV: ${error.message}`;
  console.error(error);
});