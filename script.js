const TMDB_API_KEY = 'eecb39fda32865ef3e751f0b2ee79cdd'; 
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

const supabaseUrl = 'https://kasckwaquxvafkrltblo.supabase.co'; 
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imthc2Nrd2FxdXh2YWZrcmx0YmxvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3MTEyMzksImV4cCI6MjA5MjI4NzIzOX0.fCp_eqlMQk7bWp3ltJYdX7S5eJd8X7897jfqZfXGaww';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

const ACCESS_CODES = { "777": { role: "me", name: "я" }, "888": { role: "any", name: "сашок-петушок" } };
let currentUser = localStorage.getItem('userRole'), currentUserName = localStorage.getItem('userName'), allMovies = [], currentMovieId = null, isEditMode = false;
let tempExternalRating = null; 

function checkAuth() {
    const authScreen = document.getElementById('auth-screen'), userBadge = document.getElementById('user-display');
    if (!currentUser) { authScreen.style.display = 'flex'; } 
    else { authScreen.style.display = 'none'; userBadge.innerText = currentUserName; fetchMovies(); }
}

function formatDate(dateString) {
    if (!dateString) return '—';
    const d = new Date(dateString);
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function login() {
    const code = document.getElementById('secret-code').value;
    if (ACCESS_CODES[code]) {
        currentUser = ACCESS_CODES[code].role; currentUserName = ACCESS_CODES[code].name;
        localStorage.setItem('userRole', currentUser); localStorage.setItem('userName', currentUserName);
        checkAuth();
    } else { alert("Код неверен."); }
}

function logout() { localStorage.clear(); location.reload(); }

async function fetchMovies() {
    const { data, error } = await supabaseClient.from('movies').select('*');
    if (error) console.error(error); else { allMovies = data; updateFilterOptions(); applyFilters(); }
}

function updateFilterOptions() {
    const genres = new Set(), producers = new Set();
    allMovies.forEach(m => {
        if (m.genre) {
            m.genre.split(',').forEach(g => {
                let formattedGenre = g.trim();
                if (formattedGenre) {
                    formattedGenre = formattedGenre.charAt(0).toUpperCase() + formattedGenre.slice(1).toLowerCase();
                    genres.add(formattedGenre);
                }
            });
        }
        if (m.producer) producers.add(m.producer.trim());
    });
    fillSelect('filter-genre', genres, 'жанры'); 
    fillSelect('filter-producer', producers, 'режиссеры');
}

function fillSelect(id, set, label) {
    const s = document.getElementById(id);
    let shortLabel = label;
    if (label === 'жанры') shortLabel = 'жанры';
    if (label === 'режиссеры') shortLabel = 'режиссеры';
    s.innerHTML = `<option value="">Все ${shortLabel}</option>`;
    Array.from(set).sort().forEach(i => { s.innerHTML += `<option value="${i}">${i}</option>`; });
}

function applyFilters() {
    const search = document.getElementById('search-input').value.toLowerCase(), genre = document.getElementById('filter-genre').value, prod = document.getElementById('filter-producer').value, sort = document.getElementById('sort-select').value;
    let filtered = allMovies.filter(m => m.title.toLowerCase().includes(search) && (!genre || (m.genre && m.genre.toLowerCase().includes(genre.toLowerCase()))) && (!prod || m.producer === prod));
    filtered.sort((a, b) => {
        if (sort === 'rating-desc') return calculateRating(b).total - calculateRating(a).total;
        if (sort === 'title-asc') return a.title.localeCompare(b.title);
        return new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at);
    });
    renderMovies(filtered);
}

function renderMovies(movies) {
    const grid = document.getElementById('movie-grid'); 
    grid.innerHTML = ''; 
    
    movies.forEach((m, index) => {
        const r = calculateRating(m);
        const dateToShow = m.updated_at || m.created_at;
        const viewedBadge = m.status === 'Просмотрено' ? `<div class="viewed-badge">Просмотрено</div>` : '';
        
        const card = document.createElement('div');
        card.className = 'card';
        card.style.animationDelay = `${index * 0.05}s`;
        card.onclick = () => openModalById(m.id);
        
        card.innerHTML = `
            ${viewedBadge}
            <img src="${m.poster || 'https://via.placeholder.com/180x260?text=No+Poster'}">
            <div class="card-info">
                <div class="card-top-content">
                    <h3 style="margin: 0 0 8px 0; font-size: 0.9rem; line-height: 1.2;">${m.title}</h3>
                    <span class="rating-badge">${r.total.toFixed(1)}</span>
                </div>
                <div class="card-date">Обновлено: ${formatDate(dateToShow)}</div>
            </div>`;
            
        grid.appendChild(card);
    });
}

function calculateRating(m) {
    const w = { plot: 0.35, end: 0.20, rev: 0.15, act: 0.10, atm: 0.10, mus: 0.10 };
    const v = (val) => parseFloat(val) || 0;
    const getS = (u) => v(m['plot_'+u])*w.plot + v(m['ending_'+u])*w.end + v(m['reviewability_'+u])*w.rev + v(m['actors_'+u])*w.act + v(m['atmosphere_'+u])*w.atm + v(m['music_'+u])*w.mus;
    const me = getS('me'), any = getS('any');
    return { me, any, total: (me + any) / 2 };
}

function openModalById(id) {
    const movie = allMovies.find(m => m.id == id);
    if (!movie) return;
    currentMovieId = movie.id;
    isEditMode = false;
    renderModalContent(movie);
    document.getElementById('movie-modal').style.display = 'block';
}

function renderModalContent(m) {
    const body = document.getElementById('modal-body'), r = calculateRating(m);
    const dateToShow = m.updated_at || m.created_at;
    const isViewed = m.status === 'Просмотрено';

    body.innerHTML = `
        <div style="display:flex; gap:20px; margin-bottom:20px; position: relative;">
            <img src="${m.poster || ''}" style="width:120px; height:180px; object-fit:cover; border-radius:10px; border:1px solid #333;">
            <div style="flex:1">
                ${isEditMode ? `
                    <input type="text" id="edit-title" value="${m.title}" placeholder="Название">
                    <input type="text" id="edit-poster" value="${m.poster || ''}" placeholder="URL постера">
                    <input type="text" id="edit-year" value="${m.year || ''}" placeholder="Год">
                    <input type="number" id="edit-duration" value="${m.duration || ''}" placeholder="Длительность (мин)">
                    <input type="text" id="edit-genre" value="${m.genre || ''}" placeholder="Жанр">
                    <input type="text" id="edit-producer" value="${m.producer || ''}" placeholder="Режиссер">
                    <input type="text" id="edit-actors" value="${m.actors || ''}" placeholder="Актеры">
                    <input type="text" id="edit-external-rating" value="${m.external_rating || ''}" placeholder="Рейтинг TMDB">
                    <div class="score-group">
                        <label style="font-size: 0.7rem; color: #666; display: block; margin-bottom: 5px;">РЕЙТИНГ КИНОПОИСКА</label>
                        <input type="number" id="edit-kp-rating" value="${m.kp_rating || ''}" step="0.1" style="margin-bottom: 0;">
                    </div>
                ` : `
                    <h2 style="margin:0;">${m.title}</h2>
                    <p style="color:#888; font-size:0.8rem; margin:5px 0;">${m.year || ''} • ${m.genre || ''} ${m.duration ? '• ' + m.duration + ' мин' : ''}</p>
                    <div style="display: flex; align-items: center; gap: 8px; margin: 5px 0;">
                        <span style="background: #E1B22E; color: #000; padding: 2px 5px; border-radius: 4px; font-weight: bold; font-size: 0.6rem;">TMDB</span>
                        <span style="font-size: 0.9rem; color: #fff;">${m.external_rating || '—'}</span>
                        <span style="background: #ef7f1a; color: #000; padding: 2px 5px; border-radius: 4px; font-weight: bold; font-size: 0.6rem;">КП</span>
                        <span style="font-size: 0.9rem; color: #fff;">${m.kp_rating || '—'}</span>
                    </div>
                    <p style="color:#666; font-size:0.7rem; margin:2px 0;">Режиссер: ${m.producer || '—'}</p>
                    <p style="color:#666; font-size:0.7rem; margin:2px 0;">В ролях: ${m.actors || '—'}</p>
                `}

                <div id="status-toggle" 
                     onclick="toggleMovieStatus()" 
                     style="display: inline-flex; align-items: center; gap: 8px; cursor: pointer; padding: 6px 12px; border-radius: 20px; 
                            border: 1px solid ${isViewed ? '#ccc' : '#444'}; 
                            background: ${isViewed ? 'rgba(255, 255, 255, 0.08)' : 'transparent'}; 
                            box-shadow: ${isViewed ? '0 0 15px rgba(255, 255, 255, 0.05)' : 'none'};
                            margin-top: 10px; transition: all 0.3s ease;">
                    <span id="status-icon" style="color: ${isViewed ? '#ccc' : '#666'}; font-size: 1.1rem;">
                        ${isViewed ? '✓' : '○'}
                    </span>
                    <span id="status-text" style="font-size: 0.75rem; color: ${isViewed ? '#fff' : '#888'}; 
                            font-weight: ${isViewed ? 'bold' : 'normal'}; text-transform: uppercase; letter-spacing: 1px;">
                        ${isViewed ? 'Просмотрено' : 'Не просмотрено'}
                    </span>
                    <input type="hidden" id="edit-status" value="${m.status}">
                </div>

                <br>
                <button onclick='toggleEditMode()' style="font-size:0.6rem; background:none; border:1px solid #333; color:#555; cursor:pointer; padding:4px 8px; border-radius:4px; margin-top:10px;">
                    ${isEditMode ? 'ОТМЕНИТЬ ПРАВКУ' : 'ИЗМЕНИТЬ ДАННЫЕ'}
                </button>
            </div>
        </div>


        <div class="total-score-big" style="text-align: center;">
            <h2 id="total-val">${r.total.toFixed(1)}</h2>
        </div>

        <div style="display: flex; flex-direction: column; gap: 20px;">
            <div class="${currentUser !== 'me' ? 'locked-group' : ''}">
                <p style="text-align:center; font-size:0.7rem; color:#c0c0c0; text-transform:uppercase; margin-bottom:10px;">ОЦЕНКА УМНОГО: ${r.me.toFixed(1)}</p>
                ${renderSliders(m, 'me')}
            </div>
            <div style="border-top: 1px solid #222; padding-top: 20px;" class="${currentUser !== 'any' ? 'locked-group' : ''}">
                <p style="text-align:center; font-size:0.7rem; color:#c0c0c0; text-transform:uppercase; margin-bottom:10px;">ОЦЕНКА НЕ УМНОГО: ${r.any.toFixed(1)}</p>
                ${renderSliders(m, 'any')}
            </div>
        </div>

        <textarea id="review-common" placeholder="Общий комментарий..." style="margin-top:20px;">${m.review_common || ''}</textarea>
        <button onclick="saveRatings()" class="save-btn">СОХРАНИТЬ</button>
        <button onclick="deleteMovie()" style="background:none; color:#333; border:none; width:100%; margin-top:10px; cursor:pointer; font-size:0.7rem;">УДАЛИТЬ ФИЛЬМ</button>
        
        <div style="text-align:center; color:#333; font-size:0.6rem; margin-top:15px; text-transform:uppercase; letter-spacing:1px;">
            Последнее изменение: ${formatDate(dateToShow)}
        </div>
    `;
}

function toggleMovieStatus() {
    const statusInput = document.getElementById('edit-status');
    const statusIcon = document.getElementById('status-icon');
    const statusText = document.getElementById('status-text');
    const toggleBtn = document.getElementById('status-toggle');

    statusIcon.style.transform = 'rotate(360deg) scale(1.2)';
    setTimeout(() => { statusIcon.style.transform = 'rotate(0deg) scale(1)'; }, 300);

    if (statusInput.value === 'Просмотрено') {
        statusInput.value = 'Не просмотрено';
        statusIcon.innerText = '○';
        statusIcon.style.color = '#666';
        statusText.innerText = 'Не просмотрено';
        statusText.style.color = '#888';
        statusText.style.fontWeight = 'normal';
        toggleBtn.style.borderColor = '#444';
        toggleBtn.style.background = 'transparent';
        toggleBtn.style.boxShadow = 'none';
    } else {
        statusInput.value = 'Просмотрено';
        statusIcon.innerText = '✓';
        statusIcon.style.color = '#ccc';
        statusText.innerText = 'Просмотрено';
        statusText.style.color = '#fff';
        statusText.style.fontWeight = 'bold';
        toggleBtn.style.borderColor = '#ccc';
        toggleBtn.style.background = 'rgba(255, 255, 255, 0.08)';
        toggleBtn.style.boxShadow = '0 0 15px rgba(255, 255, 255, 0.05)';
    }
}

function renderSliders(m, role) {
    const isLocked = (role !== currentUser);
    const fields = ['plot', 'ending', 'reviewability', 'actors', 'atmosphere', 'music'];
    const labels = ['СЮЖЕТ', 'КОНЦОВКА', 'ПЕРЕСМ.', 'АКТЕРЫ', 'АТМОСФЕРА', 'ЗВУК'];
    return fields.map((f, i) => {
        const v = m[f + '_' + role] || 0;
        return `
            <div class="score-group" style="margin-bottom:12px; background: #111; padding: 10px; border-radius: 8px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                    <span style="font-size:0.7rem; color:#777; letter-spacing:1px;">${labels[i]}</span>
                    <span id="val-${f}_${role}" style="font-weight:bold; color:#c0c0c0; font-size:0.9rem;">${v}</span>
                </div>
                <input type="range" min="0" max="10" step="1" value="${v}" 
                    ${isLocked ? 'disabled' : ''} 
                    style="width:100%;" 
                    oninput="document.getElementById('val-${f}_${role}').innerText=this.value; updateLiveRating();" 
                    id="input-${f}_${role}">
            </div>`;
    }).join('');
}

function updateLiveRating() {
    const v = (id) => parseFloat(document.getElementById(id)?.value) || 0;
    const w = { plot: 0.35, end: 0.20, rev: 0.15, act: 0.10, atm: 0.10, mus: 0.10 };
    const getScore = (role) => {
        return v(`input-plot_${role}`)*w.plot + v(`input-ending_${role}`)*w.end + v(`input-reviewability_${role}`)*w.rev + v(`input-actors_${role}`)*w.act + v(`input-atmosphere_${role}`)*w.atm + v(`input-music_${role}`)*w.mus;
    };
    const scoreMe = getScore('me');
    const scoreAny = getScore('any');
    document.getElementById('total-val').innerText = ((scoreMe + scoreAny) / 2).toFixed(1);
}

async function saveRatings() {
    const updateData = { 
        review_common: document.getElementById('review-common').value, 
        status: document.getElementById('edit-status').value,
        updated_at: new Date().toISOString()
    };
    if (isEditMode) {
        updateData.title = document.getElementById('edit-title').value;
        updateData.poster = document.getElementById('edit-poster').value;
        updateData.year = document.getElementById('edit-year').value;
        updateData.duration = parseInt(document.getElementById('edit-duration').value) || 0;
        updateData.genre = document.getElementById('edit-genre').value;
        updateData.producer = document.getElementById('edit-producer').value;
        updateData.actors = document.getElementById('edit-actors').value;
        updateData.external_rating = document.getElementById('edit-external-rating').value;
        updateData.kp_rating = document.getElementById('edit-kp-rating').value; // Сохранение КП
    }
    ['plot', 'ending', 'reviewability', 'actors', 'atmosphere', 'music'].forEach(f => {
        const input = document.getElementById(`input-${f}_${currentUser}`);
        if (input) updateData[`${f}_${currentUser}`] = parseInt(input.value) || 0;
    });
    const { error } = await supabaseClient.from('movies').update(updateData).eq('id', currentMovieId);
    if (error) alert(error.message); else location.reload();
}

async function deleteMovie() { if(confirm("Удалить?")) { await supabaseClient.from('movies').delete().eq('id', currentMovieId); location.reload(); } }

function toggleEditMode() { 
    isEditMode = !isEditMode; 
    const movie = allMovies.find(m => m.id == currentMovieId);
    renderModalContent(movie); 
}

function toggleForm() { const f = document.getElementById('form-container'); f.style.display = f.style.display === 'none' ? 'block' : 'none'; }

function closeModal() {
    const modal = document.getElementById('movie-modal');
    const modalContent = modal.querySelector('.modal-content');
    modalContent.classList.add('closing');
    modal.classList.add('fade-out');
    setTimeout(() => {
        modal.style.display = 'none';
        modalContent.classList.remove('closing');
        modal.classList.remove('fade-out');
        modal.style.opacity = '1';
    }, 300);
}

async function searchMovieData() {
    const titleInput = document.getElementById('new-title'), title = titleInput.value, searchBtn = document.querySelector('button[onclick="searchMovieData()"]');
    if (!title) return alert("Введите название фильма");
    const originalBtnText = searchBtn.innerText;
    searchBtn.innerText = "ПОИСК..."; searchBtn.style.opacity = "0.5"; searchBtn.disabled = true;
    try {
        const searchRes = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(title)}&language=ru-RU`);
        const searchData = await searchRes.json();
        if (searchData.results.length === 0) return alert("Фильм не найден");
        const details = await (await fetch(`https://api.themoviedb.org/3/movie/${searchData.results[0].id}?api_key=${TMDB_API_KEY}&append_to_response=credits&language=ru-RU`)).json();
        document.getElementById('new-title').value = details.title;
        document.getElementById('new-poster').value = details.poster_path ? TMDB_IMAGE_BASE + details.poster_path : '';
        document.getElementById('new-year').value = details.release_date ? details.release_date.split('-')[0] : '';
        document.getElementById('new-duration').value = details.runtime || '';
        document.getElementById('new-genre').value = details.genres.map(g => g.name).join(', ');
        tempExternalRating = details.vote_average ? details.vote_average.toFixed(1) : '0.0';
        const director = details.credits.crew.find(person => person.job === 'Director');
        document.getElementById('new-producer').value = director ? director.name : '';
        document.getElementById('new-actors').value = details.credits.cast.slice(0, 3).map(a => a.name).join(', ');
        alert(`Данные подгружены! Рейтинг TMDB: ${tempExternalRating}`);
    } catch (err) { alert("Ошибка при поиске данных"); } 
    finally { searchBtn.innerText = originalBtnText; searchBtn.style.opacity = "1"; searchBtn.disabled = false; }
}

document.getElementById('add-movie-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = { 
        title: document.getElementById('new-title').value, 
        poster: document.getElementById('new-poster').value, 
        year: document.getElementById('new-year').value, 
        duration: parseInt(document.getElementById('new-duration').value) || 0,
        genre: document.getElementById('new-genre').value, 
        producer: document.getElementById('new-producer').value, 
        actors: document.getElementById('new-actors').value, 
        external_rating: tempExternalRating,
        kp_rating: document.getElementById('new-kp-rating') ? document.getElementById('new-kp-rating').value : null, // Добавление КП
        status: document.getElementById('new-status').value, 
        updated_at: new Date().toISOString() 
    };
    await supabaseClient.from('movies').insert([n]); location.reload();
});

function switchTab(tab) {
    const main = document.getElementById('main-view'), stats = document.getElementById('stats-container'), bG = document.getElementById('tab-grid'), bS = document.getElementById('tab-stats');
    if (tab === 'stats') { main.style.display = 'none'; stats.style.display = 'block'; bG.classList.remove('active'); bS.classList.add('active'); generateStatistics(); }
    else { main.style.display = 'block'; stats.style.display = 'none'; bG.classList.add('active'); bS.classList.remove('active'); }
}

function generateStatistics() {
    const container = document.getElementById('stats-container'), viewed = allMovies.filter(m => m.status === 'Просмотрено');
    if (!viewed.length) { container.innerHTML = "<p style='text-align:center; color:#555;'>Нет данных.</p>"; return; }
    const avgScore = (viewed.reduce((acc, m) => acc + calculateRating(m).total, 0) / viewed.length).toFixed(1);
    const totalMinutes = viewed.reduce((acc, m) => acc + (parseInt(m.duration) || 0), 0);
    const longest = viewed.reduce((p, c) => (parseInt(c.duration || 0) > parseInt(p.duration || 0)) ? c : p);
    const oldest = viewed.reduce((p, c) => (parseInt(c.year || 3000) < parseInt(p.year || 3000)) ? c : p);
    const controversial = viewed.reduce((p, c) => (Math.abs(calculateRating(c).me - calculateRating(c).any) > Math.abs(calculateRating(p).me - calculateRating(p).any)) ? c : p);
    const genreStats = {};
    viewed.forEach(m => {
        if (m.genre) m.genre.split(',').forEach(g => {
            const n = g.trim(); if (!genreStats[n]) genreStats[n] = { count: 0, totalScore: 0 };
            genreStats[n].count++; genreStats[n].totalScore += calculateRating(m).total;
        });
    });
    const sortedGenres = Object.entries(genreStats).sort((a, b) => b[1].count - a[1].count).slice(0, 4);
    const renderMiniList = (movies, label, isBest = false) => `
        <div style="background:#161616; padding:20px; border-radius:15px; border:1px solid #2a2a2a; height: 100%;">
            <h3 style="font-size:0.7rem; color:#555; text-transform:uppercase; letter-spacing:2px; margin:0 0 15px 0;">${label}</h3>
            ${movies.map((m, i) => {
                let bS = "background: #2a2a2a; color: #fff;"; 
                if (isBest && i === 0) bS = "background: linear-gradient(145deg, #bf953f, #fcf6ba, #b38728); color: #000;";
                else if (isBest && i === 1) bS = "background: linear-gradient(145deg, #959595, #ffffff, #707070); color: #000;";
                else if (isBest && i === 2) bS = "background: linear-gradient(145deg, #804a00, #ecaa7e, #a45d10); color: #fff;";
                return `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:0.85rem;">
                    <span style="color:#555; font-weight:bold; width:15px;">${i+1}.</span>
                    <span style="flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin:0 10px;">${m.title}</span>
                    <span style="${bS} padding:3px 8px; border-radius:6px; font-weight:900; font-size:0.75rem;">${calculateRating(m).total.toFixed(1)}</span>
                </div>`;
            }).join('')}
        </div>`;

    container.innerHTML = `
        <style>
            .stats-grid-main { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px; }
            .stats-grid-records { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 30px; }
            .stats-grid-tops { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            .record-card { background:#111; padding:15px; border-radius:12px; border:1px dotted #333; text-align:center; min-height:100px; display:flex; flex-direction:column; justify-content:center; }
            @media (max-width: 600px) { .stats-grid-main, .stats-grid-records, .stats-grid-tops { grid-template-columns: 1fr !important; } }
        </style>
        <div class="stats-grid-main">
            <div style="background:#161616; padding:20px; border-radius:20px; text-align:center; border:1px solid #2a2a2a;">
                <p style="color:#555; font-size:0.6rem; margin:0;">СРЕДНИЙ РЕЙТИНГ</p>
                <h2 style="font-size:2.5rem; margin:5px 0;">${avgScore}</h2>
            </div>
            <div style="background:#161616; padding:20px; border-radius:20px; text-align:center; border:1px solid #2a2a2a;">
                <p style="color:#555; font-size:0.6rem; margin:0;">ВРЕМЯ В КИНО</p>
                <h2 style="font-size:2.5rem; margin:5px 0;">${Math.floor(totalMinutes/60)}<span style="font-size:1rem;">ч</span> ${totalMinutes%60}<span style="font-size:1rem;">м</span></h2>
            </div>
        </div>
        <div class="stats-grid-records">
            <div class="record-card"><p style="font-size:0.55rem; color:#555; margin:0 0 8px 0;">САМЫЙ ДОЛГИЙ</p><div style="font-size:0.85rem;">${longest.title}</div></div>
            <div class="record-card"><p style="font-size:0.55rem; color:#555; margin:0 0 8px 0;">САМЫЙ СТАРЫЙ</p><div style="font-size:0.85rem;">${oldest.title}</div></div>
            <div class="record-card"><p style="font-size:0.55rem; color:#555; margin:0 0 8px 0;">МАКС. РАЗНИЦА</p><div style="font-size:0.85rem;">${controversial.title}</div></div>
        </div>
        <div class="stats-grid-tops">
            ${renderMiniList([...viewed].sort((a,b)=>calculateRating(b).total-calculateRating(a).total).slice(0,5), "🔥 ТОП ЛУЧШИХ", true)}
            ${renderMiniList([...viewed].sort((a,b)=>calculateRating(a).total-calculateRating(b).total).slice(0,5), "💀 ТОП ХУДШИХ", false)}
        </div>`;
}

checkAuth();