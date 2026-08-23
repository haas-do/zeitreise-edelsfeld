//========================================
//Zeitsteuerung
//========================================    

// Zeitbereich des Sliders
const minUnix = -4244572800000;   // 1835-07-01
const maxUnix = 1772319600000;  // 2026-03-01

const slider = document.getElementById("time-slider");
const label = document.getElementById("time-label");

// Slider konfigurieren
slider.min = minUnix;
slider.max = maxUnix;
slider.value = minUnix;//Standard: minUnix

// Startdatum
let currentDate = new Date(minUnix);//Standard: minUnix

// Anzeige aktualisieren
function updateLabel() {
  label.textContent = currentDate.toLocaleDateString("de-DE");
}

// Definition des Zeitfilter
function buildTimeFilter(unixTime) {
  return [
    "all",
    ["<=", ["get", "e_epoche"], unixTime],
    [
      "any",
      [">=", ["get", "u_epoche"], unixTime],
      ["!", ["has", "u_epoche"]]
    ]
  ];
}

// Anwendung des Zeitfilters und Deklarierung aller sonstigen Filter
function updateMap() {
  const unixTime = currentDate.getTime();
  const timefilter = buildTimeFilter(unixTime);

const layers = [
  "zr_gebaeude"
];

layers.forEach(layer => {
    if (map.getLayer(layer)) {
      map.setFilter(layer, timefilter);
    }
  });
}

//Update des Datums bei Veränderung des Sliders
slider.addEventListener("input", () => {
  const unixTime = parseInt(slider.value);

  currentDate = new Date(unixTime);

  updateLabel();
  updateMap();
});

// Definiton der Buttons der Zeitsteurung
document.querySelectorAll("#time-control button").forEach(btn => {
  btn.addEventListener("click", () => {
    const step = parseInt(btn.dataset.step);
    const unit = btn.dataset.unit;

    if (unit === "day") currentDate.setDate(currentDate.getDate() + step);
    if (unit === "month") currentDate.setMonth(currentDate.getMonth() + step);
    if (unit === "year") currentDate.setFullYear(currentDate.getFullYear() + step);

    let unix = currentDate.getTime();
    
    // Begrenzung der Funktionalität innerhalb des Zeitintervalls
    unix = Math.max(minUnix, Math.min(maxUnix, unix));

    currentDate = new Date(unix);
    slider.value = unix;

    updateLabel();
    updateMap();
  });
});

// Initiales Update der Zeitanzeige
updateLabel();

//========================================
//Karteninhalt
//========================================
//Initialisierung und Variablendeklarierung zur Verwendung von PMTiles
const protocol = new pmtiles.Protocol();
maplibregl.addProtocol("pmtiles", protocol.tile);

const p = new pmtiles.PMTiles("zeitreise_3857.pmtiles");
protocol.add(p);

//Laden der Kartenquellen und Layer
const map = new maplibregl.Map({
        container: 'map',
        style: 'https://vtod1.bayernwolke.de/styles/by_style_light.json',
        hash:true,
        zoom: 16,
        center: [11.69573, 49.57710],
        minZoom: 12,           // Minimaler Zoom
        maxZoom: 20,          // Maximaler Zoom
        maxBounds: [
            [11.55177, 49.48522], // Südwestliche räumliche Begrenzung der Karte
            [11.83918, 49.67145] // Nordöstliche Begrenzung der Karte
        ]
    });

    //Festlegen der Steuerungsoptionen
    map.addControl(new maplibregl.NavigationControl({
        visualizePitch: true,
        visualizeRoll: true,
        showZoom: true,
        showCompass: true
    }));

    //Kartentitel
    // Ausblenden des Titels nach 5 Sekunden
    function hideTitle() {
    document.getElementById("mapTitle").classList.add("hide");
    }

    map.once("dragstart", hideTitle);
    map.once("zoomstart", hideTitle);
    map.once("rotatestart", hideTitle);

    setTimeout(hideTitle, 5000);


    map.on('load', () => {
        map.addSource('zr', {
            type: 'vector',
            url: "pmtiles://https://haas-do.github.io/zeitreise-edelsfeld/data/pmtiles-3857/zeitreise_3857.pmtiles"
        }
    );    
    
        map.addLayer({
            'id': 'zr_gebaeude',
            'type': 'fill-extrusion',
            'source': 'zr',
            'source-layer': 'Gebaeudeflaeche',
            "minzoom": 14,
            "paint": {
            "fill-extrusion-color": "rgb(179,179,179)",
            "fill-extrusion-height": [
            "get",
            "hoehe"
            ]
        }
        });
    updateMap();
    });

// ============================================================
// PERFORMANCE-BENCHMARK
// ============================================================

window.perf = {

    // --------------------------------------------------------
    // Hilfsfunktion: Warten bis Mapbox/MapLibre vollständig idle ist
    // --------------------------------------------------------

    waitForIdle() {
        return new Promise(resolve => {

            // Falls Mapbox/MapLibre bereits idle ist, trotzdem
            // einen neuen Renderzyklus abwarten.
            map.once("idle", () => {
                resolve();
            });

            map.triggerRepaint();
        });
    },


    // --------------------------------------------------------
    // Hilfsfunktion: Mittelwert
    // --------------------------------------------------------

    average(values) {

        return values.reduce(
            (sum, value) => sum + value,
            0
        ) / values.length;

    },


    // --------------------------------------------------------
    // Hilfsfunktion: Median
    // --------------------------------------------------------

    median(values) {

        const sorted = [...values].sort(
            (a, b) => a - b
        );

        const middle = Math.floor(sorted.length / 2);

        if (sorted.length % 2 === 0) {

            return (
                sorted[middle - 1] +
                sorted[middle]
            ) / 2;

        }

        return sorted[middle];

    },


    // --------------------------------------------------------
    // Ausgabe
    // --------------------------------------------------------

    printResults(name, values) {

        console.log("");
        console.log("======================================");
        console.log(name);
        console.log("======================================");

        values.forEach((value, index) => {

            console.log(
                `Messung ${index + 1}: ${value.toFixed(3)} ms`
            );

        });

        console.log("--------------------------------------");

        console.log(
            `Minimum:  ${Math.min(...values).toFixed(3)} ms`
        );

        console.log(
            `Maximum:  ${Math.max(...values).toFixed(3)} ms`
        );

        console.log(
            `Mittelwert: ${this.average(values).toFixed(3)} ms`
        );

        console.log(
            `Median:     ${this.median(values).toFixed(3)} ms`
        );

        console.log("======================================");
        console.log("");

    },


    // ========================================================
    // ZOOM
    // ========================================================

    async zoom(from, to, repetitions = 10) {

        const results = [];

        console.log("");
        console.log(
            `ZOOM-BENCHMARK: ${from} → ${to}`
        );
        console.log(
            `${repetitions} Messungen werden durchgeführt.`
        );
        console.log("");

        // Ausgangszustand herstellen
        map.jumpTo({
            zoom: from
        });

        await this.waitForIdle();

        for (let i = 0; i < repetitions; i++) {

            console.log(
                `Messung ${i + 1}/${repetitions}`
            );

            // Sicherstellen, dass Ausgangszustand vollständig
            // geladen ist.
            map.jumpTo({
                zoom: from
            });

            await this.waitForIdle();

            // Startzeit
            const start = performance.now();

            // Zielzoom ohne künstliche Animationsdauer
            map.jumpTo({
                zoom: to
            });

            // Warten bis Mapbox/MapLibre vollständig fertig ist
            await this.waitForIdle();

            const end = performance.now();

            const duration = end - start;

            results.push(duration);

            console.log(
                `→ ${duration.toFixed(3)} ms`
            );

        }

        this.printResults(
            `ZOOM ${from} → ${to}`,
            results
        );

        return results;
    },


    // ========================================================
    // DATUM
    // ========================================================

    async time(fromUnix, toUnix, repetitions = 10) {

        const results = [];

        console.log("");
        console.log(
            `ZEIT-BENCHMARK: ${new Date(fromUnix).toLocaleDateString("de-DE")} → ${new Date(toUnix).toLocaleDateString("de-DE")}`
        );

        console.log(
            `${repetitions} Messungen werden durchgeführt.`
        );

        console.log("");

        for (let i = 0; i < repetitions; i++) {

            console.log(
                `Messung ${i + 1}/${repetitions}`
            );

            // ------------------------------------------------
            // Ausgangszustand herstellen
            // ------------------------------------------------

            currentDate = new Date(fromUnix);

            slider.value = fromUnix;

            updateLabel();
            updateMap();

            await this.waitForIdle();


            // ------------------------------------------------
            // Messung starten
            // ------------------------------------------------

            const start = performance.now();


            // Zielzeit setzen
            currentDate = new Date(toUnix);

            slider.value = toUnix;

            updateLabel();
            updateMap();


            // ------------------------------------------------
            // Warten bis Mapbox/MapLibre fertig ist
            // ------------------------------------------------

            await this.waitForIdle();


            const end = performance.now();

            const duration = end - start;

            results.push(duration);

            console.log(
                `→ ${duration.toFixed(3)} ms`
            );

        }

        this.printResults(
            `ZEIT ${new Date(fromUnix).getFullYear()} → ${new Date(toUnix).getFullYear()}`,
            results
        );

        return results;
    },


    // ========================================================
    // PITCH / NEIGUNG
    // ========================================================

    async pitch(from, to, repetitions = 10) {

        const results = [];

        console.log("");
        console.log(
            `PITCH-BENCHMARK: ${from}° → ${to}°`
        );

        console.log(
            `${repetitions} Messungen werden durchgeführt.`
        );

        console.log("");


        // Ausgangszustand
        map.jumpTo({
            pitch: from
        });

        await this.waitForIdle();


        for (let i = 0; i < repetitions; i++) {

            console.log(
                `Messung ${i + 1}/${repetitions}`
            );


            // ------------------------------------------------
            // Ausgangszustand herstellen
            // ------------------------------------------------

            map.jumpTo({
                pitch: from
            });

            await this.waitForIdle();


            // ------------------------------------------------
            // Messung starten
            // ------------------------------------------------

            const start = performance.now();


            // Zielneigung
            map.jumpTo({
                pitch: to
            });


            // ------------------------------------------------
            // Warten bis vollständig gerendert
            // ------------------------------------------------

            await this.waitForIdle();


            const end = performance.now();

            const duration = end - start;

            results.push(duration);

            console.log(
                `→ ${duration.toFixed(3)} ms`
            );

        }


        this.printResults(
            `PITCH ${from}° → ${to}°`,
            results
        );

        return results;
    }

};
