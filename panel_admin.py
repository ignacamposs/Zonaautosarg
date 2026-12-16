import html as html_lib
import json
import os
import re
import subprocess
import unicodedata
from flask import Flask, render_template, request, redirect, url_for, flash, jsonify
from PIL import Image, ImageOps
from pillow_heif import register_heif_opener

# Habilita lectura nativa de archivos .HEIC / .HEIF de iPhone
register_heif_opener()

app = Flask(__name__, template_folder="templates", static_folder="img", static_url_path="/img")
app.secret_key = "zonaautos-panel-local-secreto"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
AUTOS_JSON_PATH = os.path.join(BASE_DIR, "autos.json")
IMG_DIR = os.path.join(BASE_DIR, "img")
UNIDADES_DIR = os.path.join(BASE_DIR, "unidades")
SITE_URL = "https://zonaautosarg.com"

os.makedirs(IMG_DIR, exist_ok=True)
os.makedirs(UNIDADES_DIR, exist_ok=True)


def cargar_autos():
    if not os.path.exists(AUTOS_JSON_PATH):
        return []
    with open(AUTOS_JSON_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def guardar_autos(autos):
    # Ordena de mayor ID a menor ID para que los más nuevos salgan primero
    autos_ordenados = sorted(autos, key=lambda x: int(x.get("id", 0)), reverse=True)
    with open(AUTOS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(autos_ordenados, f, ensure_ascii=False, indent=2)


def slugify_texto(texto: str) -> str:
    """Replica exactamente la lógica de index.js para generar el nombre de archivo."""
    texto = texto.strip().lower()
    texto = unicodedata.normalize("NFD", texto)
    texto = re.sub(r"[\u0300-\u036f]", "", texto)
    texto = re.sub(r"\s+", "-", texto)
    return texto


def obtener_ruta_html_unidad(auto: dict) -> str:
    marca_url = slugify_texto(auto.get("marca", ""))
    modelo_url = slugify_texto(auto.get("modelo", ""))
    return os.path.join(UNIDADES_DIR, f"{marca_url}-{modelo_url}.html")


def generar_html_unidad(auto: dict):
    """
    Genera unidades/{marca}-{modelo}.html con la estructura exacta del sitio,
    datos estáticos para SEO/WhatsApp (og:image, og:title) y el array fotosDeEsteAuto.
    """
    ruta_destino = obtener_ruta_html_unidad(auto)
    marca_url = slugify_texto(auto.get("marca", ""))
    modelo_url = slugify_texto(auto.get("modelo", ""))
    slug_completo = f"{marca_url}-{modelo_url}"
    url_canonica = f"{SITE_URL}/unidades/{slug_completo}.html"

    marca = html_lib.escape(str(auto.get("marca", "")).strip())
    modelo = html_lib.escape(str(auto.get("modelo", "")).strip())
    titulo_completo = f"{marca} {modelo}".strip()
    anio = int(auto.get("anio", 2020))
    km_num = int(auto.get("km", 0))
    km_formateado = "0 KM" if km_num == 0 else f"{km_num:,}".replace(",", ".")
    transmision = html_lib.escape(str(auto.get("transmision", "Manual")).strip())

    precio_num = int(auto.get("precio", 0))
    moneda = str(auto.get("moneda", "ARS")).strip()
    if precio_num == 0:
        simbolo_moneda = ""
        simbolo_style = ' style="display: none;"'
        precio_formateado = "Consultar"
    else:
        simbolo_moneda = "u$s" if moneda == "USD" else "$"
        simbolo_style = ""
        precio_formateado = f"{precio_num:,}".replace(",", ".")

    # Descripción: convierte saltos de línea \n a <br>
    desc_raw = html_lib.escape(str(auto.get("descripcion", "")).strip())
    desc_html = desc_raw.replace("\n", " <br> ")

    imagenes = auto.get("imagenes", [])
    primera_img = imagenes[0] if imagenes else "img/logo-zonaautos.avif"
    og_image_url = f"{SITE_URL}/{primera_img}"

    # Array JS exacto que espera initSlider(fotosDeEsteAuto)
    fotos_js_array = json.dumps(imagenes, ensure_ascii=False, indent=12)

    contenido_html = f"""<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    
    <title>Zona Autos | {titulo_completo}</title>
    <meta name="description" content="Comprá el {titulo_completo} en Zona Autos Bariloche. Fotos, precio y financiación disponible. Consultá por WhatsApp.">
    <link rel="canonical" href="{url_canonica}">
    <meta property="og:title" content="{titulo_completo} {anio} - Zona Autos">
    <meta property="og:image" content="{og_image_url}">
    <link rel="icon" type="image/svg+xml" href="../favicon.svg">
    <link rel="icon" type="image/x-icon" href="../prueba1.ico">
    <link rel="stylesheet" href="../style.css">
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="../unidad-schema.js" defer></script>
    <script src="../unidad.js" defer></script> 
</head>
<body class="bg-[#1a1a1a] text-white selection:bg-red-600">

    <header class="fixed top-0 left-0 w-full z-50 p-4">
        <div class="max-w-6xl mx-auto flex justify-between items-center bg-[#282828]/90 backdrop-blur-md p-4 rounded-full border border-white/5 shadow-2xl">
            <a href="../index.html">
                <img src="../img/logo-zonaautos.avif" alt="Logo" class="h-8 md:h-10">
            </a>
            <a href="../catalogo.html" class="text-[10px] font-bold uppercase tracking-widest bg-red-600 px-4 py-2 rounded-full">Volver al Catálogo</a>
        </div>
    </header>

    <main class="pt-32 pb-20 px-6 max-w-6xl mx-auto">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            
            <div class="space-y-4">
                <div class="relative group overflow-hidden rounded-[40px] border border-white/5 shadow-2xl bg-[#282828]">
                    <button onclick="nextPrev(-1)" aria-label="Foto anterior" class="absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-black/60 hover:bg-black/80 p-3 rounded-full opacity-75 md:opacity-0 md:group-hover:opacity-100 transition-all">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
                    </button>

                    <img id="main-img" src="../{primera_img}" class="w-full aspect-square object-cover transition-all duration-500" alt="{titulo_completo}">

                    <button onclick="nextPrev(1)" aria-label="Foto siguiente" class="absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-black/60 hover:bg-black/80 p-3 rounded-full opacity-75 md:opacity-0 md:group-hover:opacity-100 transition-all">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
                    </button>
                </div>
                
                <div id="contenedor-thumbs" class="flex gap-3 overflow-x-auto pb-2 thumbnails-container"></div>
            </div>

            <div class="flex flex-col">
                <h1 id="car-name" class="text-6xl font-black text-white italic tracking-tighter uppercase">{titulo_completo}</h1>
                <p id="car-transmision-text" class="text-orange-500 font-bold text-2xl mt-2 italic uppercase">Detalle de unidad</p>
                
                <div class="mt-10 grid grid-cols-3 gap-4 py-6 border-y border-white/10">
                    <div class="text-center">
                        <span class="block text-gray-500 text-[10px] uppercase font-bold tracking-widest">Año</span>
                        <span id="car-year" class="text-white font-bold text-lg">{anio}</span>
                    </div>
                    <div class="text-center border-x border-white/10">
                        <span class="block text-gray-500 text-[10px] uppercase font-bold tracking-widest">KM</span>
                        <span id="car-km" class="text-white font-bold text-lg">{km_formateado}</span>
                    </div>
                    <div class="text-center">
                        <span class="block text-gray-500 text-[10px] uppercase font-bold tracking-widest">Caja</span>
                        <span id="car-transmision" class="text-white font-bold text-lg">{transmision}</span>
                    </div>
                </div>

                <div class="mt-8 pt-6">
                    <h3 class="text-sm font-bold text-white uppercase tracking-widest mb-3 italic">Descripción</h3>
                    <p id="car-description" class="text-gray-300 text-sm leading-relaxed whitespace-pre-line">{desc_html}</p>
                </div>

                <div class="mt-10 bg-[#222222] p-8 rounded-3xl border border-white/5">
                    <div class="text-gray-400 text-xs uppercase font-bold mb-2 tracking-widest">Precio</div>
                    <div class="text-white mb-8 flex items-baseline">
                        <span id="currency-label" class="text-3xl font-light opacity-50"{simbolo_style}>{simbolo_moneda}</span>
                        <span id="car-price" class="text-3xl sm:text-5xl md:text-6xl font-black ml-3 tracking-tighter">{precio_formateado}</span>
                    </div>
                    
                    <button onclick="sendWhatsApp()" class="w-full bg-[#25D366] hover:bg-[#128C7E] text-white py-5 rounded-2xl font-black text-lg transition-all flex items-center justify-center gap-3 shadow-xl shadow-green-900/20 active:scale-[0.98]">
                        <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                        Consultar por WhatsApp
                    </button>
                    <button onclick="compartirFicha()" class="w-full mt-3 bg-[#282828] hover:bg-[#333] text-white py-4 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-3 border border-white/10 active:scale-[0.98]">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
                        Compartir esta ficha
                    </button>
                </div>
            </div>
        </div>
    </main>

    <footer class="bg-[#1a1a1a] text-white pt-16 pb-6 px-[5%] border-t-4 border-[#ff6600]">
        <div class="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12">
            <div class="flex flex-col items-center md:items-start">
                <img src="../img/logo-zonaautos.avif" alt="Logo Zona Autos" class="w-48 mb-6" />
                <p class="text-gray-400 leading-relaxed text-center md:text-left">
                    Líderes en confianza y calidad automotriz desde 2015. 🏎️
                </p>
            </div>

            <div class="text-center md:text-left">
                <h3 class="text-lg font-bold mb-6 uppercase tracking-wider italic">Explorar</h3>
                <ul class="space-y-4 text-gray-400">
                    <li><a href="../catalogo.html" class="hover:text-[#ff6600] transition-colors">Usados Seleccionados</a></li>
                    <li><a href="../contact.html" class="hover:text-[#ff6600] transition-colors">Financiación</a></li>
                    <li><a href="../contact.html" class="hover:text-[#ff6600] transition-colors">Vende tu Auto</a></li>
                </ul>
            </div>

            <div class="text-center md:text-left">
                <h3 class="text-lg font-bold mb-6 uppercase tracking-wider italic">Contacto</h3>
                <div class="space-y-4 text-gray-400">
                    <p class="flex items-center justify-center md:justify-start gap-3">📍 Vice Almte. O'Connor 820, Bariloche</p>
                    <p class="flex items-center justify-center md:justify-start gap-3">📞 +54 2944 38-8443</p>
                    <p class="flex items-center justify-center md:justify-start gap-3">📧 Zonaautosbrc@gmail.com</p>
                </div>
            </div>
        </div>
        <div class="mt-16 pt-8 border-t border-gray-800 text-center text-gray-500 text-[10px] uppercase tracking-widest">
            <p>&copy; 2026 Zona Autos &middot; Desarrollado por <a href="https://nortestudio-seven.vercel.app/#inicio" target="_blank" rel="noopener noreferrer" class="text-gray-300 hover:text-[#ff6600] underline underline-offset-4 decoration-white/20 hover:decoration-[#ff6600] transition-colors">Norte Studio</a></p>
        </div>
    </footer>

    <script>
        document.addEventListener('DOMContentLoaded', () => {{
            const fotosDeEsteAuto = {fotos_js_array};
            if (typeof initSlider === 'function') {{
                initSlider(fotosDeEsteAuto);
            }}
        }});
    </script>
    <!-- Floating WhatsApp -->
    <a href="https://wa.me/542944388443" target="_blank" rel="noopener noreferrer" aria-label="Consultar por WhatsApp" class="fixed bottom-6 right-6 z-50 bg-[#25D366] hover:bg-[#128C7E] text-white p-4 rounded-full shadow-2xl shadow-green-900/40 transition-all duration-300 hover:scale-110 active:scale-95 flex items-center justify-center">
        <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
    </a>

    <script>
        function compartirFicha() {{
            const url = window.location.href;
            const title = document.getElementById('car-name')?.textContent.trim() || document.title;
            if (navigator.share) {{
                navigator.share({{ title: `${{title}} - Zona Autos`, url }});
            }} else {{
                navigator.clipboard.writeText(url).then(() => {{
                    alert('Link copiado al portapapeles');
                }});
            }}
        }}
    </script>
</body>
</html>"""

    with open(ruta_destino, "w", encoding="utf-8") as f:
        f.write(contenido_html)


def regenerar_sitemap():
    """Actualiza sitemap.xml con todas las páginas principales y unidades/*.html."""
    urls = [
        f"{SITE_URL}/",
        f"{SITE_URL}/catalogo.html",
        f"{SITE_URL}/0km.html",
        f"{SITE_URL}/contact.html",
    ]
    if os.path.isdir(UNIDADES_DIR):
        for nombre in sorted(os.listdir(UNIDADES_DIR)):
            if nombre.endswith(".html"):
                urls.append(f"{SITE_URL}/unidades/{nombre}")
    lineas = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        lineas.append(f"  <url><loc>{u}</loc></url>")
    lineas.append("</urlset>")
    with open(os.path.join(BASE_DIR, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(lineas) + "\n")


def convertir_y_guardar_webp(file_storage, auto_id: int, indice: int, calidad: int = 82, ancho_max: int = 1600) -> str:
    """
    Recibe un archivo subido (.heic, .jpg, .png, .webp), corrige orientación EXIF,
    redimensiona a máximo 1600px de ancho y guarda en img/auto-{id}-{indice}.webp.
    """
    nombre_archivo = f"auto-{auto_id}-{indice}.webp"
    ruta_absoluta = os.path.join(IMG_DIR, nombre_archivo)

    with Image.open(file_storage.stream) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGBA")
        else:
            img = img.convert("RGB")

        if img.width > ancho_max:
            ratio = ancho_max / float(img.width)
            nuevo_alto = int(float(img.height) * ratio)
            img = img.resize((ancho_max, nuevo_alto), Image.Resampling.LANCZOS)

        img.save(ruta_absoluta, "WEBP", quality=calidad, method=6)

    return f"img/{nombre_archivo}"


def obtener_siguiente_indice_foto(auto_id: int, imagenes: list) -> int:
    """Evita pisar nombres de archivo si antes se borró una foto intermedia."""
    max_idx = 0
    patron = re.compile(rf"auto-{auto_id}-(\d+)\.webp$")
    for ruta in imagenes:
        m = patron.search(ruta)
        if m:
            max_idx = max(max_idx, int(m.group(1)))
    return max(max_idx, len(imagenes)) + 1


@app.route("/", methods=["GET"])
def index():
    autos = cargar_autos()
    return render_template("admin.html", autos=autos)


@app.route("/agregar", methods=["POST"])
def agregar_auto():
    autos = cargar_autos()
    nuevo_id = max([int(a.get("id", 0)) for a in autos], default=0) + 1

    archivos = request.files.getlist("fotos")
    archivos_validos = [f for f in archivos if f and f.filename]

    if not archivos_validos:
        flash("Tenés que seleccionar al menos una foto.", "error")
        return redirect(url_for("index"))

    rutas_imagenes = []
    for idx, archivo in enumerate(archivos_validos, start=1):
        try:
            ruta_rel = convertir_y_guardar_webp(archivo, nuevo_id, idx)
            rutas_imagenes.append(ruta_rel)
        except Exception as e:
            flash(f"Error procesando {archivo.filename}: {e}", "error")
            return redirect(url_for("index"))

    nuevo_auto = {
        "id": nuevo_id,
        "marca": request.form.get("marca", "").strip(),
        "modelo": request.form.get("modelo", "").strip(),
        "anio": int(request.form.get("anio", 2020)),
        "km": int(request.form.get("km", 0)),
        "precio": int(request.form.get("precio", 0)),
        "moneda": request.form.get("moneda", "ARS").strip(),
        "transmision": request.form.get("transmision", "Manual").strip(),
        "combustible": request.form.get("combustible", "Nafta").strip(),
        "imagenes": rutas_imagenes,
        "descripcion": request.form.get("descripcion", "").replace("\r\n", "\n").strip(),
    }

    autos.append(nuevo_auto)
    guardar_autos(autos)
    generar_html_unidad(nuevo_auto)
    regenerar_sitemap()

    flash(
        f"Auto #{nuevo_id} ({nuevo_auto['marca']} {nuevo_auto['modelo']}) guardado con {len(rutas_imagenes)} fotos en WEBP y su HTML generado.",
        "ok",
    )
    return redirect(url_for("index"))


@app.route("/editar/<int:auto_id>", methods=["POST"])
def editar_auto(auto_id):
    autos = cargar_autos()
    for auto in autos:
        if int(auto["id"]) == auto_id:
            ruta_html_anterior = obtener_ruta_html_unidad(auto)

            auto["marca"] = request.form.get("marca", auto["marca"]).strip()
            auto["modelo"] = request.form.get("modelo", auto["modelo"]).strip()
            auto["anio"] = int(request.form.get("anio", auto["anio"]))
            auto["km"] = int(request.form.get("km", auto["km"]))
            auto["precio"] = int(request.form.get("precio", auto["precio"]))
            auto["moneda"] = request.form.get("moneda", auto.get("moneda", "ARS")).strip()
            auto["transmision"] = request.form.get("transmision", auto["transmision"]).strip()
            auto["combustible"] = request.form.get("combustible", auto["combustible"]).strip()
            auto["descripcion"] = request.form.get("descripcion", auto["descripcion"]).replace("\r\n", "\n").strip()

            nuevas_fotos = [f for f in request.files.getlist("fotos_extra") if f and f.filename]
            if nuevas_fotos:
                siguiente_indice = obtener_siguiente_indice_foto(auto_id, auto.get("imagenes", []))
                for offset, archivo in enumerate(nuevas_fotos):
                    ruta_rel = convertir_y_guardar_webp(archivo, auto_id, siguiente_indice + offset)
                    auto["imagenes"].append(ruta_rel)

            guardar_autos(autos)

            # Si cambió marca o modelo, elimina el HTML viejo y genera el nuevo
            ruta_html_nueva = obtener_ruta_html_unidad(auto)
            if ruta_html_anterior != ruta_html_nueva and os.path.exists(ruta_html_anterior):
                try:
                    os.remove(ruta_html_anterior)
                except OSError:
                    pass
            generar_html_unidad(auto)
            regenerar_sitemap()
            break

    flash(f"Cambios guardados en la unidad #{auto_id}.", "ok")
    return redirect(url_for("index"))


@app.route("/portada/<int:auto_id>/<int:img_idx>", methods=["POST"])
def hacer_portada(auto_id, img_idx):
    """Mueve la foto elegida a la posición 0 y actualiza el og:image del HTML."""
    autos = cargar_autos()
    for auto in autos:
        if int(auto["id"]) == auto_id:
            imgs = auto.get("imagenes", [])
            if 0 <= img_idx < len(imgs):
                elegida = imgs.pop(img_idx)
                imgs.insert(0, elegida)
                auto["imagenes"] = imgs
                guardar_autos(autos)
                generar_html_unidad(auto)
            regenerar_sitemap()
            break
    flash("Foto principal actualizada.", "ok")
    return redirect(url_for("index"))


@app.route("/reordenar/<int:auto_id>", methods=["POST"])
def reordenar_fotos(auto_id):
    """Guarda el nuevo orden de imágenes recibido por drag & drop o flechas."""
    data = request.get_json(silent=True) or {}
    nuevo_orden = data.get("imagenes")
    if not isinstance(nuevo_orden, list):
        return jsonify({"ok": False, "error": "Lista inválida"}), 400

    autos = cargar_autos()
    for auto in autos:
        if int(auto["id"]) == auto_id:
            actuales = set(auto.get("imagenes", []))
            filtradas = [ruta for ruta in nuevo_orden if ruta in actuales]
            if len(filtradas) == len(actuales):
                auto["imagenes"] = filtradas
                guardar_autos(autos)
                generar_html_unidad(auto)
                return jsonify({"ok": True})
            break

    return jsonify({"ok": False, "error": "No se pudo actualizar"}), 400


@app.route("/borrar-foto/<int:auto_id>/<int:img_idx>", methods=["POST"])
def borrar_foto_individual(auto_id, img_idx):
    """Elimina una sola foto de un auto y borra su archivo en img/."""
    autos = cargar_autos()
    for auto in autos:
        if int(auto["id"]) == auto_id:
            imgs = auto.get("imagenes", [])
            if 0 <= img_idx < len(imgs):
                if len(imgs) <= 1:
                    flash("El auto debe tener al menos una foto.", "error")
                    return redirect(url_for("index"))
                eliminada = imgs.pop(img_idx)
                auto["imagenes"] = imgs
                ruta_fisica = os.path.join(BASE_DIR, eliminada)
                if os.path.exists(ruta_fisica):
                    try:
                        os.remove(ruta_fisica)
                    except OSError:
                        pass
                guardar_autos(autos)
                generar_html_unidad(auto)
                flash("Foto eliminada.", "ok")
            break
    return redirect(url_for("index"))


@app.route("/estado/<int:auto_id>/<campo>", methods=["POST"])
def cambiar_estado_unidad(auto_id, campo):
    """Activa o desactiva 'reservado' o 'vendido' en autos.json (compatible con index.js)."""
    if campo not in ("reservado", "vendido"):
        return redirect(url_for("index"))

    autos = cargar_autos()
    for auto in autos:
        if int(auto["id"]) == auto_id:
            nuevo_valor = not bool(auto.get(campo, False))
            auto[campo] = nuevo_valor
            # Evita que figure como reservado y vendido al mismo tiempo
            if nuevo_valor and campo == "vendido":
                auto["reservado"] = False
            elif nuevo_valor and campo == "reservado":
                auto["vendido"] = False
            guardar_autos(autos)
            estado_txt = "activado" if nuevo_valor else "quitado"
            flash(f"Estado '{campo.upper()}' {estado_txt} en la unidad #{auto_id}.", "ok")
            break

    return redirect(url_for("index"))


@app.route("/eliminar/<int:auto_id>", methods=["POST"])
def eliminar_auto(auto_id):
    autos = cargar_autos()
    auto_objetivo = next((a for a in autos if int(a["id"]) == auto_id), None)

    if auto_objetivo:
        for ruta_rel in auto_objetivo.get("imagenes", []):
            ruta_fisica = os.path.join(BASE_DIR, ruta_rel)
            if os.path.exists(ruta_fisica):
                try:
                    os.remove(ruta_fisica)
                except OSError:
                    pass

        ruta_html = obtener_ruta_html_unidad(auto_objetivo)
        if os.path.exists(ruta_html):
            try:
                os.remove(ruta_html)
            except OSError:
                pass

        autos = [a for a in autos if int(a["id"]) != auto_id]
        guardar_autos(autos)
        regenerar_sitemap()
        flash(f"Unidad #{auto_id} eliminada del catálogo, img/ y unidades/.", "ok")

    return redirect(url_for("index"))


@app.route("/regenerar-todos", methods=["POST", "GET"])
def regenerar_todos_html():
    """Regenera los archivos HTML de todos los autos en unidades/."""
    autos = cargar_autos()
    for auto in autos:
        generar_html_unidad(auto)
    regenerar_sitemap()
    flash(f"Se regeneraron {len(autos)} archivos HTML en unidades/.", "ok")
    return redirect(url_for("index"))


@app.route("/publicar", methods=["POST"])
def publicar_git():
    try:
        subprocess.run(["git", "add", "autos.json", "img/", "unidades/", "sitemap.xml"], cwd=BASE_DIR, check=True)
        staged = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=BASE_DIR)
        if staged.returncode == 0:
            flash("No había cambios nuevos pendientes para subir.", "ok")
            return redirect(url_for("index"))

        subprocess.run(["git", "commit", "-m", "Actualización de stock desde panel admin"], cwd=BASE_DIR, check=True)
        subprocess.run(["git", "pull", "--rebase", "--autostash"], cwd=BASE_DIR, check=True)
        subprocess.run(["git", "push"], cwd=BASE_DIR, check=True)
        flash("Publicado en GitHub. ZonaAutosArg se actualizará en segundos.", "ok")
    except subprocess.CalledProcessError as e:
        flash(f"Error al ejecutar Git: {e}", "error")

    return redirect(url_for("index"))


if __name__ == "__main__":
    app.run(debug=True, port=5000)