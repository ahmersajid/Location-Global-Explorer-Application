/* =========================
   GLOBAL ELEMENTS
========================= */
const cardsArea = document.getElementById("cards");
const getSearch = document.getElementById("searchInput");
const locBtn = document.getElementById("locBtn");
const recentSearchesList = document.getElementById("recentSearches");
const viewModeSelect = document.getElementById("viewMode");
let recentSearches = [];
let currentCountry = null;
let map = null;

// Load recent searches from localStorage
if (localStorage.getItem('recentSearches')) {
    recentSearches = JSON.parse(localStorage.getItem('recentSearches'));
    updateRecentSearches();
}

// Add event listeners
getSearch.addEventListener("keypress", function(e) {
    if (e.key === 'Enter') {
        searchCountry();
    }
});

locBtn.addEventListener("click", getLocation);
viewModeSelect.addEventListener("change", switchViewMode);

// SIMPLE MOBILE FIX
function fixMobileLayout() {
    if (window.innerWidth <= 768) {
        // Force all main containers to 100% width
        const containers = [
            '.main-content',
            '.sidebar', 
            '.sidebar-section',
            '.cards-area',
            '.hero-card',
            '.neighbors-section',
            '.map-info'
        ];
        
        containers.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(el => {
                if (el) {
                    el.style.width = '100%';
                    el.style.maxWidth = '100%';
                    el.style.boxSizing = 'border-box';
                    el.style.marginLeft = '0';
                    el.style.marginRight = '0';
                }
            });
        });
        
        // Fix sidebar specifically
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.style.margin = '0 auto 1rem';
            sidebar.style.padding = '0';
        }
        
        // Fix map container
        const mapContainer = document.getElementById('mapContainer');
        if (mapContainer) {
            mapContainer.style.width = '100%';
            if (map) {
                setTimeout(() => map.invalidateSize(), 100);
            }
        }
        
        // Make sure all inputs fit
        const inputs = document.querySelectorAll('input, select, button');
        inputs.forEach(input => {
            if (input) {
                input.style.maxWidth = '100%';
                input.style.boxSizing = 'border-box';
            }
        });
    }
}

// Run mobile fix on load and resize
window.addEventListener('load', fixMobileLayout);
window.addEventListener('resize', fixMobileLayout);

// Also run after any DOM updates
const observer = new MutationObserver(() => {
    setTimeout(fixMobileLayout, 50);
});
observer.observe(document.body, { childList: true, subtree: true });

/* =========================
   VIEW MODE SWITCH
========================= */
function switchViewMode() {
    const mode = viewModeSelect.value;
    
    if (!currentCountry) {
        showNotification("Search a country first to view map", "info");
        viewModeSelect.value = "country";
        return;
    }
    
    if (mode === "map") {
        renderMapView(currentCountry);
    } else {
        renderCountryView(currentCountry);
    }
}

function renderMapView(country) {
    cardsArea.innerHTML = `
        <div class="hero-card">
            <div class="hero-content">
                <div class="hero-header">
                    <div>
                        <h1 class="hero-title">${country.name.common} Map</h1>
                        <p class="hero-subtitle">Explore ${country.name.common}'s geographical location</p>
                    </div>
                </div>
                
                <div class="divider"></div>
                
                <div id="mapContainer" style="height: 400px; width: 100%; border-radius: var(--border-radius); overflow: hidden; margin: 1rem 0;"></div>
                
                <div class="map-info">
                    <div class="map-stats">
                        <div class="map-stat">
                            <div class="map-stat-label">Latitude</div>
                            <div class="map-stat-value">${country.latlng?.[0] || "N/A"}</div>
                        </div>
                        <div class="map-stat">
                            <div class="map-stat-label">Longitude</div>
                            <div class="map-stat-value">${country.latlng?.[1] || "N/A"}</div>
                        </div>
                        <div class="map-stat">
                            <div class="map-stat-label">Region</div>
                            <div class="map-stat-value">${country.region}</div>
                        </div>
                        <div class="map-stat">
                            <div class="map-stat-label">Subregion</div>
                            <div class="map-stat-value">${country.subregion || "N/A"}</div>
                        </div>
                    </div>
                </div>
                
                <div style="text-align: center; margin-top: 2rem; width: 100%;">
                    <button class="search-btn" onclick="renderCountryView(currentCountry)" style="width: 100%; max-width: 250px; padding: 0.8rem 1.5rem; margin: 0 auto; display: block;">
                        <i class="fas fa-arrow-left icon"></i> Back to Country Details
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Initialize map
    initMap(country);
}

function initMap(country) {
    const latlng = country.latlng || [20, 0];
    
    // Remove existing map if any
    if (map) {
        map.remove();
    }
    
    // Create new map
    map = L.map('mapContainer').setView(latlng, 5);
    
    // Add tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        className: 'map-tiles'
    }).addTo(map);
    
    // Add marker for the country
    L.marker(latlng)
        .addTo(map)
        .bindPopup(`
            <b>${country.name.common}</b><br>
            ${country.capital?.[0] || "No capital"}<br>
            Population: ${(country.population / 1000000).toFixed(1)}M
        `)
        .openPopup();
    
    // Add country boundaries if available
    L.circle(latlng, {
        color: 'var(--accent-primary)',
        fillColor: 'var(--accent-primary)',
        fillOpacity: 0.1,
        radius: 200000
    }).addTo(map);
    
    // Fit bounds if country has area
    if (country.area) {
        const radius = Math.sqrt(country.area * 1000000 / Math.PI);
        map.fitBounds([
            [latlng[0] - radius/111000, latlng[1] - radius/111000],
            [latlng[0] + radius/111000, latlng[1] + radius/111000]
        ]);
    }
    
    // Fix map for mobile
    setTimeout(() => {
        if (window.innerWidth <= 768) {
            map.invalidateSize();
        }
    }, 100);
}

function renderCountryView(country) {
    viewModeSelect.value = "country";
    renderMainCountry(country);
    
    const borders = country.borders;
    if (borders && borders.length > 0) {
        fetchNeighborCountries(borders);
    } else {
        cardsArea.innerHTML += `
            <div class="neighbors-section">
                <h3><i class="fas fa-users icon"></i> Neighbors</h3>
                <p style="color: var(--text-secondary); text-align: center; padding: 1.5rem;">
                    No neighboring countries found
                </p>
            </div>
        `;
    }
}

/* =========================
   1. GEOLOCATION DETECTION
========================= */
function getLocation() {
    if (!navigator.geolocation) {
        showNotification("Geolocation is not supported", "error");
        return;
    }

    locBtn.innerHTML = '<span class="loading"></span> Detecting...';
    locBtn.disabled = true;

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            getCountryFromCoords(latitude, longitude);
            locBtn.innerHTML = '<i class="fas fa-location-arrow icon"></i> Get My Country';
            locBtn.disabled = false;
        },
        () => {
            showNotification("Please allow location access", "warning");
            locBtn.innerHTML = '<i class="fas fa-location-arrow icon"></i> Get My Country';
            locBtn.disabled = false;
        }
    );
}

/* =========================
   2. COUNTRY FROM COORDS
========================= */
function getCountryFromCoords(lat, lon) {
    fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`)
        .then(res => res.json())
        .then(data => {
            if (!data.countryName) {
                showNotification("Country not detected", "error");
                return;
            }
            fetchCountryDetails(data.countryName);
        })
        .catch(() => {
            showNotification("Failed to detect country", "error");
        });
}

/* =========================
   3. SEARCH COUNTRY
========================= */
function searchCountry() {
    const searchTerm = getSearch.value.trim();

    if (!searchTerm) {
        showNotification("Please enter a country name", "info");
        return;
    }

    // Add to recent searches
    if (!recentSearches.includes(searchTerm.toLowerCase())) {
        recentSearches.unshift(searchTerm.toLowerCase());
        if (recentSearches.length > 5) recentSearches.pop();
        localStorage.setItem('recentSearches', JSON.stringify(recentSearches));
        updateRecentSearches();
    }

    fetchCountryDetails(searchTerm);
    getSearch.value = "";
}

/* =========================
   4. UPDATE RECENT SEARCHES (WITH DELETE FUNCTIONALITY)
========================= */
function updateRecentSearches() {
    if (!recentSearchesList) return;
    
    recentSearchesList.innerHTML = '';
    
    if (recentSearches.length === 0) {
        const emptyLi = document.createElement('li');
        emptyLi.textContent = "No recent searches";
        emptyLi.style.color = "var(--text-muted)";
        emptyLi.style.fontStyle = "italic";
        recentSearchesList.appendChild(emptyLi);
        return;
    }
    
    recentSearches.forEach((search, index) => {
        const li = document.createElement('li');
        li.className = 'recent-search-item';
        
        li.innerHTML = `
            <div class="recent-search-content" onclick="fetchCountryDetails('${search}')">
                <i class="fas fa-search icon"></i>
                <span class="recent-search-text">${search}</span>
            </div>
            <button class="delete-search-btn" onclick="deleteRecentSearch(${index})" title="Delete this search">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        recentSearchesList.appendChild(li);
    });
    
    // Add clear all button if there are searches
    if (recentSearches.length > 0) {
        const clearAllLi = document.createElement('li');
        clearAllLi.className = 'clear-all-item';
        clearAllLi.innerHTML = `
            <button class="clear-all-btn" onclick="clearAllRecentSearches()">
                <i class="fas fa-trash icon"></i> Clear All
            </button>
        `;
        recentSearchesList.appendChild(clearAllLi);
    }
}

/* =========================
   DELETE RECENT SEARCH FUNCTIONS
========================= */
function deleteRecentSearch(index) {
    event.stopPropagation();
    
    recentSearches.splice(index, 1);
    localStorage.setItem('recentSearches', JSON.stringify(recentSearches));
    updateRecentSearches();
    
    showNotification("Search removed from history", "info");
}

function clearAllRecentSearches() {
    if (recentSearches.length === 0) return;
    
    Swal.fire({
        title: 'Clear All Recent Searches?',
        text: `This will remove ${recentSearches.length} search${recentSearches.length > 1 ? 'es' : ''} from your history. This action cannot be undone.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#bb86fc',
        cancelButtonColor: '#666',
        confirmButtonText: 'Yes, clear all!',
        cancelButtonText: 'Cancel',
        background: '#212121',
        color: '#ffffff',
        customClass: {
            popup: 'sweet-alert-popup',
            title: 'sweet-alert-title',
            confirmButton: 'sweet-alert-confirm',
            cancelButton: 'sweet-alert-cancel'
        }
    }).then((result) => {
        if (result.isConfirmed) {
            recentSearches = [];
            localStorage.setItem('recentSearches', JSON.stringify(recentSearches));
            updateRecentSearches();
            
            Swal.fire({
                title: 'Cleared!',
                text: 'All recent searches have been cleared.',
                icon: 'success',
                confirmButtonColor: '#bb86fc',
                background: '#212121',
                color: '#ffffff',
                timer: 1500,
                showConfirmButton: false
            });
        }
    });
}

/* =========================
   5. FETCH COUNTRY DETAILS
========================= */
function fetchCountryDetails(country) {
    cardsArea.innerHTML = `
        <div class="hero-card">
            <div class="hero-content" style="text-align: center; padding: 3rem; width: 100%;">
                <div class="loading" style="width: 40px; height: 40px; margin: 0 auto 1.5rem;"></div>
                <h3>Discovering ${country}...</h3>
            </div>
        </div>
    `;

    fetch(`https://restcountries.com/v3.1/name/${country}`)
        .then(res => res.json())
        .then(data => {
            currentCountry = data[0];
            renderCountryView(currentCountry);
        })
        .catch(() => {
            showNotification("Country not found", "error");
            cardsArea.innerHTML = '';
            currentCountry = null;
        });
}

/* =========================
   6. RENDER MAIN COUNTRY
========================= */
function renderMainCountry(country) {
    const languages = country.languages
        ? Object.values(country.languages).join(", ")
        : "N/A";

    const currencies = country.currencies
        ? Object.values(country.currencies)
              .map(cur => `${cur.name} (${cur.symbol})`)
              .join(", ")
        : "N/A";

    const demonym = country.demonyms?.eng?.m || "N/A";
    const populationDensity = country.area
        ? (country.population / country.area).toFixed(2)
        : "N/A";

    cardsArea.innerHTML = `
        <div class="hero-card">
            <img src="${country.flags.png || country.flags.svg}" class="hero-flag" alt="${country.name.common} Flag">
            <div class="hero-content">
                <div class="hero-header">
                    <div>
                        <h1 class="hero-title">${country.name.common}</h1>
                        <p class="hero-subtitle">${country.name.official}</p>
                    </div>
                    <div class="hero-badges">
                        ${country.unMember ? '<span class="badge badge-un">UN Member</span>' : ''}
                        ${country.independent ? '<span class="badge badge-ind">Independent</span>' : ''}
                    </div>
                </div>

                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-card-title">Population</div>
                        <div class="stat-card-value">${(country.population / 1000000).toFixed(1)}<span class="stat-card-unit">M</span></div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-title">Area</div>
                        <div class="stat-card-value">${(country.area / 1000).toFixed(0)}<span class="stat-card-unit">k km²</span></div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-title">Capital</div>
                        <div class="stat-card-value">${country.capital?.[0] || "N/A"}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-title">Region</div>
                        <div class="stat-card-value">${country.region}</div>
                    </div>
                </div>

                <div class="details-grid">
                    <div class="detail-item">
                        <span class="detail-label">Languages</span>
                        <span class="detail-value">${languages}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Currencies</span>
                        <span class="detail-value">${currencies}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Demonym</span>
                        <span class="detail-value">${demonym}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Time Zones</span>
                        <span class="detail-value">${country.timezones.join(", ")}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Top-Level Domain</span>
                        <span class="detail-value">${country.tld?.join(", ") || "N/A"}</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Driving Side</span>
                        <span class="detail-value">${country.car?.side || "N/A"}</span>
                    </div>
                </div>

                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-card-title">Population Density</div>
                        <div class="stat-card-value">${populationDensity}<span class="stat-card-unit">/km²</span></div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-title">Neighbors</div>
                        <div class="stat-card-value">${country.borders?.length || 0}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-title">Latitude</div>
                        <div class="stat-card-value">${country.latlng?.[0] || "N/A"}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-title">Longitude</div>
                        <div class="stat-card-value">${country.latlng?.[1] || "N/A"}</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

/* =========================
   7. FETCH NEIGHBOR COUNTRIES
========================= */
function fetchNeighborCountries(borderCodes) {
    fetch(`https://restcountries.com/v3.1/alpha?codes=${borderCodes.join(",")}`)
        .then(res => res.json())
        .then(data => {
            renderNeighborCountries(data);
        })
        .catch(() => {
            cardsArea.innerHTML += `
                <div class="neighbors-section">
                    <h3><i class="fas fa-users icon"></i> Neighbors</h3>
                    <p style="color: var(--text-secondary); text-align: center; padding: 1.5rem;">
                        Failed to load neighboring countries
                    </p>
                </div>
            `;
        });
}

/* =========================
   8. RENDER NEIGHBOR COUNTRIES
========================= */
function renderNeighborCountries(countries) {
    cardsArea.innerHTML += `
        <div class="neighbors-section">
            <h3><i class="fas fa-users icon"></i> Neighboring Countries</h3>
            <div class="neighbors-grid">
    `;

    countries.forEach(country => {
        cardsArea.innerHTML += `
            <div class="neighbor-card">
                <img src="${country.flags.png}" class="neighbor-flag" alt="${country.name.common} Flag">
                <div class="neighbor-name">${country.name.common}</div>
                <div class="neighbor-info">
                    <i class="fas fa-city icon"></i>
                    ${country.capital?.[0] || "N/A"}
                </div>
                <div class="neighbor-info">
                    <i class="fas fa-globe icon"></i>
                    ${country.region}
                </div>
            </div>
        `;
    });

    cardsArea.innerHTML += `
            </div>
        </div>
    `;
}

/* =========================
   9. NOTIFICATION SYSTEM
========================= */
function showNotification(message, type = "info") {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
        ${message}
    `;
    
    document.body.appendChild(notification);
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'error' ? '#cf6679' : type === 'warning' ? '#ffb74d' : '#03dac6'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: var(--shadow);
        z-index: 10000;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        animation: slideIn 0.3s ease-out;
        max-width: 90%;
        box-sizing: border-box;
    `;
    
    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeOut {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(100px); }
    }
    @keyframes slideIn {
        from { opacity: 0; transform: translateX(-20px); }
        to { opacity: 1; transform: translateX(0); }
    }
`;
document.head.appendChild(style);