function apiOk(data) {
  if (!data) return false;
  return data.cod == 200 || data.cod === "200";
}

function parseJsonResponse(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    console.log("Invalid response:", text);
    return null;
  }
}

function getWindDirection(deg) {
  if (deg == null) return "N/A";

  const directions = [
    "North", "North-East", "East", "South-East",
    "South", "South-West", "West", "North-West"
  ];

  return directions[Math.round(deg / 45) % 8];
}

/** Nearest 3h forecast slot to now — for rain probability (pop) on live page */
function rainChancePercentFromForecastList(list, nowUnix) {
  if (!list || !list.length) return null;
  let best = list[0];
  let bestDiff = Math.abs(list[0].dt - nowUnix);
  for (let i = 1; i < list.length; i++) {
    const d = Math.abs(list[i].dt - nowUnix);
    if (d < bestDiff) {
      bestDiff = d;
      best = list[i];
    }
  }
  return Math.round((best.pop ?? 0) * 100);
}

/** Page 1: live (current) weather */
function getLiveWeather() {
  const city = document.getElementById("city").value.trim();

  if (!city) {
    alert("Please enter a city name!");
    return;
  }

  document.getElementById("result").innerHTML = " Loading...";

  fetch("weather.php?mode=current&city=" + encodeURIComponent(city))
    .then(res => res.text())
    .then(text => {
      const data = parseJsonResponse(text);
      if (!data) {
        document.getElementById("result").innerHTML =
          "Server error or invalid JSON response.";
        return;
      }

      if (!apiOk(data)) {
        document.getElementById("result").innerHTML = "❌ City not found!";
        return;
      }

      return fetch("weather.php?mode=forecast&city=" + encodeURIComponent(city))
        .then(r => r.text())
        .then(forecastText => {
          const forecastData = parseJsonResponse(forecastText);
          const nowUnix = Math.floor(Date.now() / 1000);
          let rainStr = "N/A";
          if (forecastData && apiOk(forecastData) && forecastData.list?.length) {
            const pct = rainChancePercentFromForecastList(forecastData.list, nowUnix);
            if (pct !== null) rainStr = pct + "%";
          }

          const windSpeed = data?.wind?.speed ?? "N/A";
          const windDeg = data?.wind?.deg;
          const windDir = (windDeg !== undefined && windDeg !== null)
            ? getWindDirection(windDeg)
            : "N/A";

          const icon = data.weather?.[0]?.icon;
          const iconHtml = icon
            ? `<img class="weather-icon" src="https://openweathermap.org/img/wn/${icon}@2x.png" alt="">`
            : "";

          const updated = data.dt
            ? new Date(data.dt * 1000).toLocaleString()
            : "";

          const forecastLink = document.getElementById("forecastLink");
          if (forecastLink) {
            forecastLink.href = "forecast.html?city=" + encodeURIComponent(city);
          }

          document.getElementById("result").innerHTML = `
        <div class="live-card">
          <h2 class="live-title">${data.name}${data.sys?.country ? ", " + data.sys.country : ""}</h2>
          <p class="live-updated">Updated: ${updated}</p>
          <div class="live-main">
            ${iconHtml}
            <div class="live-temp">${Math.round(data.main.temp)}°C</div>
          </div>
          <p class="live-desc">☁️ ${data.weather?.[0]?.description ?? data.weather?.[0]?.main ?? "N/A"}</p>
          <div class="details live-details">
            🌡️ Feels like: ${Math.round(data.main.feels_like)}°C <br>
            💧 Humidity: ${data.main.humidity}% <br>
            🌧️ Rain chance: ${rainStr} <br>
            🌬️ Wind: ${windSpeed} m/s <br>
            🧭 Direction: ${windDir} <br>
            ☁️ Clouds: ${data.clouds.all}% <br>
            🔵 Pressure: ${data.main.pressure} hPa
          </div>
        </div>
      `;
        });
    })
    .catch(err => {
      console.error(err);
      document.getElementById("result").innerHTML =
        " Network error or server not responding.";
    });
}

/** Page 2: 5-day forecast */
function getForecast() {
  const city = document.getElementById("city").value.trim();

  if (!city) {
    alert("Please enter a city name!");
    return;
  }

  document.getElementById("result").innerHTML = " Loading...";

  fetch("weather.php?mode=forecast&city=" + encodeURIComponent(city))
    .then(res => res.text())
    .then(text => {
      const data = parseJsonResponse(text);
      if (!data) {
        document.getElementById("result").innerHTML =
          "Server error or invalid JSON response.";
        return;
      }

      if (!apiOk(data)) {
        document.getElementById("result").innerHTML = "❌ City not found!";
        return;
      }

      const daily = {};

      data.list.forEach(item => {
        const date = item.dt_txt.split(" ")[0];

        if (item.dt_txt.includes("12:00:00") || !daily[date]) {
          daily[date] = item;
        }
      });

      const cards = Object.entries(daily).map(([date, item]) => {
        const windSpeed = item?.wind?.speed ?? "N/A";
        const windDeg = item?.wind?.deg;
        const rainChance = Math.round((item?.pop ?? 0) * 100);

        const windDir = (windDeg !== undefined && windDeg !== null)
          ? getWindDirection(windDeg)
          : "N/A";

        const formattedDate = new Date(date).toDateString();

        return `
          <div class="card">
            <h3>📅 ${formattedDate}</h3>

            <div class="temp">${Math.round(item.main.temp)}°C</div>
            <p>☁️ ${item.weather?.[0]?.main ?? "N/A"}</p>

            <div class="details">
              🌡️ Feels like: ${Math.round(item.main.feels_like)}°C <br>
              💧 Humidity: ${item.main.humidity}% <br>
              🌧️ Rain chance: ${rainChance}% <br>
              🌬️ Wind: ${windSpeed} m/s <br>
              🧭 Direction: ${windDir} <br>
              ☁️ Clouds: ${item.clouds.all}% <br>
              🔵 Pressure: ${item.main.pressure} hPa
            </div>
          </div>
        `;
      }).join("");

      document.getElementById("result").innerHTML = `
        <h2>${data.city.name} — 5 Day Forecast</h2>
        <div class="forecast-container">
          ${cards}
        </div>
      `;
    })
    .catch(err => {
      console.error(err);
      document.getElementById("result").innerHTML =
        " Network error or server not responding.";
    });
}
