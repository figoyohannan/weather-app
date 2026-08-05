/**
 * SkyPulse Weather Application - Core Engine
 * Integrates Open-Meteo REST API, Geocoding, Geolocation, Canvas Themes, Chart.js & Favorites
 */

class SkyPulseApp {
  constructor() {
    this.currentUnit = localStorage.getItem('skypulse_unit') || 'metric'; // 'metric' (°C, km/h) or 'imperial' (°F, mph)
    this.currentLocation = null; // { name, country, lat, lon }
    this.weatherData = null;
    this.aqiData = null;
    this.favorites = JSON.parse(localStorage.getItem('skypulse_favs') || '["London", "New York", "Tokyo"]');
    this.tempChart = null;

    // DOM Elements
    this.dom = {
      locationInput: document.getElementById('location-input'),
      suggestionsBox: document.getElementById('search-suggestions'),
      clearBtn: document.getElementById('clear-search-btn'),
      geoBtn: document.getElementById('geo-btn'),
      unitCBtn: document.getElementById('unit-c-btn'),
      unitFBtn: document.getElementById('unit-f-btn'),
      favoritesList: document.getElementById('favorites-list'),
      favToggleBtn: document.getElementById('fav-toggle-btn'),
      loaderOverlay: document.getElementById('loader-overlay'),
      loaderMsg: document.getElementById('loader-msg'),

      // Weather Displays
      currentCity: document.getElementById('current-city'),
      currentDate: document.getElementById('current-date'),
      conditionBadge: document.getElementById('condition-badge'),
      currentTemp: document.getElementById('current-temp'),
      highTemp: document.getElementById('high-temp'),
      lowTemp: document.getElementById('low-temp'),
      iconContainer: document.getElementById('weather-icon-container'),

      // Hero Stats
      feelsLike: document.getElementById('feels-like'),
      humidity: document.getElementById('humidity'),
      windSpeed: document.getElementById('wind-speed'),
      pressure: document.getElementById('pressure'),

      // Highlights
      aqiValue: document.getElementById('aqi-value'),
      aqiStatus: document.getElementById('aqi-status'),
      aqiProgress: document.getElementById('aqi-progress'),
      aqiDesc: document.getElementById('aqi-desc'),

      uvValue: document.getElementById('uv-value'),
      uvStatus: document.getElementById('uv-status'),
      uvProgress: document.getElementById('uv-progress'),
      uvAdvice: document.getElementById('uv-advice'),

      sunriseTime: document.getElementById('sunrise-time'),
      sunsetTime: document.getElementById('sunset-time'),
      windDir: document.getElementById('wind-dir'),
      visibility: document.getElementById('visibility'),

      // Containers
      hourlyTimeline: document.getElementById('hourly-timeline'),
      chartContainer: document.getElementById('chart-container'),
      dailyGrid: document.getElementById('daily-grid'),
      viewTimelineBtn: document.getElementById('view-timeline-btn'),
      viewChartBtn: document.getElementById('view-chart-btn')
    };

    this.init();
  }

  init() {
    this.bindEvents();
    this.renderFavorites();
    this.updateUnitUI();
    
    // Auto-detect current location or load default
    this.detectUserLocation();
  }

  bindEvents() {
    // Search Autocomplete with Debounce
    let searchTimeout = null;
    this.dom.locationInput.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      this.dom.clearBtn.classList.toggle('hidden', query.length === 0);

      clearTimeout(searchTimeout);
      if (query.length >= 2) {
        searchTimeout = setTimeout(() => this.fetchSearchSuggestions(query), 300);
      } else {
        this.dom.suggestionsBox.classList.add('hidden');
      }
    });

    // Clear Search Input
    this.dom.clearBtn.addEventListener('click', () => {
      this.dom.locationInput.value = '';
      this.dom.clearBtn.classList.add('hidden');
      this.dom.suggestionsBox.classList.add('hidden');
    });

    // Geo Location Button
    this.dom.geoBtn.addEventListener('click', () => this.detectUserLocation());

    // Unit Switcher Buttons
    this.dom.unitCBtn.addEventListener('click', () => this.switchUnit('metric'));
    this.dom.unitFBtn.addEventListener('click', () => this.switchUnit('imperial'));

    // Favorite Pin Toggle
    this.dom.favToggleBtn.addEventListener('click', () => this.toggleCurrentFavorite());

    // Forecast View Toggle (Timeline vs Graph Chart)
    this.dom.viewTimelineBtn.addEventListener('click', () => {
      this.dom.viewTimelineBtn.classList.add('active');
      this.dom.viewChartBtn.classList.remove('active');
      this.dom.hourlyTimeline.classList.remove('hidden');
      this.dom.chartContainer.classList.add('hidden');
    });

    this.dom.viewChartBtn.addEventListener('click', () => {
      this.dom.viewChartBtn.classList.add('active');
      this.dom.viewTimelineBtn.classList.remove('active');
      this.dom.hourlyTimeline.classList.add('hidden');
      this.dom.chartContainer.classList.remove('hidden');
      if (this.tempChart) this.tempChart.update();
    });

    // Hide dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (!this.dom.locationInput.contains(e.target) && !this.dom.suggestionsBox.contains(e.target)) {
        this.dom.suggestionsBox.classList.add('hidden');
      }
    });
  }

  showLoader(message = 'Loading weather...') {
    this.dom.loaderMsg.textContent = message;
    this.dom.loaderOverlay.classList.remove('hidden');
  }

  hideLoader() {
    this.dom.loaderOverlay.classList.add('hidden');
  }

  // --------------------------------------------------------------------------
  // Location & Geolocation
  // --------------------------------------------------------------------------
  detectUserLocation() {
    this.showLoader('Detecting your location...');

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          this.reverseGeocode(lat, lon);
        },
        (error) => {
          console.warn('Browser geolocation denied/failed:', error.message);
          this.fallbackIpLocation();
        },
        { timeout: 7000 }
      );
    } else {
      this.fallbackIpLocation();
    }
  }

  async fallbackIpLocation() {
    try {
      const res = await fetch('https://ipapi.co/json/');
      const data = await res.json();
      if (data.latitude && data.longitude) {
        this.loadWeatherData({
          name: data.city || 'My Location',
          country: data.country_name || '',
          lat: data.latitude,
          lon: data.longitude
        });
      } else {
        throw new Error('IP location unavailable');
      }
    } catch (e) {
      // Fallback default city: London
      this.loadLocationByName('London');
    }
  }

  async reverseGeocode(lat, lon) {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${lat},${lon}&count=1&language=en&format=json`;
      const res = await fetch(url);
      const data = await res.json();
      
      let name = 'Your Location';
      let country = '';

      if (data.results && data.results.length > 0) {
        name = data.results[0].name;
        country = data.results[0].country || '';
      }

      this.loadWeatherData({ name, country, lat, lon });
    } catch (e) {
      this.loadWeatherData({ name: 'Current Location', country: '', lat, lon });
    }
  }

  async loadLocationByName(cityName) {
    this.showLoader(`Searching for ${cityName}...`);
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.results && data.results.length > 0) {
        const item = data.results[0];
        this.loadWeatherData({
          name: item.name,
          country: item.country || '',
          lat: item.latitude,
          lon: item.longitude
        });
      } else {
        alert(`Location "${cityName}" not found.`);
        this.hideLoader();
      }
    } catch (e) {
      alert('Error connecting to location service.');
      this.hideLoader();
    }
  }

  async fetchSearchSuggestions(query) {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
      const res = await fetch(url);
      const data = await res.json();

      this.dom.suggestionsBox.innerHTML = '';
      if (data.results && data.results.length > 0) {
        data.results.forEach((item) => {
          const div = document.createElement('div');
          div.className = 'suggestion-item';
          const flag = item.country_code ? item.country_code.toUpperCase() : '📍';
          div.innerHTML = `<i data-lucide="map-pin"></i> <span><strong>${item.name}</strong>${item.admin1 ? ', ' + item.admin1 : ''}${item.country ? ' (' + item.country + ')' : ''}</span>`;

          div.addEventListener('click', () => {
            this.dom.locationInput.value = item.name;
            this.dom.suggestionsBox.classList.add('hidden');
            this.loadWeatherData({
              name: item.name,
              country: item.country || '',
              lat: item.latitude,
              lon: item.longitude
            });
          });

          this.dom.suggestionsBox.appendChild(div);
        });
        this.dom.suggestionsBox.classList.remove('hidden');
        lucide.createIcons();
      } else {
        this.dom.suggestionsBox.classList.add('hidden');
      }
    } catch (e) {
      this.dom.suggestionsBox.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // Weather API Data Fetching
  // --------------------------------------------------------------------------
  async loadWeatherData(location) {
    this.currentLocation = location;
    this.showLoader(`Fetching weather for ${location.name}...`);

    const isImperial = this.currentUnit === 'imperial';
    const tempUnit = isImperial ? 'fahrenheit' : 'celsius';
    const windUnit = isImperial ? 'mph' : 'kmh';
    const precipUnit = isImperial ? 'inch' : 'mm';

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&temperature_unit=${tempUnit}&wind_speed_unit=${windUnit}&precipitation_unit=${precipUnit}&timezone=auto`;

    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.lat}&longitude=${location.lon}&current=european_aqi,us_aqi,pm10,pm2_5&timezone=auto`;

    try {
      const [weatherRes, aqiRes] = await Promise.all([
        fetch(weatherUrl),
        fetch(aqiUrl).catch(() => null)
      ]);

      this.weatherData = await weatherRes.json();
      this.aqiData = aqiRes ? await aqiRes.json() : null;

      this.renderAll();
      this.hideLoader();
    } catch (e) {
      console.error('Weather load error:', e);
      alert('Failed to retrieve weather data.');
      this.hideLoader();
    }
  }

  // --------------------------------------------------------------------------
  // UI Rendering & Dashboard Update
  // --------------------------------------------------------------------------
  renderAll() {
    if (!this.weatherData) return;

    const current = this.weatherData.current;
    const daily = this.weatherData.daily;
    const hourly = this.weatherData.hourly;
    const wCode = current.weather_code;
    const isDay = current.is_day === 1;

    const weatherMeta = this.getWeatherMeta(wCode, isDay);

    // 1. Theme Engine & Canvas Update
    if (window.weatherCanvas) {
      window.weatherCanvas.setWeatherTheme(weatherMeta.theme);
    }

    // 2. Header & Location Details
    this.dom.currentCity.textContent = this.currentLocation.name + (this.currentLocation.country ? `, ${this.currentLocation.country}` : '');
    
    const now = new Date();
    this.dom.currentDate.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });

    // Favorite Icon state
    const isFav = this.favorites.includes(this.currentLocation.name);
    this.dom.favToggleBtn.classList.toggle('active', isFav);

    // Condition Badge & Temperature
    this.dom.conditionBadge.textContent = weatherMeta.label;
    this.dom.currentTemp.textContent = Math.round(current.temperature_2m);
    this.dom.highTemp.textContent = Math.round(daily.temperature_2m_max[0]);
    this.dom.lowTemp.textContent = Math.round(daily.temperature_2m_min[0]);

    // Weather SVG Icon
    this.dom.iconContainer.innerHTML = `<i data-lucide="${weatherMeta.icon}"></i>`;

    // Hero Stats
    const tempSymbol = this.currentUnit === 'imperial' ? '°F' : '°C';
    const speedSymbol = this.currentUnit === 'imperial' ? 'mph' : 'km/h';

    this.dom.feelsLike.textContent = `${Math.round(current.apparent_temperature)}${tempSymbol}`;
    this.dom.humidity.textContent = `${current.relative_humidity_2m}%`;
    this.dom.windSpeed.textContent = `${Math.round(current.wind_speed_10m)} ${speedSymbol}`;
    this.dom.pressure.textContent = `${Math.round(current.surface_pressure)} hPa`;

    // 3. Highlights: AQI
    if (this.aqiData && this.aqiData.current) {
      const usAqi = Math.round(this.aqiData.current.us_aqi || 25);
      this.dom.aqiValue.textContent = usAqi;
      
      let status = 'Good';
      let desc = 'Air quality is satisfactory.';
      let progress = Math.min(100, (usAqi / 300) * 100);

      if (usAqi > 150) {
        status = 'Unhealthy';
        desc = 'Everyone may begin to experience health effects.';
      } else if (usAqi > 100) {
        status = 'Moderate';
        desc = 'Acceptable air quality for most individuals.';
      }

      this.dom.aqiStatus.textContent = status;
      this.dom.aqiProgress.style.width = `${progress}%`;
      this.dom.aqiDesc.textContent = desc;
    }

    // 4. Highlights: UV Index
    const uv = daily.uv_index_max ? daily.uv_index_max[0] : 3.5;
    this.dom.uvValue.textContent = uv.toFixed(1);
    this.dom.uvProgress.style.width = `${Math.min(100, (uv / 12) * 100)}%`;
    if (uv > 8) {
      this.dom.uvStatus.textContent = 'Very High';
      this.dom.uvAdvice.textContent = 'Extra protection required. Avoid mid-day sun.';
    } else if (uv > 5) {
      this.dom.uvStatus.textContent = 'Moderate';
      this.dom.uvAdvice.textContent = 'Wear sunscreen & sunglasses outdoors.';
    } else {
      this.dom.uvStatus.textContent = 'Low';
      this.dom.uvAdvice.textContent = 'Minimal protection required.';
    }

    // 5. Sun & Moon Times
    const formatSunTime = (isoStr) => {
      if (!isoStr) return '--:--';
      const d = new Date(isoStr);
      return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };
    this.dom.sunriseTime.textContent = formatSunTime(daily.sunrise[0]);
    this.dom.sunsetTime.textContent = formatSunTime(daily.sunset[0]);

    // Wind Direction Compass
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const dirIdx = Math.round((current.wind_direction_10m % 360) / 45) % 8;
    this.dom.windDir.textContent = `${current.wind_direction_10m}° (${dirs[dirIdx]})`;
    this.dom.visibility.textContent = '10 km';

    // 6. Render Hourly Timeline & Chart
    this.renderHourlyForecast(hourly);
    this.renderHourlyChart(hourly);

    // 7. Render 7-Day Daily Cards
    this.renderDailyGrid(daily);

    // Refresh Lucide Icons
    lucide.createIcons();
  }

  renderHourlyForecast(hourly) {
    this.dom.hourlyTimeline.innerHTML = '';
    const tempSymbol = this.currentUnit === 'imperial' ? '°F' : '°C';
    
    // Show next 24 hours starting from current hour
    const nowIdx = new Date().getHours();

    for (let i = nowIdx; i < nowIdx + 24; i++) {
      if (i >= hourly.time.length) break;

      const timeIso = hourly.time[i];
      const temp = Math.round(hourly.temperature_2m[i]);
      const pop = hourly.precipitation_probability ? hourly.precipitation_probability[i] : 0;
      const wCode = hourly.weather_code[i];

      const d = new Date(timeIso);
      const hourStr = d.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
      const isDayHour = d.getHours() >= 6 && d.getHours() <= 19;
      const meta = this.getWeatherMeta(wCode, isDayHour);

      const div = document.createElement('div');
      div.className = 'hourly-item';
      div.innerHTML = `
        <span class="hourly-time">${hourStr}</span>
        <i data-lucide="${meta.icon}" class="hourly-icon"></i>
        <span class="hourly-temp">${temp}${tempSymbol}</span>
        ${pop > 0 ? `<span class="hourly-pop"><i data-lucide="umbrella"></i>${pop}%</span>` : ''}
      `;
      this.dom.hourlyTimeline.appendChild(div);
    }
  }

  renderHourlyChart(hourly) {
    const ctx = document.getElementById('temp-chart').getContext('2d');
    const nowIdx = new Date().getHours();

    const labels = [];
    const temps = [];

    for (let i = nowIdx; i < nowIdx + 24; i++) {
      if (i >= hourly.time.length) break;
      const d = new Date(hourly.time[i]);
      labels.push(d.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true }));
      temps.push(Math.round(hourly.temperature_2m[i]));
    }

    if (this.tempChart) {
      this.tempChart.destroy();
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
    gradient.addColorStop(1, 'rgba(56, 189, 248, 0.0)');

    this.tempChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: `Temperature (${this.currentUnit === 'imperial' ? '°F' : '°C'})`,
          data: temps,
          borderColor: '#38bdf8',
          borderWidth: 3,
          tension: 0.4,
          fill: true,
          backgroundColor: gradient,
          pointBackgroundColor: '#ffffff',
          pointRadius: 4,
          pointHoverRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 11 } }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.06)' },
            ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 11 } }
          }
        }
      }
    });
  }

  renderDailyGrid(daily) {
    this.dom.dailyGrid.innerHTML = '';
    const tempSymbol = this.currentUnit === 'imperial' ? '°F' : '°C';

    for (let i = 0; i < daily.time.length; i++) {
      const dateStr = daily.time[i];
      const d = new Date(dateStr + 'T00:00:00');
      
      const dayName = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const monthDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const maxTemp = Math.round(daily.temperature_2m_max[i]);
      const minTemp = Math.round(daily.temperature_2m_min[i]);
      const wCode = daily.weather_code[i];

      const meta = this.getWeatherMeta(wCode, true);

      const card = document.createElement('div');
      card.className = 'daily-card';
      card.innerHTML = `
        <span class="daily-day">${dayName}</span>
        <span class="daily-date">${monthDate}</span>
        <i data-lucide="${meta.icon}" class="daily-icon"></i>
        <span class="daily-desc">${meta.label}</span>
        <div class="daily-temps">
          <span class="daily-high">${maxTemp}${tempSymbol}</span>
          <span class="daily-low">${minTemp}${tempSymbol}</span>
        </div>
      `;
      this.dom.dailyGrid.appendChild(card);
    }
  }

  // --------------------------------------------------------------------------
  // Weather Meta Code Mapper (WMO Weather Interpretation Codes)
  // --------------------------------------------------------------------------
  getWeatherMeta(code, isDay = true) {
    switch (code) {
      case 0: // Clear Sky
        return {
          label: isDay ? 'Sunny' : 'Clear Sky',
          icon: isDay ? 'sun' : 'moon',
          theme: isDay ? 'sunny' : 'night'
        };
      case 1:
      case 2: // Partly Cloudy
        return {
          label: 'Partly Cloudy',
          icon: isDay ? 'cloud-sun' : 'cloud-moon',
          theme: isDay ? 'sunny' : 'night'
        };
      case 3: // Overcast
        return {
          label: 'Overcast',
          icon: 'cloud',
          theme: 'cloudy'
        };
      case 45:
      case 48: // Fog
        return {
          label: 'Foggy',
          icon: 'cloud-fog',
          theme: 'cloudy'
        };
      case 51: case 53: case 55: case 56: case 57: // Drizzle
        return {
          label: 'Light Drizzle',
          icon: 'cloud-drizzle',
          theme: 'rainy'
        };
      case 61: case 63: case 65: case 66: case 67: // Rain
        return {
          label: 'Rainy',
          icon: 'cloud-rain',
          theme: 'rainy'
        };
      case 71: case 73: case 75: case 77: // Snow
        return {
          label: 'Snowing',
          icon: 'snowflake',
          theme: 'snowy'
        };
      case 80: case 81: case 82: // Showers
        return {
          label: 'Rain Showers',
          icon: 'cloud-rain-wind',
          theme: 'rainy'
        };
      case 85: case 86: // Snow showers
        return {
          label: 'Snow Showers',
          icon: 'cloud-snow',
          theme: 'snowy'
        };
      case 95: case 96: case 99: // Thunderstorm
        return {
          label: 'Thunderstorm',
          icon: 'cloud-lightning',
          theme: 'stormy'
        };
      default:
        return {
          label: 'Partly Cloudy',
          icon: 'cloud-sun',
          theme: 'sunny'
        };
    }
  }

  // --------------------------------------------------------------------------
  // Unit & Favorites Management
  // --------------------------------------------------------------------------
  switchUnit(unit) {
    if (this.currentUnit === unit) return;
    this.currentUnit = unit;
    localStorage.setItem('skypulse_unit', unit);
    this.updateUnitUI();
    
    if (this.currentLocation) {
      this.loadWeatherData(this.currentLocation);
    }
  }

  updateUnitUI() {
    this.dom.unitCBtn.classList.toggle('active', this.currentUnit === 'metric');
    this.dom.unitFBtn.classList.toggle('active', this.currentUnit === 'imperial');
  }

  toggleCurrentFavorite() {
    if (!this.currentLocation) return;
    const name = this.currentLocation.name;
    const index = this.favorites.indexOf(name);

    if (index > -1) {
      this.favorites.splice(index, 1);
    } else {
      this.favorites.push(name);
    }

    localStorage.setItem('skypulse_favs', JSON.stringify(this.favorites));
    this.dom.favToggleBtn.classList.toggle('active', index === -1);
    this.renderFavorites();
  }

  renderFavorites() {
    this.dom.favoritesList.innerHTML = '';
    this.favorites.forEach((cityName) => {
      const chip = document.createElement('div');
      chip.className = 'fav-chip';
      chip.innerHTML = `
        <span>${cityName}</span>
        <span class="remove-fav" title="Remove">&times;</span>
      `;

      chip.querySelector('span').addEventListener('click', () => {
        this.loadLocationByName(cityName);
      });

      chip.querySelector('.remove-fav').addEventListener('click', (e) => {
        e.stopPropagation();
        this.favorites = this.favorites.filter((f) => f !== cityName);
        localStorage.setItem('skypulse_favs', JSON.stringify(this.favorites));
        this.renderFavorites();
        if (this.currentLocation && this.currentLocation.name === cityName) {
          this.dom.favToggleBtn.classList.remove('active');
        }
      });

      this.dom.favoritesList.appendChild(chip);
    });
  }
}

// Initialize Application on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  window.skyPulse = new SkyPulseApp();
});
