// unidad.js - SOLO PARA LAS FICHAS INDIVIDUALES

let carImages = [];
let currentImageIndex = 0;

function normalizarRutaImg(img) {
    return String(img || '').replace(/^(\.\.\/)+/, '');
}

// Se llama desde cada HTML enviándole su lista de fotos
function initSlider(imagesArray) {
    carImages = (imagesArray || []).map(normalizarRutaImg).filter(Boolean);
    renderThumbs();
    setupGalleryEnhancements();
    actualizarContador();
}

function renderThumbs() {
    const container = document.getElementById('contenedor-thumbs');
    if (!container) return;
    const altBase = document.getElementById('car-name')?.textContent.trim() || 'Foto del vehículo';
    container.innerHTML = carImages.map((img, i) => `
        <img src="../${img}" alt="${altBase} - foto ${i + 1}" onclick="changeImage(${i})"
             class="thumb w-20 h-20 flex-shrink-0 rounded-2xl object-cover cursor-pointer border-2 ${i === 0 ? 'border-red-600 opacity-100' : 'border-white/10 opacity-50'} transition-all hover:opacity-100">
    `).join('');
}

function actualizarContador() {
    const texto = carImages.length ? `${currentImageIndex + 1} / ${carImages.length}` : '';
    const counter = document.getElementById('gallery-counter');
    if (counter) counter.textContent = texto;
    const lbCounter = document.getElementById('lightbox-counter');
    if (lbCounter) lbCounter.textContent = texto;
}

function changeImage(index) {
    if (!carImages.length) return;
    currentImageIndex = index;
    const mainImg = document.getElementById('main-img');
    const lbImg = document.getElementById('lightbox-img');
    const nuevaRuta = "../" + carImages[currentImageIndex];

    if (mainImg) {
        mainImg.style.opacity = '0';
        setTimeout(() => {
            mainImg.src = nuevaRuta;
            mainImg.style.opacity = '1';
            actualizarThumbs();
            actualizarContador();
        }, 150);
    }
    if (lbImg) {
        lbImg.src = nuevaRuta;
        actualizarContador();
    }
}

function nextPrev(delta) {
    if (!carImages.length) return;
    currentImageIndex = (currentImageIndex + delta + carImages.length) % carImages.length;
    changeImage(currentImageIndex);
}

function actualizarThumbs() {
    const thumbs = document.querySelectorAll('.thumb');
    thumbs.forEach((t, i) => {
        t.classList.toggle('border-red-600', i === currentImageIndex);
        t.classList.toggle('opacity-100', i === currentImageIndex);
        t.classList.toggle('border-white/10', i !== currentImageIndex);
        t.classList.toggle('opacity-50', i !== currentImageIndex);
    });
    thumbs[currentImageIndex]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}

function sendWhatsApp() {
    const carName = document.getElementById('car-name')?.innerText || 'esta unidad';
    const url = `https://wa.me/542944388443?text=${encodeURIComponent('Hola Zona Autos! Me interesa el ' + carName + ' que vi en la web.')}`;
    window.open(url, '_blank', 'noopener,noreferrer');
}

function mostrarToastCopiado() {
    let toast = document.getElementById('toast-copiado');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast-copiado';
        toast.className = 'fixed bottom-24 left-1/2 -translate-x-1/2 z-[300] bg-[#222] border border-white/15 text-white text-xs font-bold uppercase tracking-widest px-5 py-3 rounded-full shadow-2xl transition-opacity duration-300';
        toast.textContent = '✓ Link copiado al portapapeles';
        document.body.appendChild(toast);
    }
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 2400);
}

window.compartirFicha = function() {
    const url = window.location.href;
    const title = document.getElementById('car-name')?.textContent.trim() || document.title;
    if (navigator.share) {
        navigator.share({ title: `${title} - Zona Autos`, url }).catch(() => {});
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(mostrarToastCopiado).catch(() => {});
    }
};

function attachSwipe(el) {
    if (!el || el.dataset.swipeReady) return;
    el.dataset.swipeReady = '1';
    let startX = 0;
    let startY = 0;
    el.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
        if (e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            nextPrev(dx < 0 ? 1 : -1);
        }
    }, { passive: true });
}

function ensureLightbox() {
    if (document.getElementById('unidad-lightbox')) return;
    const lb = document.createElement('div');
    lb.id = 'unidad-lightbox';
    lb.className = 'hidden fixed inset-0 z-[250] bg-black/95 backdrop-blur-sm flex items-center justify-center p-4';
    lb.innerHTML = `
        <button type="button" id="lightbox-close" aria-label="Cerrar" class="absolute top-5 right-5 z-20 bg-white/10 hover:bg-white/20 text-white w-11 h-11 rounded-full flex items-center justify-center text-xl font-bold transition-colors">✕</button>
        <div id="lightbox-counter" class="absolute top-6 left-6 z-20 bg-black/60 text-white text-xs font-bold tracking-widest px-3.5 py-1.5 rounded-full border border-white/10"></div>
        <button type="button" id="lightbox-prev" aria-label="Foto anterior" class="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition-colors">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
        </button>
        <img id="lightbox-img" src="" alt="Vista ampliada" class="max-h-[88vh] max-w-[92vw] object-contain rounded-2xl select-none">
        <button type="button" id="lightbox-next" aria-label="Foto siguiente" class="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition-colors">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
        </button>
    `;
    document.body.appendChild(lb);

    lb.querySelector('#lightbox-close').addEventListener('click', closeLightbox);
    lb.querySelector('#lightbox-prev').addEventListener('click', (e) => { e.stopPropagation(); nextPrev(-1); });
    lb.querySelector('#lightbox-next').addEventListener('click', (e) => { e.stopPropagation(); nextPrev(1); });
    lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });
    attachSwipe(lb);
}

function openLightbox() {
    if (!carImages.length) return;
    ensureLightbox();
    const lb = document.getElementById('unidad-lightbox');
    const lbImg = document.getElementById('lightbox-img');
    if (lbImg) lbImg.src = "../" + carImages[currentImageIndex];
    actualizarContador();
    lb.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    const lb = document.getElementById('unidad-lightbox');
    if (lb) lb.classList.add('hidden');
    document.body.style.overflow = '';
}

function setupGalleryEnhancements() {
    const mainImg = document.getElementById('main-img');
    if (!mainImg || !mainImg.parentElement) return;
    const wrapper = mainImg.parentElement;

    mainImg.classList.add('cursor-zoom-in');
    if (!mainImg.dataset.lightboxReady) {
        mainImg.dataset.lightboxReady = '1';
        mainImg.addEventListener('click', openLightbox);
    }

    if (!document.getElementById('gallery-counter') && carImages.length > 0) {
        const counter = document.createElement('div');
        counter.id = 'gallery-counter';
        counter.className = 'absolute bottom-4 right-4 z-20 bg-black/70 backdrop-blur-sm text-white text-xs font-bold tracking-widest px-3 py-1.5 rounded-full border border-white/10 pointer-events-none';
        wrapper.appendChild(counter);
    }

    attachSwipe(wrapper);
}

function ensureShareButton() {
    if (document.querySelector('[onclick*="compartirFicha"]')) return;
    const waBtn = document.querySelector('button[onclick*="sendWhatsApp"]');
    if (!waBtn || !waBtn.parentElement) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('onclick', 'compartirFicha()');
    btn.className = 'w-full mt-3 bg-[#282828] hover:bg-[#333] text-white py-4 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-3 border border-white/10 active:scale-[0.98]';
    btn.innerHTML = `
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
        Compartir esta ficha
    `;
    waBtn.parentElement.appendChild(btn);
}

function slugifyUnidad(str) {
    return String(str || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '-');
}

async function syncEstadoUnidad() {
    try {
        const res = await fetch('../autos.json');
        if (!res.ok) return;
        const autos = await res.json();
        const fileName = decodeURIComponent(window.location.pathname.split('/').pop() || '');
        const auto = autos.find(a => `${slugifyUnidad(a.marca)}-${slugifyUnidad(a.modelo)}.html` === fileName);
        if (!auto) return;

        if (auto.vendido === true || auto.reservado === true) {
            const esVendido = auto.vendido === true;
            const titleEl = document.getElementById('car-name');
            if (titleEl && !document.getElementById('estado-unidad-badge')) {
                const badge = document.createElement('span');
                badge.id = 'estado-unidad-badge';
                badge.className = `inline-block mb-3 px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest text-white w-fit ${esVendido ? 'bg-gray-600' : 'bg-orange-500'}`;
                badge.textContent = esVendido ? 'Unidad Vendida' : 'Unidad Reservada';
                titleEl.parentNode.insertBefore(badge, titleEl);
            }
            const mainImg = document.getElementById('main-img');
            if (mainImg && mainImg.parentElement && !document.getElementById('estado-unidad-overlay')) {
                const overlay = document.createElement('div');
                overlay.id = 'estado-unidad-overlay';
                overlay.className = 'absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none z-10';
                const label = document.createElement('span');
                label.className = `font-black text-3xl uppercase tracking-widest border-4 px-6 py-2 rotate-[-15deg] ${esVendido ? 'text-white border-white' : 'text-orange-400 border-orange-400'}`;
                label.textContent = esVendido ? 'VENDIDO' : 'RESERVADO';
                overlay.appendChild(label);
                mainImg.parentElement.appendChild(overlay);
            }
        }
    } catch {
        // Silencioso si no se puede leer autos.json
    }
}

document.addEventListener('DOMContentLoaded', () => {
    ensureShareButton();
    syncEstadoUnidad();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') nextPrev(-1);
    if (e.key === 'ArrowRight') nextPrev(1);
});
