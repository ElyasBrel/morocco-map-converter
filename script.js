let map;
let marker;
let infoWindow; // For displaying coordinates on map click

// Define the EPSG:26191 projection for Morocco (North)
// This definition is critical. It's for T_Mercator, GRS80 ellipsoid,
// and includes a WGS84 datum transformation.
// Source: https://epsg.io/26191-proj4
proj4.defs("EPSG:26191", "+proj=tmerc +lat_0=33 +lon_0=-5 +k=0.9996 +x_0=500000 +y_0=300000 +ellps=GRS80 +towgs84=-168,-63,222,0,0,0,0 +units=m +no_defs +type=crs");

// Morocco's approximate center (WGS84) for initial map view
const MOROCCO_CENTER_WGS84 = { lat: 33.58831, lng: -7.61138 }; // Casablanca

function initMap() {
    map = new google.maps.Map(document.getElementById("map"), {
        center: MOROCCO_CENTER_WGS84,
        zoom: 7,
        mapTypeId: google.maps.MapTypeId.SATELLITE, // Display satellite imagery
        disableDefaultUI: false,
    });

    marker = new google.maps.Marker({
        map: map,
        position: MOROCCO_CENTER_WGS84,
        draggable: true, // Allow user to drag the marker
        title: "Location"
    });

    infoWindow = new google.maps.InfoWindow();

    // Event listener for map clicks
    map.addListener("click", (mapsMouseEvent) => {
        const latLng = mapsMouseEvent.latLng;
        updateInputsFromWGS84(latLng.lat(), latLng.lng());
        placeMarkerAndCenter(latLng.lat(), latLng.lng());
        showMessage(`Map Clicked: WGS84 Lat: ${latLng.lat().toFixed(6)}, Lon: ${latLng.lng().toFixed(6)}`, "info");
    });

    // Event listener for marker drag end
    marker.addListener("dragend", (event) => {
        const latLng = event.latLng;
        updateInputsFromWGS84(latLng.lat(), latLng.lng());
        showMessage(`Marker Dragged: WGS84 Lat: ${latLng.lat().toFixed(6)}, Lon: ${latLng.lng().toFixed(6)}`, "info");
    });

    // Initial display of center coordinates
    updateInputsFromWGS84(MOROCCO_CENTER_WGS84.lat, MOROCCO_CENTER_WGS84.lng);
}

function updateInputsFromWGS84(lat, lon) {
    document.getElementById('wgs84Lat').value = lat.toFixed(6);
    document.getElementById('wgs84Lon').value = lon.toFixed(6);

    try {
        const [x, y] = proj4("EPSG:4326", "EPSG:26191", [lon, lat]); // proj4 expects [lon, lat]
        document.getElementById('epsg26191X').value = x.toFixed(2);
        document.getElementById('epsg26191Y').value = y.toFixed(2);
    } catch (e) {
        showMessage("Error converting WGS84 to EPSG:26191: " + e.message, "error");
        document.getElementById('epsg26191X').value = 'N/A';
        document.getElementById('epsg26191Y').value = 'N/A';
    }
}

function updateInputsFrom26191(x, y) {
    document.getElementById('epsg26191X').value = x.toFixed(2);
    document.getElementById('epsg26191Y').value = y.toFixed(2);

    try {
        const [lon, lat] = proj4("EPSG:26191", "EPSG:4326", [x, y]); // proj4 expects [x, y] for projected
        document.getElementById('wgs84Lat').value = lat.toFixed(6);
        document.getElementById('wgs84Lon').value = lon.toFixed(6);
    } catch (e) {
        showMessage("Error converting EPSG:26191 to WGS84: " + e.message, "error");
        document.getElementById('wgs84Lat').value = 'N/A';
        document.getElementById('wgs84Lon').value = 'N/A';
    }
}

function placeMarkerAndCenter(lat, lng) {
    const latLng = { lat: parseFloat(lat), lng: parseFloat(lng) };
    marker.setPosition(latLng);
    map.setCenter(latLng);
    map.setZoom(15); // Zoom in when placing a marker
    infoWindow.setContent(`WGS84: ${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    infoWindow.open(map, marker);
}

function showMessage(message, type = "info") {
    const messageBox = document.getElementById('messageBox');
    messageBox.textContent = message;
    messageBox.style.display = 'block';
    messageBox.style.backgroundColor = type === "error" ? '#ffe0e0' : '#f0f8ff';
    messageBox.style.borderColor = type === "error" ? '#ffc0c0' : '#add8e6';

    // Hide after 5 seconds
    setTimeout(() => {
        messageBox.style.display = 'none';
    }, 5000);
}

// --- Conversion Functions (triggered by buttons) ---

function convertWGS84To26191() {
    const lat = parseFloat(document.getElementById('wgs84Lat').value);
    const lon = parseFloat(document.getElementById('wgs84Lon').value);

    if (isNaN(lat) || isNaN(lon)) {
        showMessage("Please enter valid WGS84 Latitude and Longitude.", "error");
        return;
    }

    updateInputsFromWGS84(lat, lon);
    showMessage("WGS84 converted to EPSG:26191.", "info");
}

function convert26191ToWGS84() {
    const x = parseFloat(document.getElementById('epsg26191X').value);
    const y = parseFloat(document.getElementById('epsg26191Y').value);

    if (isNaN(x) || isNaN(y)) {
        showMessage("Please enter valid EPSG:26191 X and Y coordinates.", "error");
        return;
    }

    updateInputsFrom26191(x, y);
    showMessage("EPSG:26191 converted to WGS84.", "info");
}

function goToWGS84OnMap() {
    const lat = parseFloat(document.getElementById('wgs84Lat').value);
    const lon = parseFloat(document.getElementById('wgs84Lon').value);

    if (isNaN(lat) || isNaN(lon)) {
        showMessage("Please enter valid WGS84 Latitude and Longitude to go to map.", "error");
        return;
    }

    placeMarkerAndCenter(lat, lon);
    showMessage(`Map centered at WGS84: ${lat.toFixed(6)}, ${lon.toFixed(6)}`, "info");
}

function goTo26191OnMap() {
    const x = parseFloat(document.getElementById('epsg26191X').value);
    const y = parseFloat(document.getElementById('epsg26191Y').value);

    if (isNaN(x) || isNaN(y)) {
        showMessage("Please enter valid EPSG:26191 X and Y coordinates to go to map.", "error");
        return;
    }

    try {
        const [lon, lat] = proj4("EPSG:26191", "EPSG:4326", [x, y]);
        placeMarkerAndCenter(lat, lon);
        document.getElementById('wgs84Lat').value = lat.toFixed(6);
        document.getElementById('wgs84Lon').value = lon.toFixed(6);
        showMessage(`Map centered at EPSG:26191: ${x.toFixed(2)}, ${y.toFixed(2)}`, "info");
    } catch (e) {
        showMessage("Error converting EPSG:26191 to WGS84 for map: " + e.message, "error");
    }
}