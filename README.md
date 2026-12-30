<p align="center">
  <img src="./apple-touch-icon.png" alt="Icono de FotoFecha" width="112" height="112">
</p>

<h1 align="center">FotoFecha</h1>

<p align="center">
  App web progresiva (PWA) para iPhone que lee automáticamente la <strong>fecha, día de la semana y hora</strong> de los metadatos EXIF de tus fotos, los estampa con un formato limpio para <strong>Microsoft Word</strong> y permite enviarlas por <strong>email</strong> con un toque.
</p>

<p align="center">
  <a href="https://vg2fm95xdp-droid.github.io/fotofecha-iphone/"><strong>Abrir FotoFecha en tu iPhone →</strong></a>
</p>

## Qué hace

- **Lectura automática de metadatos EXIF** (JPEG, HEIC/HEIF, PNG y TIFF) usando `exifr` directamente en el dispositivo.
- **Muestra día, fecha, hora, cámara y GPS** (si está disponible) sin tener que escribir nada a mano.
- **Estampa limpia pensada para Word:** el estilo predeterminado *Pie para Word* agrega una franja blanca elegante debajo de la foto para no tapar el contenido del trabajo. También incluye *Pie oscuro*, *Sello en esquina* y *Cámara clásica*.
- **Conserva los metadatos EXIF binarios** (`DateTimeOriginal`, `DateTimeDigitized`, marca/modelo de cámara y GPS opcional) dentro del archivo JPEG exportado mediante `piexifjs`.
- **Soporte por lotes:** sube una o varias fotos a la vez y envíalas juntas por correo.
- **Envío directo por email:** en iPhone abre la hoja nativa para adjuntar la(s) foto(s) a **Mail**, **Gmail** u **Outlook**; en escritorio descarga la(s) foto(s) y abre tu cliente de correo con el asunto y resumen ya escritos.
- **Botón «Copiar para Word»:** copia la imagen directamente al portapapeles para pegarla en Microsoft Word o en un correo.
- **100% privada y sin conexión:** todo el procesamiento ocurre localmente en tu teléfono; ninguna foto sale a servidores externos.

## Cómo instalarla en tu iPhone

1. Abre **[https://vg2fm95xdp-droid.github.io/fotofecha-iphone/](https://vg2fm95xdp-droid.github.io/fotofecha-iphone/)** en **Safari**.
2. Toca el botón **Compartir** (cuadro con flecha hacia arriba).
3. Elige **«Añadir a pantalla de inicio»** y pulsa **Añadir**.

Listo: quedará instalada con su icono personalizado de FotoFecha y abrirá a pantalla completa incluso sin internet en el trabajo.

## Nota sobre GPS en iPhone

Al seleccionar fotos desde la fototeca de iPhone, si quieres incluir también las coordenadas GPS, toca **Opciones** abajo en el selector de fotos y activa **Ubicación** antes de pulsar **Listo**.
