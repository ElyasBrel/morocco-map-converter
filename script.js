let map;
let marker; // This is the original marker for conversion/map clicks
let infoWindow;

let currentLocationMarker; // New marker for current location
let currentLocationLatLng = null; // Store current location for route drawing

let destinationMarker; // New marker for destination
let destinationLatLng = null; // Store destination for route drawing

let routePolyline; // The line drawn between current and destination

// Define the EPSG:26191 projection for Morocco (North)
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

    // Original marker for conversion/map clicks (draggable)
    marker = new google.maps.Marker({
        map: map,
        position: MOROCCO_CENTER_WGS84,
        draggable: true,
        title: "Conversion/Click Marker"
    });

    // New marker for current location (blue circle)
    currentLocationMarker = new google.maps.Marker({
        map: map,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: '#00F', // Blue
            fillOpacity: 1,
            strokeWeight: 0
        },
        title: "Your Current Location"
    });
    currentLocationMarker.setVisible(false); // Hidden by default

    // New marker for destination (red arrow)
    destinationMarker = new google.maps.Marker({
        map: map,
        icon: {
            path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 7,
            fillColor: '#F00', // Red
            fillOpacity: 1,
            strokeWeight: 1,
            strokeColor: '#F00'
        },
        title: "Destination"
    });
    destinationMarker.setVisible(false); // Hidden by default

    infoWindow = new google.maps.InfoWindow();

    // Event listener for map clicks (updates main inputs and conversion marker)
    map.addListener("click", (mapsMouseEvent) => {
        const latLng = mapsMouseEvent.latLng;
        updateInputsFromWGS84(latLng.lat(), latLng.lng());
        placeMarkerAndCenter(latLng.lat(), latLng.lng()); // This uses the main 'marker'
        showMessage(`Map Clicked: WGS84 Lat: ${latLng.lat().toFixed(6)}, Lon: ${latLng.lng().toFixed(6)}`, "info");
    });

    // Event listener for main marker drag end (updates main inputs)
    marker.addListener("dragend", (event) => {
        const latLng = event.latLng;
        updateInputsFromWGS84(latLng.lat(), latLng.lng());
        showMessage(`Marker Dragged: WGS84 Lat: ${latLng.lat().toFixed(6)}, Lon: ${latLng.lng().toFixed(6)}`, "info");
    });

    // Initialize polyline for the route
    routePolyline = new google.maps.Polyline({
        path: [], // Initially empty
        geodesic: true, // Follows the curvature of the earth
        strokeColor: '#FF0000', // Red
        strokeOpacity: 1.0,
        strokeWeight: 3
    });
    routePolyline.setMap(map); // Add to map, but it will be invisible until path is set

    // Initial display of center coordinates in conversion inputs
    updateInputsFromWGS84(MOROCCO_CENTER_WGS84.lat, MOROCCO_CENTER_WGS84.lng);
}

// --- Coordinate Conversion & Display (Existing functions, slightly updated message types) ---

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

// --- New Geolocation & Routing Functions ---

function getCurrentLocation() {
    if (navigator.geolocation) {
        showMessage("Getting your current location...", "info");
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                currentLocationLatLng = { lat: lat, lng: lng }; // Store for route

                currentLocationMarker.setPosition(currentLocationLatLng);
                currentLocationMarker.setVisible(true);
                map.setCenter(currentLocationLatLng);
                map.setZoom(15);

                document.getElementById('currentLocationDisplay').textContent =
                    `WGS84: Lat ${lat.toFixed(6)}, Lon ${lng.toFixed(6)}`;

                showMessage(`Current location found: Lat ${lat.toFixed(6)}, Lon ${lng.toFixed(6)}`, "success");

                // If a destination is already set, draw the route
                if (destinationLatLng) {
                    drawRoute();
                }
            },
            (error) => {
                let errorMessage;
                switch (error.code) {
                    case error.PERMISSION_DENIED:
                        errorMessage = "User denied the request for Geolocation. Please allow location access.";
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMessage = "Location information is unavailable.";
                        break;
                    case error.TIMEOUT:
                        errorMessage = "The request to get user location timed out.";
                        break;
                    case error.UNKNOWN_ERROR:
                        errorMessage = "An unknown error occurred.";
                        break;
                }
                showMessage(`Error getting current location: ${errorMessage}`, "error");
                document.getElementById('currentLocationDisplay').textContent = "Location not available.";
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 } // Options for getCurrentPosition
        );
    } else {
        showMessage("Geolocation is not supported by this browser.", "error");
        document.getElementById('currentLocationDisplay').textContent = "Geolocation not supported.";
    }
}

function setDestinationAndDrawRoute() {
    const destLat = parseFloat(document.getElementById('destLat').value);
    const destLon = parseFloat(document.getElementById('destLon').value);

    if (isNaN(destLat) || isNaN(destLon)) {
        showMessage("Please enter valid WGS84 Latitude and Longitude for destination.", "error");
        return;
    }

    destinationLatLng = { lat: destLat, lng: destLon }; // Store for route

    destinationMarker.setPosition(destinationLatLng);
    destinationMarker.setVisible(true);
    map.setCenter(destinationLatLng); // Center on destination
    map.setZoom(12); // Adjust zoom to see both points if possible

    showMessage(`Destination set: Lat ${destLat.toFixed(6)}, Lon ${destLon.toFixed(6)}`, "info");

    if (currentLocationLatLng) {
        drawRoute();
    } else {
        showMessage("Please get your current location first to draw the route.", "warning");
    }
}

function drawRoute() {
    if (currentLocationLatLng && destinationLatLng) {
        const path = [currentLocationLatLng, destinationLatLng];
        routePolyline.setPath(path);
        routePolyline.setMap(map); // Ensure it's on the map
        showMessage("Route drawn from current location to destination.", "success");

        // Fit map to show both markers
        const bounds = new google.maps.LatLngBounds();
        bounds.extend(currentLocationLatLng);
        bounds.extend(destinationLatLng);
        map.fitBounds(bounds);
    } else {
        showMessage("Cannot draw route: both current location and destination must be set.", "warning");
    }
}

function clearRoute() {
    routePolyline.setPath([]); // Clear the path
    routePolyline.setMap(null); // Remove from map
    currentLocationMarker.setVisible(false); // Hide current location marker
    destinationMarker.setVisible(false); // Hide destination marker
    currentLocationLatLng = null;
    destinationLatLng = null;
    document.getElementById('currentLocationDisplay').textContent = '';
    document.getElementById('destLat').value = '';
    document.getElementById('destLon').value = '';
    showMessage("Route and destination cleared.", "info");
}

// --- Message Display Function (Enhanced with types) ---

function showMessage(message, type = "info") {
    const messageBox = document.getElementById('messageBox');
    messageBox.textContent = message;
    messageBox.style.display = 'block';
    messageBox.style.backgroundColor = getMessageBackgroundColor(type);
    messageBox.style.borderColor = getMessageBorderColor(type);

    // Hide after 5 seconds
    setTimeout(() => {
        messageBox.style.display = 'none';
    }, 5000);
}

function getMessageBackgroundColor(type) {
    switch (type) {
        case "error": return '#ffe0e0'; // Light red
        case "warning": return '#fffacd'; // Light yellow
        case "success": return '#e0ffe0'; // Light green
        case "info":
        default: return '#f0f8ff'; // Light blue
    }
}

function getMessageBorderColor(type) {
    switch (type) {
        case "error": return '#ffc0c0';
        case "warning": return '#ffe5b4';
        case "success": return '#c0ffc0';
        case "info":
        default: return '#add8e6';
    }
}

// --- Conversion Functions (triggered by buttons - no changes needed here) ---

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
        document.getElementById('wgs84Lat').value = lat.toFixed(6); // Update conversion inputs
        document.getElementById('wgs84Lon').value = lon.toFixed(6);
        showMessage(`Map centered at EPSG:26191: ${x.toFixed(2)}, ${y.toFixed(2)}`, "info");
    } catch (e) {
        showMessage("Error converting EPSG:26191 to WGS84 for map: " + e.message, "error");
    }
}