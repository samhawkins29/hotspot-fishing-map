# Every area next to Jacksonville (Dec 29, 2026)

Counts what each area of the map has, so the gaps can be filled both ways. Reads only; changes no app data.

- `measure.py FILE`: local advice, captain tips and gaps per fish, for every area
- `hidden_months.py FOLDER`: months the map hides a fish though anglers caught it (NOAA dock interviews 2015-2025)
- `decades.py`: which of those months also hold on 2005-2014 (`decades.json`). Smoothed across months, so a strong May can spill into April
- `like_with_like.py`: the same with no smoothing, comparing like trips with like trips. **Use `like-with-like.json`, not `decades.json`**
