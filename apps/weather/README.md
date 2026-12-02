# Weather

A study of the Windows 8.1 Weather app built with `@nmnmcc/metro`. All forecasts, observations, maps and climate records are generated from fictional climate settings for 43 cities, so every place has a believable climate of its own and the same time always gives the same weather.

## What it covers

- **Home**: a hub that pans sideways over a photo chosen to match the current conditions. A scrim keeps the text readable and the photo moves with a gentle parallax. The first section shows the place name, which opens a place search, then the current temperature, condition, Feels like, Wind, Visibility, Humidity, Barometer and Dew point, the fictional data provider and the time of the last update. Below them are ten days with highs and lows, the chance of precipitation and short condition text. Picking a day fills the next section with its day and night details. The sections after that are Hourly Forecast, which switches between a list and a chart; Maps, with temperature, radar, precipitation, satellite and cloud cards; and Historical Weather, with a month selector and monthly charts.
- **Places**: favorite places as photo tiles with their temperature, condition and high and low, plus a tile to add a place. Select a tile with right-click, Ctrl+click, Space or cross-slide. The bottom app bar then shows Remove, Set as Home, Pin to Start and Clear selection.
- **World Weather**: a stylized temperature map of the world. Pick a region to see its cities, then pick a city to open its forecast.
- **Maps** and **Historical Weather** pages open from the hub section headers.
- **Navigation bar** (right-click the canvas, Win+Z or an edge swipe): Home, Places and World Weather, and a place search with suggestions.
- **Bottom app bar on Home**: Change Home, Add to Favorites, Change to °C or °F, Refresh and Pin to Start.
- **Settings charm**: Options (temperature scale, theme, automatic location), About and Privacy statement.
- The app saves the temperature scale, theme, Home and favorite places in this browser.

## Themes

The theme follows the system by default. You can also pick it under Settings → Options. The pages, lists, bars and panes follow the theme. The condition photos with their scrim and white text, the place tiles and the map art are content and always use the dark palette.

## Layouts

- The Home hub pans sideways on the wide grid when the window is at least 80em wide and 46.25em high. The title baseline is at 100 px, content starts at 140 px and the start margin is 120 px.
- In narrower or shorter windows, including the 320 px snapped view, the hub stacks into one column that scrolls down and the days become rows. Places tiles become a list below 40em.
- Phone (coarse pointer, narrower than 40em): the same single column with the phone app bar. Its menu holds navigation and settings.

## Run

```sh
pnpm --filter @nmnmcc/metro-weather dev
pnpm --filter @nmnmcc/metro-weather build
pnpm --filter @nmnmcc/metro-weather check
```

Photos come from `apps/shared/photos`. The map coastlines and every chart are drawn in SVG by the app.
