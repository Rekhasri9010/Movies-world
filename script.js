const TMDB_API_KEY = '181983e404a7b1c3d78b94c71f15b759';

const BASE_IMG = 'https://image.tmdb.org/t/p/';
const IMG_SIZE = 'w500';
const PLACEHOLDER_IMG = 'https://via.placeholder.com/500x750?text=No+Image';

const mainContainer = document.getElementById('mainContainer');
const mainContainerTitle = document.getElementById('mainContainerTitle');

let movieGenresMap = {};
let tvGenresMap = {};

document.addEventListener('DOMContentLoaded', () => {
  if (!TMDB_API_KEY || TMDB_API_KEY === 'YOUR_TMDB_API_KEY') {
    mainContainer.innerHTML = `<div class="alert alert-warning">Please insert your TMDb API key into <code>script.js</code> (TMDB_API_KEY)</div>`;
    return;
  }

  document.getElementById("popularButton").addEventListener("click", () => moviesMore("popular"));
  document.getElementById("nowPlayingButton").addEventListener("click", () => moviesMore("now_playing"));
  document.getElementById("upcomingButton").addEventListener("click", () => moviesMore("upcoming"));
  document.getElementById("topRatedButton").addEventListener("click", () => moviesMore("top_rated"));
  document.getElementById("homeButton").addEventListener("click", () => fetchTrending());
  document.getElementById("favoritesButton").addEventListener("click", favoritesDisplay);

  document.getElementById("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("inputMovie").value.trim();
    if (q) searchMulti(q);
  });

  fetchGenres().then(fetchTrending).catch(err => showError(err));
});

function showError(err) {
  console.error(err);
  mainContainer.innerHTML = `<div class="alert alert-danger">Error: ${err.message || err}</div>`;
}

async function fetchGenres() {
  const urls = [
    `https://api.themoviedb.org/3/genre/movie/list?api_key=${TMDB_API_KEY}&language=en-US`,
    `https://api.themoviedb.org/3/genre/tv/list?api_key=${TMDB_API_KEY}&language=en-US`
  ];
  const [mRes, tvRes] = await Promise.all(urls.map(u => fetch(u).then(r => r.json())));
  if (mRes && mRes.genres) mRes.genres.forEach(g => movieGenresMap[g.id] = g.name);
  if (tvRes && tvRes.genres) tvRes.genres.forEach(g => tvGenresMap[g.id] = g.name);
}

async function fetchTrending() {
  const endpoint = 'trending/all/week';
  setLoading('Trending');
  const url = `https://api.themoviedb.org/3/${endpoint}?api_key=${TMDB_API_KEY}&language=en-US`;
  const res = await fetch(url);
  const json = await res.json();
  display(json.results || [], 'trending');
}

function setLoading(title = 'Loading...') {
  mainContainerTitle.innerHTML = `<h2>${title}</h2>`;
  mainContainer.innerHTML = `<div class="d-flex justify-content-center align-items-center" style="min-height:200px;">
      <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div>
    </div>`;
}

async function moviesMore(endpoint) {
  setLoading(endpoint.replace('_', ' '));
  try {
    const pages = [1, 2, 3];
    const promises = pages.map(p => {
      const u = `https://api.themoviedb.org/3/movie/${endpoint}?api_key=${TMDB_API_KEY}&language=en-US&page=${p}`;
      return fetch(u).then(r => r.json());
    });
    const results = await Promise.all(promises);
    const all = results.flatMap(r => (r.results || []));
    display(all, endpoint);
  } catch (err) {
    showError(err);
  }
}

async function searchMulti(query) {
  setLoading(`Search: ${query}`);
  try {
    const MAX_PAGES = 5;
    const promises = [];
    for (let p = 1; p <= MAX_PAGES; p++) {
      const u = `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&language=en-US&include_adult=false&page=${p}&query=${encodeURIComponent(query)}`;
      promises.push(fetch(u).then(r => r.json()));
    }
    const pages = await Promise.all(promises);
    const all = pages.flatMap(pg => (pg.results || []));
    display(all, `${query} | Search results`);
  } catch (err) {
    showError(err);
  }
}

function display(data = [], endpoint = '') {
  mainContainerTitle.innerHTML = `<h2>${String(endpoint).toUpperCase()}</h2>`;
  mainContainer.innerHTML = '';

  if (!data || data.length === 0) {
    mainContainer.innerHTML = `<div class="alert alert-info">No results to show.</div>`;
    return;
  }

  data
    .filter(item => item.media_type !== 'person')
    .forEach(item => {
      const mediaType = item.media_type || 'movie';
      const poster = item.poster_path ? `${BASE_IMG}${IMG_SIZE}${item.poster_path}` : PLACEHOLDER_IMG;
      const title = item.title || item.name || 'Untitled';
      const release = item.release_date || item.first_air_date || 'Unknown';
      const rating = (typeof item.vote_average === 'number') ? item.vote_average.toFixed(1) : null;
      const voteCount = item.vote_count || 0;
      const genres = (item.genre_ids && item.genre_ids.length)
        ? item.genre_ids.map(id => (mediaType === 'tv' ? tvGenresMap[id] : movieGenresMap[id]) || '').filter(Boolean).join(', ')
        : (item.genres ? item.genres.map(g => g.name).join(', ') : 'Unknown');

      const card = document.createElement('div');
      card.className = 'card';

      const detailsLink = mediaType === 'tv'
        ? `https://www.themoviedb.org/tv/${item.id}`
        : `https://www.themoviedb.org/movie/${item.id}`;

      card.innerHTML = `
        <div class="imageDiv">
          <img src="${poster}" class="card-img-top2" alt="${title}">
        </div>
        <div class="card-body">
          <div class="titleDiv">
            <h5 class="card-title">${escapeHtml(title)}</h5>
          </div>
          <p style="margin:.4rem 0">${genres || ''}</p>
          <p style="margin:.4rem 0"><strong>Released on :</strong> ${release}</p>
          ${rating ? `<p class="rating"><strong>Rating :</strong> ${rating}/10 (${voteCount})</p>` : ''}
          <div class="d-flex justify-content-between">
            <a href="${detailsLink}" target="_blank" class="btn btn-primary">Know More</a>
            <button class="addFavButton btn btn-outline-primary">Add ❤</button>
          </div>
        </div>
      `;

      mainContainer.appendChild(card);

      card.querySelector(".addFavButton").addEventListener("click", () => {
        const movieCard = {
          id: item.id,
          title: title,
          poster_path: item.poster_path,
          genre: genres,
          release_date: release,
          vote_average: item.vote_average,
          vote_count: voteCount,
          media_type: mediaType
        };
        addFavouritesFun(movieCard);
      });
    });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function addFavouritesFun(data) {
  let favs = JSON.parse(localStorage.getItem("favorites")) || [];
  const exist = favs.some(item => item.id === data.id && item.media_type === data.media_type);
  if (!exist) {
    favs.push(data);
    localStorage.setItem("favorites", JSON.stringify(favs));
    alert(`${data.title} has been added to your favorites`);
  } else {
    alert(`${data.title} is already in your favorites`);
  }
}

function favoritesDisplay() {
  let favsArr = JSON.parse(localStorage.getItem("favorites")) || [];
  mainContainerTitle.innerHTML = "<h2>Favorites</h2>";
  mainContainer.innerHTML = "";

  if (favsArr.length === 0) {
    mainContainer.innerHTML = "<h5>No Favorites added yet</h5>";
    return;
  }

  favsArr.forEach((item) => {
    const poster = item.poster_path ? `${BASE_IMG}${IMG_SIZE}${item.poster_path}` : PLACEHOLDER_IMG;
    const detailsLink = (item.media_type === 'tv') ? `https://www.themoviedb.org/tv/${item.id}` : `https://www.themoviedb.org/movie/${item.id}`;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="imageDiv">
        <img src="${poster}" class="card-img-top2" alt="${escapeHtml(item.title)}">
      </div>
      <div class="card-body">
        <div class='titleDiv'>
          <h5 class="card-title">${escapeHtml(item.title)}</h5>
        </div>
        <p>${escapeHtml(item.genre)}</p>
        <p><strong>Released on : </strong>${escapeHtml(item.release_date)}</p>
        <p class="rating"><strong>Rating : </strong>${item.vote_average ? item.vote_average.toFixed(1) : 'N/A'}/10 (${item.vote_count || 0} people)</p>
        <div class="d-flex justify-content-between">
          <a href="${detailsLink}" target="_blank" class="btn btn-primary">Know More</a>
          <button class="deleteButton btn btn-danger">Remove ❌</button>
        </div>
      </div>
    `;

    mainContainer.appendChild(card);

    card.querySelector(".deleteButton").addEventListener("click", () => {
      card.remove();
      favsArr = favsArr.filter(fav => !(fav.id === item.id && fav.media_type === item.media_type));
      localStorage.setItem("favorites", JSON.stringify(favsArr));
      if (favsArr.length === 0) {
        mainContainer.innerHTML = "<h5>No Favorites added yet</h5>";
      }
    });
  });
}
