#!/usr/bin/env python3
"""
SkyPulse Desktop GUI Weather Application
Built using Python Tkinter & Open-Meteo REST API
"""

import sys
import json
import threading
import urllib.request
import urllib.parse
from datetime import datetime
import tkinter as tk
from tkinter import ttk, messagebox

# Ensure UTF-8 stdout on Windows
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# WMO Weather Codes Translation Map
WMO_WEATHER_CODES = {
    0: ("Clear Sky / Sunny", "☀️"),
    1: ("Mainly Clear", "🌤️"),
    2: ("Partly Cloudy", "⛅"),
    3: ("Overcast", "☁️"),
    45: ("Foggy", "🌫️"),
    48: ("Rime Fog", "🌫️"),
    51: ("Light Drizzle", "🌧️"),
    53: ("Moderate Drizzle", "🌧️"),
    55: ("Dense Drizzle", "🌧️"),
    61: ("Slight Rain", "🌧️"),
    63: ("Moderate Rain", "🌧️"),
    65: ("Heavy Rain", "🌧️"),
    71: ("Slight Snow", "🌨️"),
    73: ("Moderate Snow", "🌨️"),
    75: ("Heavy Snow", "❄️"),
    77: ("Snow Grains", "❄️"),
    80: ("Rain Showers", "🌦️"),
    81: ("Moderate Showers", "🌦️"),
    82: ("Violent Showers", "⛈️"),
    85: ("Snow Showers", "🌨️"),
    86: ("Heavy Snow Showers", "🌨️"),
    95: ("Thunderstorm", "🌩️"),
    96: ("Thunderstorm + Hail", "⛈️"),
    99: ("Heavy Thunderstorm", "⛈️")
}

class SkyPulseTkGUI:
    def __init__(self, root):
        self.root = root
        self.root.title("SkyPulse Weather Desktop")
        self.root.geometry("850x650")
        self.root.minsize(750, 550)
        self.root.configure(bg="#0f172a")

        self.current_unit = "metric"  # 'metric' or 'imperial'
        self.current_location = None

        self.setup_styles()
        self.build_ui()

        # Load default location on start
        self.load_weather("London")

    def setup_styles(self):
        self.style = ttk.Style()
        self.style.theme_use("clam")

        # Color Palette
        self.BG_DARK = "#0f172a"
        self.BG_CARD = "#1e293b"
        self.BG_INPUT = "#334155"
        self.ACCENT = "#38bdf8"
        self.TEXT_LIGHT = "#f8fafc"
        self.TEXT_MUTED = "#94a3b8"

        self.style.configure(".", background=self.BG_DARK, foreground=self.TEXT_LIGHT, font=("Segoe UI", 10))

        # TFrame
        self.style.configure("Card.TFrame", background=self.BG_CARD, relief="flat")
        self.style.configure("Dark.TFrame", background=self.BG_DARK)

        # TButton
        self.style.configure("Primary.TButton", 
                             font=("Segoe UI", 10, "bold"), 
                             background=self.ACCENT, 
                             foreground="#0f172a", 
                             borderWidth=0, 
                             padding=6)
        self.style.map("Primary.TButton", background=[("active", "#7dd3fc")])

        self.style.configure("Unit.TButton", 
                             font=("Segoe UI", 9, "bold"), 
                             background=self.BG_INPUT, 
                             foreground=self.TEXT_LIGHT, 
                             borderWidth=0, 
                             padding=4)

    def build_ui(self):
        # Top Header & Search Bar
        header_frame = ttk.Frame(self.root, style="Dark.TFrame", padding=(20, 15, 20, 10))
        header_frame.pack(fill="x")

        # Brand Title
        title_label = tk.Label(header_frame, text="⚡ SkyPulse Weather", font=("Segoe UI", 16, "bold"), bg=self.BG_DARK, fg=self.ACCENT)
        title_label.pack(side="left")

        # Search Controls Container
        search_box = ttk.Frame(header_frame, style="Dark.TFrame")
        search_box.pack(side="right")

        self.search_entry = tk.Entry(search_box, font=("Segoe UI", 11), bg=self.BG_INPUT, fg=self.TEXT_LIGHT, insertbackground=self.TEXT_LIGHT, relief="flat", width=22)
        self.search_entry.pack(side="left", ipady=5, ipadx=8, padx=(0, 8))
        self.search_entry.insert(0, "London")
        self.search_entry.bind("<Return>", lambda e: self.on_search())

        search_btn = ttk.Button(search_box, text="Search", style="Primary.TButton", command=self.on_search)
        search_btn.pack(side="left", padx=(0, 8))

        gps_btn = ttk.Button(search_box, text="📍 Auto-GPS", style="Unit.TButton", command=self.on_gps_click)
        gps_btn.pack(side="left", padx=(0, 8))

        # Unit Toggle Button
        self.unit_btn = ttk.Button(search_box, text="°C", style="Unit.TButton", command=self.toggle_unit)
        self.unit_btn.pack(side="left")

        # Status Bar / Loader
        self.status_var = tk.StringVar(value="Ready")
        self.status_lbl = tk.Label(self.root, textvariable=self.status_var, font=("Segoe UI", 9, "italic"), bg=self.BG_DARK, fg=self.TEXT_MUTED)
        self.status_lbl.pack(anchor="w", padx=25, pady=(0, 5))

        # Main Body Grid
        body_frame = ttk.Frame(self.root, style="Dark.TFrame", padding=(20, 0, 20, 20))
        body_frame.pack(fill="both", expand=True)

        # Left Side: Hero Card
        hero_card = tk.Frame(body_frame, bg=self.BG_CARD, highlightthickness=1, highlightbackground="#334155", bd=0, padx=25, pady=20)
        hero_card.pack(side="left", fill="both", expand=True, padx=(0, 10))

        self.location_lbl = tk.Label(hero_card, text="Loading...", font=("Segoe UI", 20, "bold"), bg=self.BG_CARD, fg=self.TEXT_LIGHT)
        self.location_lbl.pack(anchor="w")

        self.date_lbl = tk.Label(hero_card, text="--", font=("Segoe UI", 10), bg=self.BG_CARD, fg=self.TEXT_MUTED)
        self.date_lbl.pack(anchor="w", pady=(0, 15))

        self.cond_lbl = tk.Label(hero_card, text="--", font=("Segoe UI", 14, "bold"), bg=self.BG_CARD, fg=self.ACCENT)
        self.cond_lbl.pack(anchor="w")

        self.temp_lbl = tk.Label(hero_card, text="--°", font=("Segoe UI", 48, "bold"), bg=self.BG_CARD, fg=self.TEXT_LIGHT)
        self.temp_lbl.pack(anchor="w", pady=(5, 0))

        self.high_low_lbl = tk.Label(hero_card, text="High: --° | Low: --°", font=("Segoe UI", 10, "bold"), bg=self.BG_CARD, fg=self.TEXT_MUTED)
        self.high_low_lbl.pack(anchor="w", pady=(0, 20))

        # Quick Stats Grid inside Hero
        stats_frame = tk.Frame(hero_card, bg=self.BG_CARD)
        stats_frame.pack(fill="x", pady=10)

        self.feels_val = self.create_stat_widget(stats_frame, "FEELS LIKE", "--", 0, 0)
        self.humidity_val = self.create_stat_widget(stats_frame, "HUMIDITY", "--", 0, 1)
        self.wind_val = self.create_stat_widget(stats_frame, "WIND SPEED", "--", 1, 0)
        self.pressure_val = self.create_stat_widget(stats_frame, "PRESSURE", "--", 1, 1)

        # Right Side: 7-Day Forecast Table Card
        forecast_card = tk.Frame(body_frame, bg=self.BG_CARD, highlightthickness=1, highlightbackground="#334155", bd=0, padx=20, pady=20)
        forecast_card.pack(side="right", fill="both", expand=True, padx=(10, 0))

        forecast_title = tk.Label(forecast_card, text="📅 7-Day Forecast", font=("Segoe UI", 13, "bold"), bg=self.BG_CARD, fg=self.TEXT_LIGHT)
        forecast_title.pack(anchor="w", pady=(0, 15))

        # Scrollable Treeview / List
        self.forecast_tree = ttk.Treeview(forecast_card, columns=("Day", "Cond", "Temp"), show="headings", height=10)
        self.forecast_tree.heading("Day", text="Day")
        self.forecast_tree.heading("Cond", text="Condition")
        self.forecast_tree.heading("Temp", text="High / Low")

        self.forecast_tree.column("Day", width=110, anchor="w")
        self.forecast_tree.column("Cond", width=150, anchor="w")
        self.forecast_tree.column("Temp", width=100, anchor="e")

        self.forecast_tree.pack(fill="both", expand=True)

    def create_stat_widget(self, parent, title, default_val, row, col):
        f = tk.Frame(parent, bg=self.BG_INPUT, padx=12, pady=10)
        f.grid(row=row, column=col, sticky="ew", padx=5, pady=5)
        parent.columnconfigure(col, weight=1)

        t_lbl = tk.Label(f, text=title, font=("Segoe UI", 8, "bold"), bg=self.BG_INPUT, fg=self.TEXT_MUTED)
        t_lbl.pack(anchor="w")

        v_lbl = tk.Label(f, text=default_val, font=("Segoe UI", 11, "bold"), bg=self.BG_INPUT, fg=self.TEXT_LIGHT)
        v_lbl.pack(anchor="w")

        return v_lbl

    def toggle_unit(self):
        if self.current_unit == "metric":
            self.current_unit = "imperial"
            self.unit_btn.config(text="°F")
        else:
            self.current_unit = "metric"
            self.unit_btn.config(text="°C")

        if self.current_location:
            self.load_weather(self.current_location["name"])

    def on_search(self):
        query = self.search_entry.get().strip()
        if query:
            self.load_weather(query)

    def on_gps_click(self):
        self.status_var.set("Detecting location via IP...")
        threading.Thread(target=self.detect_ip_location, daemon=True).start()

    def detect_ip_location(self):
        try:
            req = urllib.request.Request("https://ipapi.co/json/", headers={'User-Agent': 'SkyPulse-Tk/1.0'})
            with urllib.request.urlopen(req, timeout=6) as response:
                data = json.loads(response.read().decode())
                city = data.get("city", "London")
                self.root.after(0, lambda: self.load_weather(city))
        except Exception:
            self.root.after(0, lambda: self.load_weather("London"))

    def load_weather(self, city_name):
        self.status_var.set(f"Fetching weather for {city_name}...")
        threading.Thread(target=self._fetch_weather_thread, args=(city_name,), daemon=True).start()

    def _fetch_weather_thread(self, city_name):
        try:
            # 1. Geocoding
            geo_url = f"https://geocoding-api.open-meteo.com/v1/search?name={urllib.parse.quote(city_name)}&count=1&language=en&format=json"
            req = urllib.request.Request(geo_url, headers={'User-Agent': 'SkyPulse-Tk/1.0'})
            with urllib.request.urlopen(req, timeout=8) as res:
                geo_data = json.loads(res.read().decode())

            if not geo_data.get("results"):
                self.root.after(0, lambda: messagebox.showerror("Search Error", f"Location '{city_name}' not found."))
                self.root.after(0, lambda: self.status_var.set("Location not found."))
                return

            loc = geo_data["results"][0]
            self.current_location = loc

            # 2. Weather
            temp_unit = "fahrenheit" if self.current_unit == "imperial" else "celsius"
            wind_unit = "mph" if self.current_unit == "imperial" else "kmh"

            w_url = (
                f"https://api.open-meteo.com/v1/forecast?"
                f"latitude={loc['latitude']}&longitude={loc['longitude']}&"
                f"current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m&"
                f"daily=weather_code,temperature_2m_max,temperature_2m_min&"
                f"temperature_unit={temp_unit}&wind_speed_unit={wind_unit}&timezone=auto"
            )

            req_w = urllib.request.Request(w_url, headers={'User-Agent': 'SkyPulse-Tk/1.0'})
            with urllib.request.urlopen(req_w, timeout=8) as res_w:
                w_data = json.loads(res_w.read().decode())

            self.root.after(0, lambda: self.update_ui_data(loc, w_data))
        except Exception as e:
            self.root.after(0, lambda: self.status_var.set("Error retrieving weather data."))

    def update_ui_data(self, loc, w_data):
        curr = w_data["current"]
        daily = w_data["daily"]
        unit_symbol = "°F" if self.current_unit == "imperial" else "°C"
        speed_symbol = "mph" if self.current_unit == "imperial" else "km/h"

        city_text = f"{loc['name']}, {loc.get('country', '')}"
        self.location_lbl.config(text=city_text)
        self.date_lbl.config(text=datetime.now().strftime("%A, %B %d, %Y"))

        w_code = curr.get("weather_code", 0)
        cond_desc, emoji = WMO_WEATHER_CODES.get(w_code, ("Clear", "☀️"))
        self.cond_lbl.config(text=f"{emoji} {cond_desc}")

        self.temp_lbl.config(text=f"{round(curr['temperature_2m'])}{unit_symbol}")
        self.high_low_lbl.config(text=f"High: {round(daily['temperature_2m_max'][0])}{unit_symbol}  |  Low: {round(daily['temperature_2m_min'][0])}{unit_symbol}")

        self.feels_val.config(text=f"{round(curr['apparent_temperature'])}{unit_symbol}")
        self.humidity_val.config(text=f"{curr['relative_humidity_2m']}%")
        self.wind_val.config(text=f"{round(curr['wind_speed_10m'])} {speed_symbol}")
        self.pressure_val.config(text=f"{round(curr['surface_pressure'])} hPa")

        # Update 7-day forecast tree
        for row in self.forecast_tree.get_children():
            self.forecast_tree.delete(row)

        for i in range(len(daily["time"])):
            d_str = daily["time"][i]
            d_obj = datetime.strptime(d_str, "%Y-%m-%d")
            day_name = "Today" if i == 0 else d_obj.strftime("%a, %b %d")

            code = daily["weather_code"][i]
            c_desc, c_emoji = WMO_WEATHER_CODES.get(code, ("Clear", "☀️"))
            high = round(daily["temperature_2m_max"][i])
            low = round(daily["temperature_2m_min"][i])

            self.forecast_tree.insert("", "end", values=(day_name, f"{c_emoji} {c_desc}", f"{high}{unit_symbol} / {low}{unit_symbol}"))

        self.status_var.set(f"Updated weather for {loc['name']} at {datetime.now().strftime('%H:%M:%S')}")

if __name__ == "__main__":
    root = tk.Tk()
    app = SkyPulseTkGUI(root)
    root.mainloop()
