# Les Campanades 🍇

A little web app to celebrate New Year's Eve the Catalan way, anywhere in the world: twelve bells, twelve grapes, and Mica.

```
./start.sh
```

This serves the page at <http://localhost:2027>, opens it in the browser and keeps the Mac awake. It needs Python 3 and nothing else. On other systems, run `python3 -m http.server 2027` and open that address.

Click **Turn on sound** (browsers block it until you click), and try **Rehearsal** for a one-minute rehearsal.

## The night

| Local time | |
|---|---|
| 23:59:09 | **Els quatre quarts**: four ding-dongs. Don't eat yet! |
| 23:59:27 | **Les dotze campanades**: one bell every 3 seconds, one grape per bell |
| 00:00:00 | The 12th bell is midnight. **Bon any nou!** |

Grapes are toxic to dogs, so none for Mica.

## The code

- `timeline.js`: when everything happens, in seconds from midnight. Change the year here (it is also written in `index.html`, `app.js` and `start.sh`).
- `audio.js`: bells, fireworks and a rumba catalana, all synthesized with Web Audio
- `app.js`: the clock, the phases, the fireworks and the finale
- `assets/`: photos and sound of Mica from [urinieto.com](https://www.urinieto.com), and the [Federo](https://fonts.google.com/specimen/Federo) font (SIL Open Font License)

Add `?t=-60` to the address to jump to any moment, in seconds from midnight.
