/** @jest-environment node */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fetchCurrentWeather, fetchWeatherForecast } from "../actions/fetch-weather";
import WeatherCard from "../components/weather-card";
import { currentWeatherToForecast } from "../utils/current-weather-to-forecast";
import reduceDayForecasts from "../utils/reduce-day-forecasts";

jest.mock("next/cache", () => ({ unstable_noStore: jest.fn() }));

const location = { latitude: "35.6762", longitude: "139.6503" };
const weather = {
  main: { temp: 12, humidity: 70 },
  weather: [{ main: "Rain", description: "light rain", icon: "10d" }],
  wind: { speed: 2, deg: 30 },
};

afterEach(() => jest.restoreAllMocks());

it("keeps the forecast when a slot has no rain amount or feels-like temperature", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({
      list: [
        { ...weather, dt_txt: "2026-12-09 09:00:00", rain: {}, pop: 0.6 },
        { ...weather, dt_txt: "2026-12-09 12:00:00", rain: { "3h": 1.2 } },
      ],
    }),
  );

  const days = await fetchWeatherForecast({ location });
  const cards = reduceDayForecasts(days?.flat() ?? []);
  expect(cards.map(({ rain }) => rain)).toEqual([undefined, 1.2]);

  const html = renderToStaticMarkup(
    createElement(WeatherCard, { forecast: cards[0], label: "09:00" }),
  );
  expect(html).toContain("60%");
  expect(html).toContain("Humidity 70%");
  expect(html).not.toContain(" mm");
  expect(html).not.toContain("Feels like");
});

it("accepts current weather at 0°C without a rain amount or feels-like temperature", async () => {
  const response = { ...weather, main: { ...weather.main, temp: 0 }, rain: {} };
  jest.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(response));

  await expect(fetchCurrentWeather({ location })).resolves.toEqual(response);
});

it("renders a feels-like temperature of 0°C", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ ...weather, main: { ...weather.main, feels_like: 0 } }),
  );

  const current = await fetchCurrentWeather({ location });
  const html = renderToStaticMarkup(
    current &&
      createElement(WeatherCard, {
        forecast: currentWeatherToForecast(current),
        label: "Current weather",
      }),
  );
  expect(html).toContain("Feels like 0°C");
});
