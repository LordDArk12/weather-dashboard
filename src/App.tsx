import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Search, 
  Star, 
  Trash2, 
  Wind, 
  Droplets, 
  Thermometer, 
  Sun, 
  Cloud, 
  CloudRain, 
  CloudSnow, 
  CloudLightning, 
  Compass, 
  ArrowLeft, 
  RefreshCw, 
  AlertCircle, 
  MapPin, 
  ChevronRight, 
  Heart, 
  Sparkles,
  CloudFog,
  Gauge
} from 'lucide-react';

export interface CityResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
}

export interface CurrentWeather {
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  precipitation: number;
  weather_code: number;
  wind_speed_10m: number;
  surface_pressure: number;
}

export interface DailyForecast {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  sunrise: string[];
  sunset: string[];
  uv_index_max: number[];
}

export interface WeatherData {
  latitude: number;
  longitude: number;
  timezone: string;
  current: CurrentWeather;
  daily: DailyForecast;
}

export interface WeatherCodeInfo {
  label: string;
  icon: React.FC<{ className?: string }>;
  gradient: string;
  bgLight: string;
}

export type TempUnit = 'C' | 'F';

export const getWeatherCodeInfo = (code: number, isDay: number = 1): WeatherCodeInfo => {
  switch (code) {
    case 0:
      return {
        label: isDay ? 'Clear Sky' : 'Clear Night',
        icon: Sun,
        gradient: isDay ? 'from-amber-400 to-orange-500' : 'from-indigo-600 to-slate-900',
        bgLight: 'bg-amber-500/10 text-amber-500 border-amber-500/20'
      };
    case 1:
    case 2:
    case 3:
      return {
        label: 'Partly Cloudy',
        icon: Cloud,
        gradient: 'from-blue-400 to-slate-600',
        bgLight: 'bg-blue-500/10 text-blue-400 border-blue-500/20'
      };
    case 45:
    case 48:
      return {
        label: 'Foggy',
        icon: CloudFog,
        gradient: 'from-slate-400 to-zinc-600',
        bgLight: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
      };
    case 51:
    case 53:
    case 55:
    case 61:
    case 63:
    case 65:
    case 80:
    case 81:
    case 82:
      return {
        label: 'Rainy',
        icon: CloudRain,
        gradient: 'from-sky-500 to-indigo-700',
        bgLight: 'bg-sky-500/10 text-sky-400 border-sky-500/20'
      };
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return {
        label: 'Snowy',
        icon: CloudSnow,
        gradient: 'from-blue-200 to-cyan-500',
        bgLight: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20'
      };
    case 95:
    case 96:
    case 99:
      return {
        label: 'Thunderstorm',
        icon: CloudLightning,
        gradient: 'from-purple-600 to-slate-900',
        bgLight: 'bg-purple-500/10 text-purple-400 border-purple-500/20'
      };
    default:
      return {
        label: 'Overcast',
        icon: Cloud,
        gradient: 'from-slate-500 to-slate-700',
        bgLight: 'bg-slate-500/10 text-slate-300 border-slate-500/20'
      };
  }
};

export const convertTemp = (temp: number, unit: TempUnit): number => {
  if (unit === 'F') {
    return Math.round((temp * 9) / 5 + 32);
  }
  return Math.round(temp);
};

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

const FAVORITES_STORAGE_KEY = 'weather_dashboard_favorites_v1';

const getStoredFavorites = (): CityResult[] => {
  try {
    const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (err) {
    console.error('Failed to parse favorites from LocalStorage', err);
    return [];
  }
};

const saveStoredFavorites = (favorites: CityResult[]) => {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch (err) {
    console.error('Failed to save favorites to LocalStorage', err);
  }
};

export const useFavoritesStore = () => {
  const [favorites, setFavorites] = useState<CityResult[]>(getStoredFavorites);

  useEffect(() => {
    saveStoredFavorites(favorites);
  }, [favorites]);

  const addFavorite = useCallback((city: CityResult) => {
    setFavorites((prev) => {
      if (prev.some((item) => item.id === city.id)) return prev;
      return [...prev, city];
    });
  }, []);

  const removeFavorite = useCallback((cityId: number) => {
    setFavorites((prev) => prev.filter((item) => item.id !== cityId));
  }, []);

  const isFavorite = useCallback(
    (cityId: number) => {
      return favorites.some((item) => item.id === cityId);
    },
    [favorites]
  );

  return { favorites, addFavorite, removeFavorite, isFavorite };
};

const GEOCODING_BASE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_BASE_URL = 'https://api.open-meteo.com/v1/forecast';

export const searchCities = async (query: string): Promise<CityResult[]> => {
  if (!query.trim()) return [];
  
  const response = await fetch(
    `${GEOCODING_BASE_URL}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`
  );

  if (!response.ok) {
    throw new Error('Failed to fetch city results.');
  }

  const data = await response.json();
  return data.results || [];
};

export const fetchWeatherData = async (lat: number, lon: number): Promise<WeatherData> => {
  const params = new URLSearchParams({
    latitude: lat.toString(),
    longitude: lon.toString(),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max',
    timezone: 'auto'
  });

  const response = await fetch(`${FORECAST_BASE_URL}?${params.toString()}`);

  if (!response.ok) {
    throw new Error('Could not retrieve weather details.');
  }

  return await response.json();
};

interface HeaderProps {
  currentView: string;
  setCurrentView: (view: 'home' | 'favorites') => void;
  tempUnit: TempUnit;
  setTempUnit: (unit: TempUnit) => void;
  favoritesCount: number;
}

const Header: React.FC<HeaderProps> = ({
  currentView,
  setCurrentView,
  tempUnit,
  setTempUnit,
  favoritesCount,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-4 lg:px-8 py-3.5">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div 
          onClick={() => setCurrentView('home')} 
          className="flex items-center gap-2 cursor-pointer group"
        >
          <div className="p-2 rounded-xl bg-gradient-to-tr from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/20 group-hover:scale-105 transition-transform">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              WeatherPulse
            </h1>
            <p className="text-[10px] text-slate-400 hidden sm:block">Real-time Forecast Dashboard</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-800/80 p-1 rounded-xl border border-slate-700/60">
            <button
              onClick={() => setCurrentView('home')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                currentView === 'home'
                  ? 'bg-sky-500 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Search
            </button>
            <button
              onClick={() => setCurrentView('favorites')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                currentView === 'favorites'
                  ? 'bg-sky-500 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favoritesCount > 0 ? 'text-rose-400 fill-rose-400' : ''}`} />
              <span>Favorites</span>
              {favoritesCount > 0 && (
                <span className="bg-slate-700 text-slate-200 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                  {favoritesCount}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={() => setTempUnit(tempUnit === 'C' ? 'F' : 'C')}
            className="flex items-center gap-1 bg-slate-800 border border-slate-700 hover:border-slate-600 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-300 transition-colors"
          >
            <span className={tempUnit === 'C' ? 'text-sky-400 font-bold' : ''}>°C</span>
            <span className="text-slate-600">/</span>
            <span className={tempUnit === 'F' ? 'text-sky-400 font-bold' : ''}>°F</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default function App() {
  const [currentView, setCurrentView] = useState<'home' | 'favorites'>('home');
  const [tempUnit, setTempUnit] = useState<TempUnit>('C');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCity, setSelectedCity] = useState<CityResult | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchQuery, 400);
  const { favorites, addFavorite, removeFavorite, isFavorite } = useFavoritesStore();

  useEffect(() => {
    if (!selectedCity) {
      const defaultCity: CityResult = {
        id: 524901,
        name: 'London',
        latitude: 51.5085,
        longitude: -0.1257,
        country: 'United Kingdom',
        country_code: 'GB'
      };
      setSelectedCity(defaultCity);
    }
  }, [selectedCity]);

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setSearchResults([]);
      return;
    }

    const performSearch = async () => {
      setIsSearching(true);
      try {
        const results = await searchCities(debouncedSearch);
        setSearchResults(results);
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    };

    performSearch();
  }, [debouncedSearch]);

  const loadCityWeather = useCallback(async (city: CityResult) => {
    setSelectedCity(city);
    setIsLoadingWeather(true);
    setErrorMessage(null);
    setSearchResults([]);
    setSearchQuery('');

    try {
      const data = await fetchWeatherData(city.latitude, city.longitude);
      setWeatherData(data);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load weather data');
    } finally {
      setIsLoadingWeather(false);
    }
  }, []);

  useEffect(() => {
    if (selectedCity) {
      loadCityWeather(selectedCity);
    }
  }, [selectedCity, loadCityWeather]);

  const currentWeatherCode = weatherData?.current ? getWeatherCodeInfo(weatherData.current.weather_code, weatherData.current.is_day) : null;
  const WeatherIcon = currentWeatherCode?.icon || Sun;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      <Header
        currentView={currentView}
        setCurrentView={setCurrentView}
        tempUnit={tempUnit}
        setTempUnit={setTempUnit}
        favoritesCount={favorites.length}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 lg:p-8 space-y-6">
        {currentView === 'home' && (
          <>
            {/* Search Bar */}
            <div className="relative max-w-2xl mx-auto z-20">
              <div className="relative flex items-center">
                <Search className="absolute left-4 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search city (e.g. Tokyo, Paris, New York)..."
                  className="w-full bg-slate-900/90 text-slate-100 placeholder-slate-500 border border-slate-800 rounded-2xl py-3.5 pl-12 pr-10 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all text-sm shadow-xl"
                />
                {isSearching && (
                  <RefreshCw className="absolute right-4 w-4 h-4 text-sky-400 animate-spin" />
                )}
              </div>

              {/* Autocomplete Dropdown */}
              {searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden divide-y divide-slate-800/60 z-30">
                  {searchResults.map((city) => (
                    <button
                      key={city.id}
                      onClick={() => loadCityWeather(city)}
                      className="w-full text-left px-4 py-3 hover:bg-slate-800/80 transition-colors flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
                        <span className="font-medium text-slate-200 text-sm">{city.name}</span>
                        <span className="text-xs text-slate-500">
                          {city.admin1 ? `${city.admin1}, ` : ''}{city.country}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-sky-400 transition-colors" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Error Display */}
            {errorMessage && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-2xl flex items-center gap-3 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Weather Content */}
            {isLoadingWeather ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
                <RefreshCw className="w-8 h-8 text-sky-400 animate-spin" />
                <p className="text-sm font-medium">Fetching latest weather details...</p>
              </div>
            ) : selectedCity && weatherData && currentWeatherCode ? (
              <div className="space-y-6">
                {/* Main Current Weather Card */}
                <div className={`relative overflow-hidden rounded-3xl p-6 lg:p-8 bg-gradient-to-br ${currentWeatherCode.gradient} shadow-2xl text-white`}>
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-black/20 backdrop-blur-md text-white/90">
                          <MapPin className="w-3.5 h-3.5" />
                          {selectedCity.name}, {selectedCity.country}
                        </span>
                        <button
                          onClick={() => {
                            if (isFavorite(selectedCity.id)) {
                              removeFavorite(selectedCity.id);
                            } else {
                              addFavorite(selectedCity);
                            }
                          }}
                          className="p-1.5 rounded-full bg-black/20 backdrop-blur-md hover:bg-black/30 transition-colors text-amber-300"
                        >
                          <Star className={`w-4 h-4 ${isFavorite(selectedCity.id) ? 'fill-amber-300' : ''}`} />
                        </button>
                      </div>

                      <div className="flex items-baseline gap-2 pt-2">
                        <span className="text-6xl lg:text-7xl font-extrabold tracking-tight">
                          {convertTemp(weatherData.current.temperature_2m, tempUnit)}°
                        </span>
                        <span className="text-2xl font-medium text-white/80">{tempUnit}</span>
                      </div>

                      <p className="text-lg font-medium text-white/90 flex items-center gap-2">
                        {currentWeatherCode.label}
                      </p>
                    </div>

                    <div className="flex flex-col items-center justify-center bg-black/15 backdrop-blur-md rounded-2xl p-6 border border-white/10 min-w-[160px]">
                      <WeatherIcon className="w-16 h-16 text-white drop-shadow-md mb-2" />
                      <span className="text-xs text-white/70">Feels like</span>
                      <span className="text-xl font-bold">
                        {convertTemp(weatherData.current.apparent_temperature, tempUnit)}°{tempUnit}
                      </span>
                    </div>
                  </div>

                  {/* Highlights Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-8 pt-6 border-t border-white/15">
                    <div className="bg-black/20 backdrop-blur-md rounded-xl p-3.5 flex items-center gap-3">
                      <Wind className="w-5 h-5 text-white/80" />
                      <div>
                        <p className="text-[10px] text-white/70 uppercase font-semibold tracking-wider">Wind Speed</p>
                        <p className="text-sm font-bold">{weatherData.current.wind_speed_10m} km/h</p>
                      </div>
                    </div>
                    <div className="bg-black/20 backdrop-blur-md rounded-xl p-3.5 flex items-center gap-3">
                      <Droplets className="w-5 h-5 text-white/80" />
                      <div>
                        <p className="text-[10px] text-white/70 uppercase font-semibold tracking-wider">Humidity</p>
                        <p className="text-sm font-bold">{weatherData.current.relative_humidity_2m}%</p>
                      </div>
                    </div>
                    <div className="bg-black/20 backdrop-blur-md rounded-xl p-3.5 flex items-center gap-3">
                      <Gauge className="w-5 h-5 text-white/80" />
                      <div>
                        <p className="text-[10px] text-white/70 uppercase font-semibold tracking-wider">Pressure</p>
                        <p className="text-sm font-bold">{weatherData.current.surface_pressure} hPa</p>
                      </div>
                    </div>
                    <div className="bg-black/20 backdrop-blur-md rounded-xl p-3.5 flex items-center gap-3">
                      <Sparkles className="w-5 h-5 text-white/80" />
                      <div>
                        <p className="text-[10px] text-white/70 uppercase font-semibold tracking-wider">Max UV Index</p>
                        <p className="text-sm font-bold">{weatherData.daily.uv_index_max?.[0] ?? 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5-Day Forecast Grid */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6">
                  <h3 className="text-base font-semibold text-slate-200 mb-4 flex items-center gap-2">
                    <Sun className="w-4 h-4 text-sky-400" />
                    5-Day Forecast
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {weatherData.daily.time.slice(0, 5).map((dateStr, idx) => {
                      const code = weatherData.daily.weather_code[idx];
                      const info = getWeatherCodeInfo(code);
                      const DayIcon = info.icon;
                      const dateObj = new Date(dateStr);
                      const dayName = idx === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'short' });

                      return (
                        <div
                          key={dateStr}
                          className="bg-slate-800/40 border border-slate-700/40 hover:border-slate-600 rounded-2xl p-4 flex flex-col items-center text-center transition-all"
                        >
                          <p className="text-xs font-medium text-slate-400 mb-2">{dayName}</p>
                          <DayIcon className="w-8 h-8 text-sky-400 my-1" />
                          <p className="text-xs text-slate-400 my-1 font-medium">{info.label}</p>
                          <div className="flex items-center gap-2 mt-2 text-xs font-bold">
                            <span className="text-slate-100">
                              {convertTemp(weatherData.daily.temperature_2m_max[idx], tempUnit)}°
                            </span>
                            <span className="text-slate-500">
                              {convertTemp(weatherData.daily.temperature_2m_min[idx], tempUnit)}°
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}

        {/* Favorites Page View */}
        {currentView === 'favorites' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-100">Saved Locations</h2>
                <p className="text-xs text-slate-400">Quickly access weather for your favorite cities</p>
              </div>
              <button
                onClick={() => setCurrentView('home')}
                className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 font-medium"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Search
              </button>
            </div>

            {favorites.length === 0 ? (
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-12 text-center flex flex-col items-center">
                <Heart className="w-12 h-12 text-slate-700 mb-3" />
                <h3 className="text-base font-semibold text-slate-300">No favorite locations yet</h3>
                <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
                  Search for cities and tap the star icon to save them to your favorites for instant access.
                </p>
                <button
                  onClick={() => setCurrentView('home')}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  Search Cities
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {favorites.map((city) => (
                  <div
                    key={city.id}
                    className="bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 flex items-center justify-between group transition-all"
                  >
                    <div 
                      onClick={() => {
                        loadCityWeather(city);
                        setCurrentView('home');
                      }}
                      className="cursor-pointer flex-1"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <MapPin className="w-4 h-4 text-sky-400" />
                        <h4 className="font-bold text-slate-200 group-hover:text-sky-400 transition-colors">
                          {city.name}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-500">
                        {city.admin1 ? `${city.admin1}, ` : ''}{city.country}
                      </p>
                    </div>

                    <button
                      onClick={() => removeFavorite(city.id)}
                      className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
                      title="Remove from favorites"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/60 py-4 px-4 text-center text-xs text-slate-500">
        <p>WeatherPulse Dashboard • Powered by Open-Meteo API</p>
      </footer>
    </div>
  );
}