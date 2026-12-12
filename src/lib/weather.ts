import type { IconName } from './category';
import type { Coord } from './geo';
import { getJson, qs } from './http';

// Prakiraan cuaca dari Open-Meteo (gratis, tanpa API key).
type Raw = {
  current?: { temperature_2m: number; weather_code: number; wind_speed_10m: number; relative_humidity_2m: number };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: Array<number | null>;
  };
};

export type DayForecast = { date: string; code: number; max: number; min: number; rain: number };
export type Weather = {
  temp: number;
  code: number;
  wind: number;
  humidity: number;
  days: DayForecast[];
};

export async function fetchWeather(at: Coord): Promise<Weather> {
  const data = await getJson<Raw>(
    `https://api.open-meteo.com/v1/forecast?${qs({
      latitude: at.lat.toFixed(3),
      longitude: at.lon.toFixed(3),
      current: 'temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto',
      forecast_days: 7,
    })}`,
  );
  if (!data.current || !data.daily) throw new Error('Data cuaca belum tersedia untuk lokasi ini.');
  const d = data.daily;
  return {
    temp: Math.round(data.current.temperature_2m),
    code: data.current.weather_code,
    wind: Math.round(data.current.wind_speed_10m),
    humidity: Math.round(data.current.relative_humidity_2m),
    days: d.time.map((date, i) => ({
      date,
      code: d.weather_code[i],
      max: Math.round(d.temperature_2m_max[i]),
      min: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i] ?? 0,
    })),
  };
}

/** Kode cuaca WMO -> teks Indonesia + ikon. */
export function describeWeather(code: number): { label: string; icon: IconName } {
  if (code === 0) return { label: 'Cerah', icon: 'sunny-outline' };
  if (code === 1 || code === 2) return { label: 'Cerah berawan', icon: 'partly-sunny-outline' };
  if (code === 3) return { label: 'Berawan', icon: 'cloudy-outline' };
  if (code === 45 || code === 48) return { label: 'Berkabut', icon: 'cloud-outline' };
  if (code >= 51 && code <= 57) return { label: 'Gerimis', icon: 'rainy-outline' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Hujan', icon: 'rainy-outline' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Salju', icon: 'snow-outline' };
  if (code >= 95) return { label: 'Badai petir', icon: 'thunderstorm-outline' };
  return { label: 'Berawan', icon: 'cloud-outline' };
}

/** Saran singkat berdasarkan peluang hujan dan suhu hari ini. */
export function weatherTip(w: Weather): string {
  const today = w.days[0];
  if (today && today.rain >= 60) return 'Kemungkinan hujan cukup besar hari ini. Bawa payung atau jas hujan.';
  if (today && today.rain >= 30) return 'Ada kemungkinan hujan. Siapkan payung kecil.';
  if (w.temp >= 32) return 'Cuaca panas. Bawa air minum, topi, dan tabir surya.';
  return 'Cuaca cukup nyaman untuk berwisata.';
}

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export function shortDay(date: string, index: number): string {
  if (index === 0) return 'Hari ini';
  const d = new Date(`${date}T12:00:00`);
  return Number.isNaN(d.getTime()) ? date : DAYS[d.getDay()];
}
