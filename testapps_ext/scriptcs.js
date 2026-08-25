Cesium.Ion.defaultAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiIzNGE5YTY3My04YjAxLTQwYmYtYThlMC0yNDYxNmM2YmY1OGIiLCJpZCI6NDE5MDI3LCJpYXQiOjE3NzYzMzAyMTB9.U21eT2C32h8iSc6XOhyBBMjeI4Jj4kZ4ybin-pC4ej8";
// ============================================================
// INITIAL LOAD BENCHMARK – START
// ============================================================

const initialLoadStart = performance.now();

const INITIAL_LOAD_STORAGE_KEY = "cesiumInitialLoadResults";
    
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
    url: "https://api.cesium.com/assets/5115262/sources/tileset.json"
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

// ============================================================
// CESIUM INITIAL LOAD BENCHMARK – 10 MESSUNGEN
// ============================================================

(function () {

    let stableFrames = 0;

    const REQUIRED_STABLE_FRAMES = 3;


    // --------------------------------------------------------
    // NACH JEDEM FRAME PRÜFEN
    // --------------------------------------------------------

    const removeListener =
        viewer.scene.postRender.addEventListener(() => {


            // ------------------------------------------------
            // Tileset noch nicht bereit
            // ------------------------------------------------

            if (!tileset.ready) {

                stableFrames = 0;

                return;

            }


            // ------------------------------------------------
            // 3D Tiles für aktuelle Ansicht laden noch
            // ------------------------------------------------

            if (!tileset.tilesLoaded) {

                stableFrames = 0;

                return;

            }


            // ------------------------------------------------
            // Stabilen Frame zählen
            // ------------------------------------------------

            stableFrames++;


            if (
                stableFrames <
                REQUIRED_STABLE_FRAMES
            ) {

                return;

            }


            // ------------------------------------------------
            // Listener entfernen
            // ------------------------------------------------

            removeListener();


            // ------------------------------------------------
            // Messzeit berechnen
            // ------------------------------------------------

            const end =
                performance.now();


            const duration =
                end -
                initialLoadStart;


            // ------------------------------------------------
            // Bisherige Messungen laden
            // ------------------------------------------------

            const results =
                JSON.parse(
                    localStorage.getItem(
                        INITIAL_LOAD_STORAGE_KEY
                    ) || "[]"
                );


            // ------------------------------------------------
            // Aktuelle Messung speichern
            // ------------------------------------------------

            results.push(duration);


            localStorage.setItem(
                INITIAL_LOAD_STORAGE_KEY,
                JSON.stringify(results)
            );


            console.log("");
            console.log(
                "======================================"
            );

            console.log(
                "CESIUM INITIAL LOAD"
            );

            console.log(
                "======================================"
            );

            console.log(
                `Messung ${results.length}/10: ` +
                `${duration.toFixed(3)} ms`
            );


            // ------------------------------------------------
            // NACH 10 MESSUNGEN
            // ------------------------------------------------

            if (results.length >= 10) {

                console.log("");
                console.log(
                    "========== ERGEBNIS =========="
                );


                results.forEach(
                    (value, index) => {

                        console.log(
                            `Messung ${index + 1}: ` +
                            `${value.toFixed(3)} ms`
                        );

                    }
                );


                const sum =
                    results.reduce(
                        (a, b) => a + b,
                        0
                    );


                const average =
                    sum /
                    results.length;


                const sorted =
                    [...results].sort(
                        (a, b) => a - b
                    );


                const median =
                    (
                        sorted[4] +
                        sorted[5]
                    ) / 2;


                console.log(
                    "--------------------------------------"
                );


                console.log(
                    `Minimum: ${Math.min(...results).toFixed(3)} ms`
                );


                console.log(
                    `Maximum: ${Math.max(...results).toFixed(3)} ms`
                );


                console.log(
                    `Mittelwert: ${average.toFixed(3)} ms`
                );


                console.log(
                    `Median: ${median.toFixed(3)} ms`
                );


                console.log(
                    "======================================"
                );


                // Benchmark zurücksetzen

                localStorage.removeItem(
                    INITIAL_LOAD_STORAGE_KEY
                );


            } else {

                // ------------------------------------------------
                // NÄCHSTE MESSUNG
                // ------------------------------------------------

                console.log(
                    "Nächste Messung startet in 1 Sekunde..."
                );


                setTimeout(() => {

                    location.reload();

                }, 1000);

            }

        });

})();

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