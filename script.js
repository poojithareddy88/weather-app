const searchBtn = document.getElementById("searchBtn");
const cityInput = document.getElementById("cityInput");
const weatherCard = document.getElementById("weatherCard");
const statusMessage = document.getElementById("statusMessage");
const darkModeBtn = document.getElementById("darkModeBtn");
const locationBtn = document.getElementById("locationBtn");
const unitToggle = document.getElementById("unitToggle");
const recentSearches = document.getElementById("recentSearches");

let isCelsius = true;
let currentWeatherData = null;

searchBtn.addEventListener("click", () => getWeather(cityInput.value.trim()));
cityInput.addEventListener("keypress", (e) => e.key === "Enter" && getWeather(cityInput.value.trim()));
darkModeBtn.addEventListener("click", toggleDarkMode);
locationBtn.addEventListener("click", getUserLocation);
unitToggle.addEventListener("click", toggleUnit);

loadRecentSearches();
loadDarkMode();

function toggleDarkMode() {
    document.body.classList.toggle("dark-mode");
    darkModeBtn.textContent = document.body.classList.contains("dark-mode") ? "☀️" : "🌙";
    localStorage.setItem("darkMode", document.body.classList.contains("dark-mode"));
}

function loadDarkMode() {
    if (localStorage.getItem("darkMode") === "true") {
        document.body.classList.add("dark-mode");
        darkModeBtn.textContent = "☀️";
    }
}

function toggleUnit() {
    isCelsius = !isCelsius;
    unitToggle.textContent = isCelsius ? "°F" : "°C";
    if (currentWeatherData) displayWeather(currentWeatherData);
}

function getUserLocation() {
    if (!navigator.geolocation) {
        statusMessage.textContent = "Geolocation not supported";
        return;
    }
    statusMessage.textContent = "Getting location...";
    navigator.geolocation.getCurrentPosition(
        (position) => getWeatherByCoords(position.coords.latitude, position.coords.longitude),
        () => statusMessage.textContent = "Location access denied"
    );
}

async function getWeatherByCoords(lat, lon) {
    try {
        const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?latitude=${lat}&longitude=${lon}&count=1`);
        const geoData = await geoResponse.json();
        if (geoData.results?.[0]) {
            await getWeather(geoData.results[0].name);
        }
    } catch {
        statusMessage.textContent = "Failed to get location";
    }
}

async function getWeather(city) {
    if (!city) {
        statusMessage.textContent = "Please enter a city name.";
        weatherCard.style.display = "none";
        return;
    }

    statusMessage.textContent = "Loading...";
    weatherCard.style.display = "none";

    try {
        const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`);
        const geoData = await geoResponse.json();

        if (!geoData.results?.length) throw new Error("City not found");

        const { latitude, longitude, name, country } = geoData.results[0];

        const weatherResponse = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=temperature_2m,weathercode&daily=weathercode,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6`
        );

        const weatherData = await weatherResponse.json();
        currentWeatherData = { ...weatherData, name, country };
        
        displayWeather(currentWeatherData);
        saveRecentSearch(city);
        statusMessage.textContent = "";

    } catch {
        statusMessage.textContent = "City not found. Please try again.";
        weatherCard.style.display = "none";
    }
}

function displayWeather(data) {
    const weather = data.current_weather;
    const temp = isCelsius ? weather.temperature : (weather.temperature * 9/5 + 32);
    const unit = isCelsius ? "°C" : "°F";

    document.getElementById("cityName").textContent = `${data.name}, ${data.country}`;
    document.getElementById("temperature").textContent = Math.round(temp);
    document.getElementById("unit").textContent = unit;
    document.getElementById("windSpeed").textContent = weather.windspeed;
    document.getElementById("condition").textContent = getWeatherDescription(weather.weathercode);
    document.getElementById("weatherIcon").textContent = getWeatherIcon(weather.weathercode);
    document.getElementById("humidity").textContent = data.hourly.relativehumidity_2m?.[0] || "N/A";

    updateBackground(weather.weathercode);
    displayHourlyForecast(data.hourly);
    displayDailyForecast(data.daily);
    
    weatherCard.style.display = "block";
}

function updateBackground(code) {
    document.body.classList.remove('clear-sky', 'cloudy', 'rainy', 'snowy', 'foggy', 'thunderstorm');
    
    if ([0, 1].includes(code)) document.body.classList.add('clear-sky');
    else if ([2, 3].includes(code)) document.body.classList.add('cloudy');
    else if ([51, 61, 63, 65, 80, 81].includes(code)) document.body.classList.add('rainy');
    else if ([71, 73, 75, 77, 85, 86].includes(code)) document.body.classList.add('snowy');
    else if ([45, 48].includes(code)) document.body.classList.add('foggy');
    else if ([95, 96, 99].includes(code)) document.body.classList.add('thunderstorm');
}

function displayHourlyForecast(hourly) {
    const html = `
        <h3>Hourly Forecast</h3>
        <div class="hourly-items">
            ${hourly.time.slice(0, 8).map((time, i) => `
                <div class="hourly-item">
                    <div>${new Date(time).getHours()}:00</div>
                    <div>${getWeatherIcon(hourly.weathercode[i])}</div>
                    <div>${Math.round(isCelsius ? hourly.temperature_2m[i] : hourly.temperature_2m[i] * 9/5 + 32)}°</div>
                </div>
            `).join('')}
        </div>
    `;
    document.getElementById("hourlyForecast").innerHTML = html;
}

function displayDailyForecast(daily) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const html = `
        <h3>5-Day Forecast</h3>
        <div class="forecast-items">
            ${daily.time.slice(1, 6).map((date, i) => {
                const d = new Date(date);
                const maxTemp = Math.round(isCelsius ? daily.temperature_2m_max[i+1] : daily.temperature_2m_max[i+1] * 9/5 + 32);
                const minTemp = Math.round(isCelsius ? daily.temperature_2m_min[i+1] : daily.temperature_2m_min[i+1] * 9/5 + 32);
                return `
                    <div class="forecast-item">
                        <div class="forecast-date">${days[d.getDay()]}</div>
                        <div class="forecast-icon">${getWeatherIcon(daily.weathercode[i+1])}</div>
                        <div class="forecast-temp">${maxTemp}° / ${minTemp}°</div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
    document.getElementById("forecast").innerHTML = html;
}

function saveRecentSearch(city) {
    let searches = JSON.parse(localStorage.getItem("recentSearches") || "[]");
    searches = [city, ...searches.filter(s => s !== city)].slice(0, 5);
    localStorage.setItem("recentSearches", JSON.stringify(searches));
    loadRecentSearches();
}

function loadRecentSearches() {
    const searches = JSON.parse(localStorage.getItem("recentSearches") || "[]");
    recentSearches.innerHTML = searches.map(city => 
        `<span class="recent-tag" onclick="getWeather('${city}')">${city}</span>`
    ).join('');
}

function getWeatherIcon(code) {
    const icons = {
        0: "☀️", 1: "🌤", 2: "⛅", 3: "☁️", 45: "🌫", 48: "🌫",
        51: "🌦", 61: "🌧", 71: "❄️", 95: "⛈"
    };
    return icons[code] || "🌤";
}

function getWeatherDescription(code) {
    const weatherCodes = {
        0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast",
        45: "Fog", 48: "Depositing Rime Fog", 51: "Light Drizzle", 61: "Rain",
        71: "Snow", 95: "Thunderstorm"
    };
    return weatherCodes[code] || "Weather condition unavailable";
}
