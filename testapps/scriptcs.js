// Zeitbereich
const minUnix = -4244572800000;   // 1835-07-01
const maxUnix = 1772319600000;  // 2026-03-01

const myslider = document.getElementById("time-slider");
const label = document.getElementById("time-label");


// Slider konfigurieren
myslider.min = minUnix;
myslider.max = maxUnix;
myslider.value = minUnix;//Standard: minUnix

// Startdatum
let currentDate = new Date(minUnix);//Standard: minUnix
const unixTime = currentDate.getTime();

// Anzeige aktualisieren
function updateLabel() {
  label.textContent = currentDate.toLocaleDateString("de-DE");
}



myslider.addEventListener("input", () => {
  const unixTime = parseInt(myslider.value);

  currentDate = new Date(unixTime);

  updateLabel(); // sofort
  updateVisibility();
  //updateMap();   // sofort
});

// Buttons
document.querySelectorAll("#time-control button").forEach(btn => {
  btn.addEventListener("click", () => {
    const step = parseInt(btn.dataset.step);
    const unit = btn.dataset.unit;

    if (unit === "day") currentDate.setDate(currentDate.getDate() + step);
    if (unit === "month") currentDate.setMonth(currentDate.getMonth() + step);
    if (unit === "year") currentDate.setFullYear(currentDate.getFullYear() + step);

    let unix = currentDate.getTime();
    
    // Begrenzen
    unix = Math.max(minUnix, Math.min(maxUnix, unix));

    currentDate = new Date(unix);
    myslider.value = unix;

    updateLabel();
    updateVisibility();
  });
});

// Initial
updateLabel();

const provider = new Cesium.UrlTemplateImageryProvider({
    url: 'https://wmtsod1.bayernwolke.de/wmts/by_webkarte/smerc/{z}/{x}/{y}',
    minimumLevel: 0,
    maximumLevel: 19,
    credit: 'Bayerische Vermessungsverwaltung - www.geodaten.bayern.de (Daten verändert)'
  });

  var viewer = new Cesium.Viewer("cesiumContainer", {
    imageryProvider : provider,
    baseLayerPicker: false,
    animation : false,
    timeline: false
  });

  //Dein lokales Tileset
  const tileset = new Cesium.Cesium3DTileset({
    url: "https://haas-do.github.io/zeitreise-edelsfeld/data/3dtiles-11-3857/tileset.json"
  });

  viewer.scene.primitives.add(tileset);

  const loadedTiles = [];

  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(11.69573, 49.57710, 860),
    orientation: {
      heading: Cesium.Math.toRadians(0),//Zeigt nach Norden
      pitch: Cesium.Math.toRadians(-90),//Neigung
      roll: 0
    },
    duration: 0
  });



//==================== 
//Zeitlogik
//====================

    tileset.tileLoad.addEventListener(function(tile) {
        const content = tile.content;
        if (!Cesium.defined(content) || !content.featuresLength)
            return;
        loadedTiles.push(tile);
        for (let i = 0; i < content.featuresLength; i++) {
            const feature = content.getFeature(i);
            feature._e_epoche = Number(feature.getProperty("e_epoche"));
            feature._u_epoche = Number(feature.getProperty("u_epoche"));
        }
        updateVisibility();
    });

    function updateVisibility() {
    const currentUnix = currentDate.getTime();
    loadedTiles.forEach(tile => {

        const content = tile.content;
        if (!Cesium.defined(content) || !content.featuresLength)
            return;
        for (let i = 0; i < content.featuresLength; i++) {
            const feature = content.getFeature(i);
            feature.show =
                currentUnix >= feature._e_epoche &&
                currentUnix <= feature._u_epoche;
            }
        });
    };

// ============================================================
// CESIUM PERFORMANCE BENCHMARK
// ============================================================

window.perf = {

    // --------------------------------------------------------
    // FESTE KAMERAPOSITION
    // --------------------------------------------------------

    longitude: 11.69573,
    latitude: 49.57710,

    heading: 0,
    roll: 0,


    // --------------------------------------------------------
    // Warten auf nächsten vollständig gerenderten Frame
    // --------------------------------------------------------

    waitForRender() {

        return new Promise(resolve => {

            const removeListener =
                viewer.scene.postRender.addEventListener(() => {

                    removeListener();

                    resolve();
                });

            viewer.scene.requestRender();
        });
    },


    // --------------------------------------------------------
    // Kamera setzen
    // --------------------------------------------------------

    setCamera(height, pitch) {

        viewer.camera.setView({

            destination:
                Cesium.Cartesian3.fromDegrees(
                    this.longitude,
                    this.latitude,
                    height
                ),

            orientation: {

                heading:
                    Cesium.Math.toRadians(this.heading),

                pitch:
                    Cesium.Math.toRadians(pitch),

                roll:
                    Cesium.Math.toRadians(this.roll)
            }
        });
    },


    // --------------------------------------------------------
    // Mehrere Renderzyklen abwarten
    // --------------------------------------------------------

    async waitForStableRender(frames = 2) {

        for (let i = 0; i < frames; i++) {
            await this.waitForRender();
        }

    },


    // --------------------------------------------------------
    // Statistik
    // --------------------------------------------------------

    average(values) {

        return values.reduce(
            (sum, value) => sum + value,
            0
        ) / values.length;

    },


    median(values) {

        const sorted =
            [...values].sort(
                (a, b) => a - b
            );

        const middle =
            Math.floor(sorted.length / 2);

        if (sorted.length % 2 === 0) {

            return (
                sorted[middle - 1] +
                sorted[middle]
            ) / 2;

        }

        return sorted[middle];

    },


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
            `Minimum:   ${Math.min(...values).toFixed(3)} ms`
        );

        console.log(
            `Maximum:   ${Math.max(...values).toFixed(3)} ms`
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
    // ZOOM / KAMERAHÖHE
    // ========================================================

    async zoom(fromHeight, toHeight, repetitions = 10) {

        const results = [];

        console.log("");
        console.log(
            `CESIUM KAMERA: ${fromHeight} m → ${toHeight} m`
        );

        console.log(
            `${repetitions} Messungen`
        );

        console.log("");


        for (let i = 0; i < repetitions; i++) {

            console.log(
                `Messung ${i + 1}/${repetitions}`
            );


            // ------------------------------------------------
            // Ausgangszustand herstellen
            // ------------------------------------------------

            this.setCamera(
                fromHeight,
                -90
            );

            await this.waitForStableRender(3);


            // ------------------------------------------------
            // Messung starten
            // ------------------------------------------------

            const start =
                performance.now();


            // ------------------------------------------------
            // Zielposition
            // ------------------------------------------------

            this.setCamera(
                toHeight,
                -90
            );


            // ------------------------------------------------
            // Warten bis gerendert
            // ------------------------------------------------

            await this.waitForStableRender(3);


            const end =
                performance.now();


            const duration =
                end - start;


            results.push(duration);


            console.log(
                `→ ${duration.toFixed(3)} ms`
            );

        }


        this.printResults(
            `CESIUM ${fromHeight} m → ${toHeight} m`,
            results
        );


        return results;
    },


    // ========================================================
    // DATUM
    // ========================================================

    async time(
        fromUnix,
        toUnix,
        repetitions = 10
    ) {

        const results = [];


        console.log("");
        console.log(
            `CESIUM ZEIT: ` +
            `${new Date(fromUnix).toLocaleDateString("de-DE")}` +
            ` → ` +
            `${new Date(toUnix).toLocaleDateString("de-DE")}`
        );

        console.log(
            `${repetitions} Messungen`
        );

        console.log("");


        for (let i = 0; i < repetitions; i++) {

            console.log(
                `Messung ${i + 1}/${repetitions}`
            );


            // ------------------------------------------------
            // Ausgangsdatum
            // ------------------------------------------------

            currentDate =
                new Date(fromUnix);

            myslider.value =
                fromUnix;

            updateLabel();

            updateVisibility();


            await this.waitForStableRender(3);


            // ------------------------------------------------
            // Messung starten
            // ------------------------------------------------

            const start =
                performance.now();


            // ------------------------------------------------
            // Zieldatum
            // ------------------------------------------------

            currentDate =
                new Date(toUnix);

            myslider.value =
                toUnix;

            updateLabel();

            updateVisibility();


            // ------------------------------------------------
            // Rendering abwarten
            // ------------------------------------------------

            await this.waitForStableRender(3);


            const end =
                performance.now();


            const duration =
                end - start;


            results.push(duration);


            console.log(
                `→ ${duration.toFixed(3)} ms`
            );

        }


        this.printResults(
            `CESIUM ZEIT ` +
            `${new Date(fromUnix).getFullYear()} → ` +
            `${new Date(toUnix).getFullYear()}`,
            results
        );


        return results;
    },


    // ========================================================
    // NEIGUNG / PITCH
    // ========================================================

    async pitch(
        fromPitch,
        toPitch,
        repetitions = 10
    ) {

        const results = [];


        console.log("");
        console.log(
            `CESIUM PITCH: ${fromPitch}° → ${toPitch}°`
        );

        console.log(
            `${repetitions} Messungen`
        );

        console.log("");


        // Aktuelle Höhe übernehmen
        const currentHeight =
            viewer.camera.positionCartographic.height;


        for (let i = 0; i < repetitions; i++) {

            console.log(
                `Messung ${i + 1}/${repetitions}`
            );


            // ------------------------------------------------
            // Ausgangszustand
            // ------------------------------------------------

            this.setCamera(
                currentHeight,
                fromPitch
            );


            await this.waitForStableRender(3);


            // ------------------------------------------------
            // Messung starten
            // ------------------------------------------------

            const start =
                performance.now();


            // ------------------------------------------------
            // Zielpitch
            // ------------------------------------------------

            this.setCamera(
                currentHeight,
                toPitch
            );


            // ------------------------------------------------
            // Rendering abwarten
            // ------------------------------------------------

            await this.waitForStableRender(3);


            const end =
                performance.now();


            const duration =
                end - start;


            results.push(duration);


            console.log(
                `→ ${duration.toFixed(3)} ms`
            );

        }


        this.printResults(
            `CESIUM PITCH ${fromPitch}° → ${toPitch}°`,
            results
        );


        return results;
    }

};