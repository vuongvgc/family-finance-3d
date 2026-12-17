import { CloudRain, Droplets, LocateFixed, MapPin, RefreshCw, Sun, Thermometer, Wind, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { WEATHER_CITIES, getWeatherEmoji, type WeatherCityKey } from '../../types/finance';

interface WeatherModalProps {
  open: boolean;
  onClose: () => void;
}

function getWeatherTip(condition: string, rainChance: number, maxTemp: number, minTemp: number, uv: number) {
  if (condition === 'thunderstorm' || condition === 'heavy_rain' || rainChance >= 65) {
    return '☔ Khả năng mưa cao, nhớ mang áo mưa / dù khi ra ngoài nhé!';
  }
  if (condition === 'rain' || condition === 'drizzle' || rainChance >= 40) {
    return '🌂 Có khả năng mưa rào, nên mang theo dù cho yên tâm.';
  }
  if (maxTemp >= 35 || uv >= 8) {
    return '🧴 Trời nắng gắt (UV cao), nhớ thoa kem chống nắng & uống đủ nước!';
  }
  if (minTemp <= 20) {
    return '🧥 Trời se lạnh, nhớ mặc thêm áo khoác mỏng cho Winie nhé!';
  }
  return '✨ Thời tiết dễ chịu, chúc cả nhà một ngày thật vui vẻ!';
}

export function WeatherModal({ open, onClose }: WeatherModalProps) {
  const {
    weather,
    weatherLocation,
    weatherLoading,
    weatherGpsLoading,
    weatherError,
    loadWeather,
    setWeatherCity,
    detectGpsWeatherLocation,
  } = useFinanceStore(
    useShallow((s) => ({
      weather: s.weather,
      weatherLocation: s.weatherLocation,
      weatherLoading: s.weatherLoading,
      weatherGpsLoading: s.weatherGpsLoading,
      weatherError: s.weatherError,
      loadWeather: s.loadWeather,
      setWeatherCity: s.setWeatherCity,
      detectGpsWeatherLocation: s.detectGpsWeatherLocation,
    }))
  );

  if (!open) return null;

  const emoji = getWeatherEmoji(weather?.condition, weather?.is_day ?? true);
  const updatedTime = weather?.updated_at
    ? new Date(weather.updated_at).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between bg-gradient-to-r from-sky-500 to-indigo-500 text-white">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl leading-none">{emoji}</span>
            <div>
              <h2 className="text-base font-extrabold leading-tight">Thời tiết thời gian thực</h2>
              <p className="text-[11px] text-sky-100 font-semibold">
                Tự động cập nhật & gửi thông báo 06:00 sáng mỗi ngày
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* City Selector + GPS Button */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-sky-500" /> Khu vực cả nhà (dùng cho 6h sáng)
              </span>
              <button
                type="button"
                disabled={weatherLoading || weatherGpsLoading}
                onClick={() => void loadWeather(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${weatherLoading ? 'animate-spin' : ''}`} />
                Cập nhật
              </button>
            </div>

            <button
              type="button"
              disabled={weatherGpsLoading || weatherLoading}
              onClick={() => void detectGpsWeatherLocation()}
              className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-extrabold transition-all cursor-pointer disabled:opacity-60 border ${
                weatherLocation.mode === 'gps'
                  ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
              }`}
            >
              <LocateFixed className={`w-3.5 h-3.5 ${weatherGpsLoading ? 'animate-spin' : ''}`} />
              {weatherGpsLoading
                ? 'Đang định vị GPS...'
                : weatherLocation.mode === 'gps'
                  ? `Đang dùng GPS: ${weatherLocation.name}`
                  : 'Dùng vị trí GPS hiện tại của tôi'}
            </button>

            <div className="flex flex-wrap gap-1.5">
              {WEATHER_CITIES.map((city) => {
                const isActive =
                  weatherLocation.mode === 'preset' && weatherLocation.key === city.key;
                return (
                  <button
                    key={city.key}
                    type="button"
                    onClick={() => setWeatherCity(city.key as WeatherCityKey)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-sky-500 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {city.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {weather ? (
            <>
              {/* Main Temperature Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-100">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-sky-700">{weather.location_name}</div>
                    <div className="text-4xl font-black text-slate-900 tracking-tight mt-0.5">
                      {Math.round(weather.temperature)}°C
                    </div>
                    <div className="text-xs font-bold text-slate-600 mt-1">
                      {weather.description}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-5xl leading-none">{emoji}</div>
                    <div className="text-[11px] font-bold text-slate-500 mt-2">
                      Cảm giác {Math.round(weather.apparent_temperature)}°C
                    </div>
                  </div>
                </div>

                {/* Tip Banner */}
                <div className="mt-3 px-3 py-2 rounded-xl bg-white/85 border border-sky-100 text-xs font-bold text-slate-700">
                  {getWeatherTip(
                    weather.condition,
                    weather.rain_chance,
                    weather.temp_max,
                    weather.temp_min,
                    weather.uv_index
                  )}
                </div>
              </div>

              {/* 4 Metrics Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                    <Thermometer className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Hôm nay</div>
                    <div className="text-xs font-extrabold text-slate-800">
                      {Math.round(weather.temp_min)}° – {Math.round(weather.temp_max)}°C
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                    <CloudRain className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Khả năng mưa</div>
                    <div className="text-xs font-extrabold text-slate-800">
                      {weather.rain_chance}%
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-cyan-100 text-cyan-600 flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Độ ẩm</div>
                    <div className="text-xs font-extrabold text-slate-800">{weather.humidity}%</div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <Wind className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Gió • UV</div>
                    <div className="text-xs font-extrabold text-slate-800">
                      {Math.round(weather.wind_speed)} km/h • UV {weather.uv_index}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 pt-1">
                <span className="inline-flex items-center gap-1">
                  <Sun className="w-3 h-3" /> Nguồn: Open-Meteo • Đồng bộ đảo 3D
                </span>
                {updatedTime && <span>Cập nhật lúc {updatedTime}</span>}
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs font-bold text-slate-500">
              {weatherLoading ? 'Đang tải thời tiết...' : 'Chưa có dữ liệu thời tiết.'}
            </div>
          )}

          {weatherError && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
              {weatherError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
