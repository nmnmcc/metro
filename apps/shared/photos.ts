const photos = {
  coast: new URL("./photos/coast.webp", import.meta.url).href,
  city: new URL("./photos/city.webp", import.meta.url).href,
  forest: new URL("./photos/forest.webp", import.meta.url).href,
  desert: new URL("./photos/desert.webp", import.meta.url).href,
  mountain: new URL("./photos/mountain.webp", import.meta.url).href,
  ocean: new URL("./photos/ocean.webp", import.meta.url).href,
  architecture: new URL("./photos/architecture.webp", import.meta.url).href,
  interior: new URL("./photos/interior.webp", import.meta.url).href,
  storm: new URL("./photos/storm.webp", import.meta.url).href,
  night: new URL("./photos/night.webp", import.meta.url).href,
  rain: new URL("./photos/rain.webp", import.meta.url).href,
  sunrise: new URL("./photos/sunrise.webp", import.meta.url).href,
  flowers: new URL("./photos/flowers.webp", import.meta.url).href,
  record: new URL("./photos/record.webp", import.meta.url).href,
  studio: new URL("./photos/studio.webp", import.meta.url).href,
  concert: new URL("./photos/concert.webp", import.meta.url).href,
};

export function photo(name: keyof typeof photos): string {
  return photos[name];
}
