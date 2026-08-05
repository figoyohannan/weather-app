#!/usr/bin/env python3
"""
SkyPulse CLI Weather App
A lightweight Python command-line weather tool using Open-Meteo API.
"""

import sys
import json
import argparse
import urllib.request
import urllib.parse
from datetime import datetime

# Ensure standard output supports UTF-8 on Windows terminals
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass


# WMO Weather Codes Translation Map
WMO_WEATHER_CODES = {
    0: ("Clear Sky / Sunny", "☀️ "),
    1: ("Mainly Clear", "🌤️ "),
    2: ("Partly Cloudy", "⛅ "),
    3: ("Overcast", "☁️ "),
    45: ("Foggy", "🌫️ "),
    48: ("Depositing Rime Fog", "🌫️ "),
    51: ("Light Drizzle", "🌧️ "),
    53: ("Moderate Drizzle", "🌧️ "),
    55: ("Dense Drizzle", "🌧️ "),
    61: ("Slight Rain", "🌧️ "),
    63: ("Moderate Rain", "🌧️ "),
    65: ("Heavy Rain", "🌧️ "),
    71: ("Slight Snow", "🌨️ "),
    73: ("Moderate Snow", "🌨️ "),
    75: ("Heavy Snow", "❄️ "),
    77: ("Snow Grains", "❄️ "),
    80: ("Slight Rain Showers", "🌦️ "),
    81: ("Moderate Rain Showers", "🌦️ "),
    82: ("Violent Rain Showers", "⛈️ "),
    85: ("Slight Snow Showers", "🌨️ "),
    86: ("Heavy Snow Showers", "🌨️ "),
    95: ("Thunderstorm", "🌩️ "),
    96: ("Thunderstorm with Slight Hail", "⛈️ "),
    99: ("Thunderstorm with Heavy Hail", "⛈️ ")
}

def get_location_coordinates(location_name):
    """Fetches latitude and longitude for a city name using Open-Meteo Geocoding API."""
    encoded_name = urllib.parse.quote(location_name)
    url = f"https://geocoding-api.open-meteo.com/v1/search?name={encoded_name}&count=1&language=en&format=json"
    
    req = urllib.request.Request(url, headers={'User-Agent': 'SkyPulse-CLI/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode())
            if data.get("results"):
                res = data["results"][0]
                return {
                    "name": res.get("name"),
                    "country": res.get("country", ""),
                    "lat": res.get("latitude"),
                    "lon": res.get("longitude")
                }
    except Exception as e:
        print(f"Error fetching location: {e}")
    return None

def get_weather_data(lat, lon, unit="metric"):
    """Fetches weather forecast from Open-Meteo API."""
    temp_unit = "fahrenheit" if unit == "imperial" else "celsius"
    wind_unit = "mph" if unit == "imperial" else "kmh"
    
    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={lat}&longitude={lon}&"
        f"current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m&"
        f"daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&"
        f"temperature_unit={temp_unit}&wind_speed_unit={wind_unit}&timezone=auto"
    )
    
    req = urllib.request.Request(url, headers={'User-Agent': 'SkyPulse-CLI/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"Error fetching weather data: {e}")
        return None

def print_weather_report(location, data, unit="metric", show_forecast=False):
    """Formats and prints weather details to terminal."""
    if not data or "current" not in data:
        print("Failed to load weather report.")
        return

    current = data["current"]
    daily = data["daily"]
    temp_symbol = "°F" if unit == "imperial" else "°C"
    speed_symbol = "mph" if unit == "imperial" else "km/h"
    
    w_code = current.get("weather_code", 0)
    cond_desc, emoji = WMO_WEATHER_CODES.get(w_code, ("Unknown", "🌡️ "))

    city_display = f"{location['name']}, {location['country']}" if location['country'] else location['name']
    today_date = datetime.now().strftime("%A, %b %d, %Y")

    print("\n" + "=" * 55)
    print(f"   SkyPulse Terminal Weather - {city_display}")
    print(f"   {today_date}")
    print("=" * 55)
    
    print(f"\n  Condition   : {emoji} {cond_desc}")
    print(f"  Temperature : {current['temperature_2m']}{temp_symbol} (Feels like {current['apparent_temperature']}{temp_symbol})")
    print(f"  High / Low  : {daily['temperature_2m_max'][0]}{temp_symbol} / {daily['temperature_2m_min'][0]}{temp_symbol}")
    print(f"  Humidity    : {current['relative_humidity_2m']}%")
    print(f"  Wind Speed  : {current['wind_speed_10m']} {speed_symbol}")
    print(f"  Pressure    : {current['surface_pressure']} hPa")

    if show_forecast and "daily" in data:
        print("\n" + "-" * 55)
        print("   7-Day Forecast Highlights")
        print("-" * 55)
        print(f"  {'Date':<14} | {'Condition':<20} | {'High/Low'}")
        print("  " + "-" * 49)
        
        for i in range(len(daily['time'])):
            d_str = daily['time'][i]
            d_obj = datetime.strptime(d_str, "%Y-%m-%d")
            day_name = "Today" if i == 0 else d_obj.strftime("%a, %b %d")
            
            w_c = daily['weather_code'][i]
            desc, icon = WMO_WEATHER_CODES.get(w_c, ("Partly Cloudy", "⛅"))
            
            high = round(daily['temperature_2m_max'][i])
            low = round(daily['temperature_2m_min'][i])
            
            print(f"  {day_name:<14} | {icon} {desc:<17} | {high}{temp_symbol} / {low}{temp_symbol}")

    print("=" * 55 + "\n")

def main():
    parser = argparse.ArgumentParser(description="SkyPulse Command Line Weather Application")
    parser.add_argument("location", nargs="?", default="London", help="City name or location (e.g. 'Tokyo', 'New York', 'Paris')")
    parser.add_argument("-u", "--unit", choices=["metric", "imperial"], default="metric", help="Temperature unit (metric = °C, imperial = °F)")
    parser.add_argument("-f", "--forecast", action="store_true", help="Display 7-day extended forecast")

    args = parser.parse_args()

    print(f"🔍 Searching weather for '{args.location}'...")
    loc = get_location_coordinates(args.location)
    if not loc:
        print(f"❌ Location '{args.location}' could not be found.")
        sys.exit(1)

    data = get_weather_data(loc["lat"], loc["lon"], unit=args.unit)
    print_weather_report(loc, data, unit=args.unit, show_forecast=args.forecast or True)

if __name__ == "__main__":
    main()
