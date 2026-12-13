const samples = [
  { id: 'sample-1', title: 'Somewhere in the sun', category: 'Travel', image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=800&q=85', ratio: '4/5' },
  { id: 'sample-2', title: 'The quiet mornings', category: 'Everyday', image: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=800&q=85', ratio: '4/5' },
  { id: 'sample-3', title: 'Room to breathe', category: 'Nature', image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=85', ratio: '4/5' },
  { id: 'sample-4', title: 'Chasing the light', category: 'Travel', image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=85', ratio: '4/5' },
  { id: 'sample-5', title: 'Slow days, good days', category: 'Everyday', image: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=800&q=85', ratio: '4/4.6' },
  { id: 'sample-6', title: 'A little wild', category: 'Nature', image: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=800&q=85', ratio: '4/5.5' },
  { id: 'sample-7', title: 'Postcards from here', category: 'Travel', image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=85', ratio: '4/5.2' },
  { id: 'sample-8', title: 'Simple pleasures', category: 'Everyday', image: 'https://images.unsplash.com/photo-1490730141103-6cac27aaab94?auto=format&fit=crop&w=800&q=85', ratio: '4/4.7' }
];

const $ = (selector) => document.querySelector(selector);
const grid = $('#photo-grid');
const dialog = $('#lightbox');
let uploads = [];
let favorites = new Set();
let view = 'all';
let category = 'All';
let visiblePhotos = [];
let currentId = null;
let database;
let toastTimer;

function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('still-photo-gallery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transaction(mode, action) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction('photos', mode);
    const request = action(tx.objectStore('photos'));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function saveFavorites() {
  try {
    localStorage.setItem('still-favorites', JSON.stringify([...favorites]));
  } catch {
    notify('Favorites could not be saved in this browser.');
  }
}

function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveFavorites();
  render();
  if (dialog.open) updateLightbox();
}

function render() {
  const query = $('#search').value.trim().toLowerCase();
  const photos = [...uploads, ...samples];
  visiblePhotos = photos.filter((photo) => {
    return (view !== 'favorites' || favorites.has(photo.id))
      && (category === 'All' || photo.category === category)
      && `${photo.title} ${photo.category}`.toLowerCase().includes(query);
  });
  if (view === 'recent') visiblePhotos = [...visiblePhotos].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const titles = { all: 'All photos', favorites: 'Favorites', recent: 'Recently added' };
  $('#gallery-title').firstChild.textContent = `${titles[view]} `;
  $('.topbar-muted').textContent = titles[view];
  $('#sort-text').textContent = view === 'recent' ? 'Newest first' : 'Curated for you';
  $('#photo-count').textContent = visiblePhotos.length;
  $('#nav-count').textContent = photos.length;
  $('#empty-state').hidden = visiblePhotos.length > 0;
  grid.replaceChildren();

  visiblePhotos.forEach((photo) => {
    const card = document.createElement('article');
    card.className = 'photo-card';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'photo-open';
    open.setAttribute('aria-label', `View ${photo.title}`);
    const image = document.createElement('img');
    image.src = photo.image;
    image.alt = photo.title;
    image.loading = 'lazy';
    image.style.setProperty('--ratio', photo.ratio);
    const info = document.createElement('span');
    info.className = 'photo-info';
    const title = document.createElement('strong');
    title.textContent = photo.title;
    const label = document.createElement('span');
    label.textContent = photo.category;
    info.append(title, label);
    open.append(image, info);
    open.addEventListener('click', () => openLightbox(photo.id));
    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = `favorite-button${favorites.has(photo.id) ? ' is-favorite' : ''}`;
    favorite.setAttribute('aria-label', `${favorites.has(photo.id) ? 'Remove' : 'Add'} ${photo.title} ${favorites.has(photo.id) ? 'from' : 'to'} favorites`);
    favorite.setAttribute('aria-pressed', favorites.has(photo.id));
    favorite.innerHTML = '<svg aria-hidden="true"><use href="#icon-heart"></use></svg>';
    favorite.addEventListener('click', () => toggleFavorite(photo.id));
    card.append(open, favorite);
    grid.append(card);
  });
}

function openLightbox(id) {
  currentId = id;
  updateLightbox();
  dialog.showModal();
}

function updateLightbox() {
  const photo = [...uploads, ...samples].find((item) => item.id === currentId);
  if (!photo) {
    dialog.close();
    return;
  }
  $('#lightbox-image').src = photo.image;
  $('#lightbox-image').alt = photo.title;
  $('#lightbox-title').textContent = photo.title;
  $('#lightbox-category').textContent = photo.category;
  const favorite = $('#lightbox-favorite');
  favorite.classList.toggle('is-favorite', favorites.has(photo.id));
  favorite.setAttribute('aria-label', favorites.has(photo.id) ? 'Remove from favorites' : 'Add to favorites');
  favorite.setAttribute('aria-pressed', favorites.has(photo.id));
  $('#delete-photo').hidden = photo.category !== 'My photos';
}

function moveLightbox(direction) {
  if (!visiblePhotos.length) return;
  const index = visiblePhotos.findIndex((photo) => photo.id === currentId);
  currentId = visiblePhotos[(index + direction + visiblePhotos.length) % visiblePhotos.length].id;
  updateLightbox();
}

document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => {
  view = button.dataset.view;
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item === button));
  render();
}));
document.querySelectorAll('.filter').forEach((button) => button.addEventListener('click', () => {
  category = button.dataset.category;
  document.querySelectorAll('.filter').forEach((item) => item.classList.toggle('active', item === button));
  render();
}));
$('#search').addEventListener('input', render);
$('#explore-button').addEventListener('click', () => $('#gallery').scrollIntoView({ behavior: 'smooth' }));
$('#upload-button').addEventListener('click', () => $('#file-input').click());
$('#file-input').addEventListener('change', async (event) => {
  const files = [...event.target.files].filter((file) => file.type.startsWith('image/'));
  event.target.value = '';
  if (!files.length) return;
  if (!database) {
    notify('Photo storage is unavailable in this browser.');
    return;
  }
  let added = 0;
  for (const file of files) {
    const photo = { id: crypto.randomUUID(), title: file.name.replace(/\.[^.]+$/, '') || 'Untitled', category: 'My photos', blob: file, ratio: '4/5', createdAt: Date.now() };
    try {
      await transaction('readwrite', (store) => store.put(photo));
      uploads.unshift({ ...photo, image: URL.createObjectURL(file) });
      added++;
    } catch {
      notify('Some photos could not be saved. Check your browser storage.');
      break;
    }
  }
  if (added) {
    view = 'all';
    category = 'My photos';
    $('#search').value = '';
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === view));
    document.querySelectorAll('.filter').forEach((item) => item.classList.toggle('active', item.dataset.category === category));
    render();
    if (added === files.length) notify(`${added} ${added === 1 ? 'photo' : 'photos'} added to your collection.`);
  }
});
$('.lightbox-close').addEventListener('click', () => dialog.close());
$('.previous').addEventListener('click', () => moveLightbox(-1));
$('.next').addEventListener('click', () => moveLightbox(1));
$('#lightbox-favorite').addEventListener('click', () => toggleFavorite(currentId));
$('#delete-photo').addEventListener('click', async () => {
  const photo = uploads.find((item) => item.id === currentId);
  if (!photo || !confirm(`Delete "${photo.title}" from your gallery?`)) return;
  try {
    await transaction('readwrite', (store) => store.delete(photo.id));
    uploads = uploads.filter((item) => item.id !== photo.id);
    URL.revokeObjectURL(photo.image);
    favorites.delete(photo.id);
    saveFavorites();
    dialog.close();
    render();
    notify('Photo deleted.');
  } catch {
    notify('This photo could not be deleted.');
  }
});
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    $('#search').focus();
  }
  if (dialog.open && event.key === 'ArrowLeft') moveLightbox(-1);
  if (dialog.open && event.key === 'ArrowRight') moveLightbox(1);
});

async function initialize() {
  try {
    favorites = new Set(JSON.parse(localStorage.getItem('still-favorites') || '[]'));
  } catch {
    favorites = new Set();
  }
  render();
  try {
    database = await openDatabase();
    const stored = await transaction('readonly', (store) => store.getAll());
    uploads = stored.sort((a, b) => b.createdAt - a.createdAt).map((photo) => ({ ...photo, image: URL.createObjectURL(photo.blob) }));
    render();
  } catch {
    notify('Photo storage is unavailable in this browser.');
  }
}
initialize();
