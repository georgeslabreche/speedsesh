# Data guide

The site has no database. Each city has a folder in `data/`. The build reads these files and fails when a value is not valid.

| File | Contents | Who edits it |
|---|---|---|
| `city.yml` | City name, map position and start points. | A person. |
| `groups.yml` | Clubs and their track sessions. | A person. |
| `facilities.yml` | Tracks in YMCAs, private clubs and other facilities. | A person. |
| `corrections.yml` | Values that replace an imported value. | A person. |
| `official-points.yml` | Coordinates that the city directory does not have. | A person. |
| `tracks.json` | Tracks from OpenStreetMap and the city directory. | The import script only. |

## Add or change a group

1. Find the track id in `tracks.json` or `facilities.yml`.
2. Copy an entry in `groups.yml` and change the values.
3. Set `visitors` to `welcome`, `members` or `unknown`. Use `unknown` when the club does not state a rule.
4. Do not include `cost` when the club does not state it.
5. Add the `social` addresses of the club for `instagram`, `facebook`, `x` and `strava`. Leave out a network when the club has no profile there.
6. Use a 24-hour time in quotation marks, for example `"18:30"`.
7. Set `season` when the club runs only in some months, for example `season: { from: "05-01", to: "09-30" }`. If the club does not state the dates, use approximate dates and say so in `note`.
8. Set `starts` to the first date after a break, for example `starts: "2027-01-05"`.
9. Set `weeks` when the club runs only in some weeks of the month, for example `weeks: [2, 4]` for the second and fourth Monday. Say so in `note`.
10. Set `source` to the page that states the schedule. Set `lastChecked` to the date of the check.

Put the logo in `public/logos/` as a PNG file. Take the logo from the website of the club, or from its Instagram profile when the website has none. Do not use a photo of people. Record that page in `logo.source`. Remove the logo if the club requests it.

## Correct a track

Add the track id and the new values to `corrections.yml`. Do not edit `tracks.json`, because the next import replaces it.

The track list of a city starts with all tracks. Set `publicFirst: true` in `city.yml` to start with the public tracks only.

## Add a city

1. Create `data/<city>/city.yml`. Set `partial: true` when the import did not run yet, and use an empty `tracks.json`. Set the center, the radius in kilometers, the region and the time zone.
2. Run the import for the city.
3. Create `groups.yml`. Use `groups: []` when no club is known.
4. Run `npm run build` to check the files.

## Update the imported tracks

```sh
npm run import:tracks -- boston chicago
```

The import uses OpenStreetMap. For New York it also uses the NYC Parks running track directory and the NYC Athletic Facilities dataset. It applies these rules:

- An outdoor track must be at least about 200 meters long. This removes playground and schoolyard loops.
- A small track in a playground is not included.
- A track gets `school: true` when its name or the place around it is a school, college or university. To change this value, use `corrections.yml`.
- An English name comes before a local name in a different script.
- Indoor tracks and tracks at private facilities have no minimum length.
- A full-size track is about 400 meters outdoors or 200 meters indoors.
