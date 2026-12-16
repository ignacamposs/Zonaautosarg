// index.js - SOLO PARA HOME, CATÁLOGO Y 0KM

let todosLosAutos = [];
const ARS_POR_USD = 1200; // Referencia aproximada solo para ordenar ARS y USD juntos

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function normalizarTexto(str) {
    return String(str ?? '')
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function slugifySegment(str) {
    return normalizarTexto(str).replace(/\s+/g, '-');
}

function precioComparableARS(auto) {
    if (!auto.precio || auto.precio <= 0) return 0;
    return auto.moneda === 'USD' ? auto.precio * ARS_POR_USD : auto.precio;
}

document.addEventListener('DOMContentLoaded', () => {
    // --- MENÚ MOBILE ---
    const menuBtn = document.getElementById('menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');

    if (menuBtn && mobileMenu) {
        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            mobileMenu.classList.toggle('hidden');
            mobileMenu.classList.toggle('flex');
        });
        document.addEventListener('click', (e) => {
            if (!mobileMenu.contains(e.target) && !menuBtn.contains(e.target)) {
                mobileMenu.classList.add('hidden');
                mobileMenu.classList.remove('flex');
            }
        });
    }

    // --- BUSCADOR EN NAVBAR (Desktop y Mobile) ---
    document.querySelectorAll('.nav-search-form').forEach(form => {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const input = form.querySelector('input');
            const valor = (input ? input.value : '').trim();
            window.location.href = valor !== "" ? `catalogo.html?q=${encodeURIComponent(valor)}` : `catalogo.html`;
        });
    });

    // --- FILTROS EN VIVO (Catálogo) ---
    const inputBuscar = document.getElementById('filtro-buscar');
    if (inputBuscar) {
        inputBuscar.addEventListener('input', () => aplicarFiltrosLaterales(false));
    }

    ['filtro-marca', 'filtro-transmision', 'filtro-combustible', 'filtro-precio', 'filtro-orden'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => aplicarFiltrosLaterales(false));
    });

    // --- SKELETONS mientras carga ---
    if (document.getElementById('contenedor-catalogo'))   mostrarSkeletons('contenedor-catalogo', 6);
    if (document.getElementById('contenedor-0km'))        mostrarSkeletons('contenedor-0km', 4);
    if (document.getElementById('contenedor-destacados')) mostrarSkeletons('contenedor-destacados', 4);

    // --- CARGA DE DATOS ---
    if (document.getElementById('contenedor-catalogo') ||
        document.getElementById('contenedor-0km') ||
        document.getElementById('contenedor-destacados')) {
        cargarDatosYRenderizar();
    }
});

// --- SKELETON LOADER ---
function mostrarSkeletons(idContenedor, cantidad = 6) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;
    const card = `
        <div class="bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-md flex flex-col mb-6">
            <div class="skeleton h-60 w-full"></div>
            <div class="p-5 flex flex-col gap-4">
                <div class="skeleton h-3 w-1/4 rounded-full"></div>
                <div class="skeleton h-6 w-3/4 rounded-full"></div>
                <div class="skeleton h-4 w-full rounded-full"></div>
                <div class="skeleton h-8 w-1/3 rounded-full mt-2"></div>
                <div class="skeleton h-12 w-full rounded-2xl"></div>
                <div class="skeleton h-12 w-full rounded-2xl"></div>
            </div>
        </div>`;
    contenedor.innerHTML = Array(cantidad).fill(card).join('');
}

function poblarMarcasCatalogo(autosUsados) {
    const selectMarca = document.getElementById('filtro-marca');
    if (!selectMarca) return;

    const marcasUnicas = [...new Set(autosUsados.map(a => a.marca.trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'es'));

    selectMarca.innerHTML = '';
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Todas las marcas';
    selectMarca.appendChild(defaultOpt);

    marcasUnicas.forEach(marca => {
        const opt = document.createElement('option');
        opt.value = marca;
        opt.textContent = marca;
        selectMarca.appendChild(opt);
    });
}

// --- CARGA Y RENDERIZADO INICIAL ---
async function cargarDatosYRenderizar() {
    try {
        const respuesta = await fetch('autos.json');
        if (!respuesta.ok) throw new Error("No se pudo cargar el JSON");
        todosLosAutos = await respuesta.json();

        // HOME: Destacados
        if (document.getElementById('contenedor-destacados')) {
            renderizarTarjetas(conVendidosAlFinal(todosLosAutos).slice(0, 4), 'contenedor-destacados');
        }

        // CATÁLOGO
        if (document.getElementById('contenedor-catalogo')) {
            const usados = todosLosAutos.filter(a => a.km > 0);
            poblarMarcasCatalogo(usados);

            const params = new URLSearchParams(window.location.search);
            const marcaParam = (params.get('marca') || '').trim();
            const queryParam = (params.get('q') || '').trim();

            const selectMarca = document.getElementById('filtro-marca');
            const inputBuscar = document.getElementById('filtro-buscar');

            if (marcaParam && selectMarca) {
                let matched = false;
                for (const option of selectMarca.options) {
                    if (option.value.toLowerCase() === marcaParam.toLowerCase()) {
                        selectMarca.value = option.value;
                        matched = true;
                        break;
                    }
                }
                if (!matched && inputBuscar) {
                    inputBuscar.value = marcaParam;
                }
            }

            if (queryParam) {
                let matchedBrand = '';
                if (selectMarca) {
                    for (const option of selectMarca.options) {
                        if (option.value && option.value.toLowerCase() === queryParam.toLowerCase()) {
                            matchedBrand = option.value;
                            break;
                        }
                    }
                }
                if (matchedBrand && selectMarca) {
                    selectMarca.value = matchedBrand;
                } else if (inputBuscar) {
                    inputBuscar.value = queryParam;
                }
            }

            aplicarFiltrosLaterales(false);
        }

        // 0KM
        if (document.getElementById('contenedor-0km')) {
            const nuevos = todosLosAutos.filter(a => a.km === 0);
            renderizarTarjetas(nuevos, 'contenedor-0km');
        }
    } catch (error) {
        console.error("Error cargando autos:", error);
    }
}

// --- FILTROS LATERALES + ORDENAMIENTO ---
window.aplicarFiltrosLaterales = function(shouldScroll = true) {
    const elBuscar = document.getElementById('filtro-buscar');
    const elMarca = document.getElementById('filtro-marca');
    const elTransmision = document.getElementById('filtro-transmision');
    const elCombustible = document.getElementById('filtro-combustible');
    const elOrden = document.getElementById('filtro-orden');
    const elPrecio = document.getElementById('filtro-precio');
    if (!elMarca) return;

    const textoBuscar = elBuscar ? elBuscar.value.trim() : '';
    const terminos = normalizarTexto(textoBuscar).split(/\s+/).filter(Boolean);
    const marcaSeleccionada = elMarca.value;
    const transmisionSeleccionada = elTransmision ? elTransmision.value : '';
    const combustibleSeleccionado = elCombustible ? elCombustible.value : '';
    const ordenSeleccionado = elOrden ? elOrden.value : '';
    const precioSeleccionado = elPrecio ? elPrecio.value : '';

    let filtrados = todosLosAutos.filter(a => a.km > 0);

    if (terminos.length > 0) {
        filtrados = filtrados.filter(a => {
            const haystack = normalizarTexto(
                `${a.marca} ${a.modelo} ${a.anio} ${a.transmision} ${a.combustible} ${a.descripcion || ''}`
            );
            return terminos.every(t => haystack.includes(t));
        });
    }

    if (marcaSeleccionada !== "") {
        filtrados = filtrados.filter(a => a.marca === marcaSeleccionada);
    }

    if (transmisionSeleccionada !== "") {
        filtrados = filtrados.filter(a => normalizarTexto(a.transmision) === normalizarTexto(transmisionSeleccionada));
    }

    if (combustibleSeleccionado !== "") {
        filtrados = filtrados.filter(a => normalizarTexto(a.combustible) === normalizarTexto(combustibleSeleccionado));
    }

    if (precioSeleccionado === "USD") {
        filtrados = filtrados.filter(a => a.moneda === "USD");
    } else if (precioSeleccionado !== "") {
        const [min, max] = precioSeleccionado.split('-').map(Number);
        filtrados = filtrados.filter(a => a.moneda !== "USD" && a.precio > 0 && a.precio >= min && a.precio <= max);
    }

    if (ordenSeleccionado === 'precio-asc') {
        filtrados.sort((a, b) => {
            const pa = precioComparableARS(a);
            const pb = precioComparableARS(b);
            if (pa === 0 && pb === 0) return 0;
            if (pa === 0) return 1;
            if (pb === 0) return -1;
            return pa - pb;
        });
    } else if (ordenSeleccionado === 'precio-desc') {
        filtrados.sort((a, b) => {
            const pa = precioComparableARS(a);
            const pb = precioComparableARS(b);
            if (pa === 0 && pb === 0) return 0;
            if (pa === 0) return 1;
            if (pb === 0) return -1;
            return pb - pa;
        });
    } else if (ordenSeleccionado === 'anio-desc') {
        filtrados.sort((a, b) => b.anio - a.anio);
    } else if (ordenSeleccionado === 'km-asc') {
        filtrados.sort((a, b) => a.km - b.km);
    }

    const precioLabel = elPrecio && precioSeleccionado ? elPrecio.options[elPrecio.selectedIndex]?.textContent : '';
    renderizarTarjetas(filtrados, 'contenedor-catalogo', {
        q: textoBuscar,
        marca: marcaSeleccionada,
        transmision: transmisionSeleccionada,
        combustible: combustibleSeleccionado,
        precio: precioSeleccionado ? precioLabel : '',
    });

    if (shouldScroll) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
};

// --- LIMPIAR FILTROS ACTIVOS ---
window.limpiarFiltros = function() {
    ['filtro-buscar', 'filtro-marca', 'filtro-transmision', 'filtro-combustible', 'filtro-precio', 'filtro-orden'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
    }
    aplicarFiltrosLaterales(false);
};

function crearChipFiltro(texto, onClear) {
    const chip = document.createElement('span');
    chip.className = 'flex items-center gap-2 bg-red-600/20 text-red-400 border border-red-600/30 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider';
    chip.textContent = texto + ' ';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hover:text-white transition-colors leading-none';
    btn.title = 'Quitar filtro';
    btn.textContent = '✕';
    btn.addEventListener('click', onClear);

    chip.appendChild(btn);
    return chip;
}

// --- BARRA DE INFO: contador + filtros activos ---
function actualizarInfoFiltros(count, filtros = {}) {
    const infoDiv = document.getElementById('info-filtros');
    if (!infoDiv) return;

    const label = count === 1 ? 'resultado' : 'resultados';
    infoDiv.innerHTML = '';

    const countSpan = document.createElement('span');
    countSpan.className = 'text-gray-400 text-sm';
    countSpan.textContent = `${count} ${label}`;
    infoDiv.appendChild(countSpan);

    const limpiarCampo = (id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
        if (window.location.search) {
            window.history.replaceState({}, '', window.location.pathname);
        }
        aplicarFiltrosLaterales(false);
    };

    if (filtros.q) infoDiv.appendChild(crearChipFiltro(`"${filtros.q}"`, () => limpiarCampo('filtro-buscar')));
    if (filtros.marca) infoDiv.appendChild(crearChipFiltro(filtros.marca, () => limpiarCampo('filtro-marca')));
    if (filtros.transmision) infoDiv.appendChild(crearChipFiltro(filtros.transmision, () => limpiarCampo('filtro-transmision')));
    if (filtros.combustible) infoDiv.appendChild(crearChipFiltro(filtros.combustible, () => limpiarCampo('filtro-combustible')));
    if (filtros.precio) infoDiv.appendChild(crearChipFiltro(filtros.precio, () => limpiarCampo('filtro-precio')));
}

// --- DISPONIBLES -> RESERVADOS -> VENDIDOS ---
function conVendidosAlFinal(lista) {
    const prioridad = (a) => (a.vendido === true ? 2 : a.reservado === true ? 1 : 0);
    return [...lista].sort((a, b) => prioridad(a) - prioridad(b));
}

// --- RENDERIZADO DE TARJETAS ---
function renderizarTarjetas(lista, idContenedor, filtrosActivos = {}) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;

    lista = conVendidosAlFinal(lista);

    actualizarInfoFiltros(lista.length, filtrosActivos);

    if (lista.length === 0) {
        if (idContenedor === 'contenedor-0km') {
            contenedor.innerHTML = '';
        } else {
            contenedor.innerHTML = `
                <div class="col-span-full text-center py-12 bg-[#1E1E1E] rounded-3xl border border-white/5 px-6">
                    <p class="text-white text-lg font-bold uppercase tracking-widest mb-2">No encontramos unidades con esos filtros</p>
                    <p class="text-gray-400 text-sm mb-6">Probá quitando alguno de los filtros activos o buscá otro modelo.</p>
                    <button type="button" onclick="limpiarFiltros()" class="bg-red-600 hover:bg-red-500 text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors">
                        Ver todos los vehículos
                    </button>
                </div>`;
        }
        return;
    }

    contenedor.innerHTML = lista.map((auto, index) => {
        const es0km = auto.km === 0;
        const img1 = auto.imagenes[0] || '';
        const img2 = auto.imagenes[1] ? auto.imagenes[1] : img1;
        const precioMostrar = auto.precio === 0 ? "Consultar" :
            auto.moneda === "USD" ? `u$s ${auto.precio.toLocaleString('es-AR')}` :
            `$ ${auto.precio.toLocaleString('es-AR')}`;

        const marcaUrl = slugifySegment(auto.marca);
        const modeloUrl = slugifySegment(auto.modelo);
        const urlFicha = `unidades/${marcaUrl}-${modeloUrl}.html`;

        const marcaSegura = escapeHtml(auto.marca);
        const modeloSeguro = escapeHtml(auto.modelo);
        const anioSeguro = escapeHtml(auto.anio);
        const altAuto = escapeHtml(`${auto.marca} ${auto.modelo} ${auto.anio}`);

        const msgWA = encodeURIComponent(`Hola! Me interesa el ${auto.marca} ${auto.modelo} ${auto.anio}`);

        const esVendido   = auto.vendido   === true;
        const esReservado = auto.reservado === true;
        const bloqueado   = esVendido || esReservado;

        return `
            <article
                onclick="${bloqueado ? '' : `window.location.href='${urlFicha}'`}"
                style="animation: subir 0.5s ease-out ${index * 70}ms both"
                class="group bg-[#1E1E1E] border-2 border-transparent ${bloqueado ? 'opacity-60 cursor-default' : 'hover:border-red-600 cursor-pointer'} rounded-3xl overflow-hidden shadow-md flex flex-col h-full mb-6 transition-all duration-300"
            >
                <div class="relative w-full overflow-hidden h-60">
                    <img src="${escapeHtml(img1)}" alt="${altAuto}" class="absolute inset-0 w-full h-full object-cover transition-opacity duration-500 group-hover:opacity-0" loading="lazy">
                    <img src="${escapeHtml(img2)}" alt="${altAuto}" class="absolute inset-0 w-full h-full object-cover opacity-0 transition-all duration-500 group-hover:opacity-100 group-hover:scale-110" loading="lazy">
                    <div class="absolute top-4 right-4 z-10 ${esVendido ? 'bg-gray-600' : esReservado ? 'bg-orange-500' : es0km ? 'bg-black' : 'bg-red-600'} text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg">
                        ${esVendido ? 'VENDIDO' : esReservado ? 'RESERVADO' : es0km ? '0 KM' : 'Usado'}
                    </div>
                    ${esVendido ? `<div class="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                        <span class="text-white font-black text-2xl uppercase tracking-widest border-4 border-white px-6 py-2 rotate-[-15deg]">VENDIDO</span>
                    </div>` : esReservado ? `<div class="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                        <span class="text-orange-400 font-black text-2xl uppercase tracking-widest border-4 border-orange-400 px-6 py-2 rotate-[-15deg]">RESERVADO</span>
                    </div>` : ''}
                </div>

                <div class="p-5 flex flex-col justify-between flex-grow">
                    <div>
                        <span class="text-white/50 text-[10px] font-black uppercase tracking-tighter">${marcaSegura}</span>
                        <h3 class="text-xl font-bold text-white leading-tight uppercase italic mb-2">${modeloSeguro}</h3>
                        <div class="flex gap-4 text-sm text-[#B0B0B0] font-bold mb-4">
                            <span>📅 ${anioSeguro}</span>
                            <span>${es0km ? '✨ Nuevo' : '🚀 ' + Number(auto.km).toLocaleString('es-AR') + ' KM'}</span>
                            <span>${auto.combustible === 'Diesel' ? '🛢️ Diesel' : '⛽ Nafta'}</span>
                        </div>
                    </div>
                    <div class="flex flex-col gap-3">
                        <span class="text-2xl font-black text-white tracking-tighter uppercase">${precioMostrar}</span>
                        <div class="w-full text-center ${es0km ? 'bg-white text-black' : 'bg-[#333333] text-white'} group-hover:bg-red-600 group-hover:text-white py-3 rounded-2xl font-bold transition-all duration-300 uppercase text-[10px] tracking-widest">
                            Ver Ficha Técnica
                        </div>
                        <a
                            href="https://wa.me/542944388443?text=${msgWA}"
                            onclick="event.stopPropagation()"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="flex items-center justify-center gap-2 w-full bg-green-700 hover:bg-green-600 text-white py-3 rounded-2xl font-bold transition-all duration-300 uppercase text-[10px] tracking-widest"
                        >
                            <svg class="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                            </svg>
                            Consultar por WhatsApp
                        </a>
                    </div>
                </div>
            </article>`;
    }).join('');
}
