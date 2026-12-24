# Brutalist Orrery

A real-time, top-down wireframe of the inner solar system for [Lively Wallpaper](https://github.com/rocksdanister/lively).

**Live:** https://krugou.github.io/brutalist-orrery/

![Brutalist Orrery](public/thumbnail.jpg)

## Install

**With the settings panel:** download [brutalist-orrery.zip](https://krugou.github.io/brutalist-orrery/brutalist-orrery.zip) and drag it into Lively. Right-click the wallpaper and choose Customise.

**By URL:** paste the live address into Lively's Add Wallpaper dialog. Lively does not offer a settings panel for URL wallpapers, so put settings in the address instead:

`https://krugou.github.io/brutalist-orrery/?accent=amber&lat=60.17`

## Settings

| Setting | URL parameter | Values | Default |
| --- | --- | --- | --- |
| Accent color | `accent` | `white`, `green`, `amber` | `white` |
| Orbit line opacity | `orbits` | 0 to 100 | 45 |
| Labels | `labels` | `1`, `0` | `1` |
| Zoom | `zoom` | 50 to 200 | 100 |
| Time-lapse speed | `speed` | 1 to 604800 | 1 |
| Latitude | `lat` | -90 to 90, north positive | 51.4779 (Greenwich) |

## What is accurate

- **Planets:** JPL's approximate Keplerian elements, valid until 2050. Distances and ellipses are to scale. Longitudes are heliocentric, J2000 ecliptic, seen from the north. A time-lapse that reaches 2050 starts again from today.
- **Moon:** its direction from Earth and its phase are real. Its distance is exaggerated, since the true one would be under a pixel. Markers are not to scale.
- **Events:** solstices, equinoxes and full moons use Meeus' algorithms and are tested to within two minutes of published times.
- **Daylight:** computed for the configured latitude at the current solar declination, with standard refraction. The small globe shows Earth from the side with the Sun to the right; the solid part of the line is the daylit part of your latitude.

In real time the wallpaper draws once per second. It stops completely when Lively pauses it.

## Develop

```sh
npm install
npm run dev
npm test
npm run build
```
