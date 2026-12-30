<p align="center">
  <img src="./apple-touch-icon.png" alt="Icono de FotoFecha" width="112" height="112">
</p>

<h1 align="center">FotoFecha</h1>

<p align="center">
  App web progresiva (PWA) para iPhone que lee automáticamente la <strong>fecha, día de la semana y hora</strong> de los metadatos EXIF de tus fotos, las estampa <strong>dentro de la parte inferior de la foto</strong> —sin GPS ni modelo de cámara— y permite enviarlas por <strong>email</strong> con un toque.
</p>

<p align="center">
  <a href="https://vg2fm95xdp-droid.github.io/fotofecha-iphone/"><strong>Abrir FotoFecha en tu iPhone →</strong></a>
</p>

## Qué hace

- **Lectura automática de fecha y hora EXIF** (JPEG, HEIC/HEIF, PNG y TIFF) usando `exifr` directamente en el dispositivo.
- **Solo fecha y hora:** nunca muestra ni incrusta coordenadas GPS ni el modelo de iPhone/cámara.
- **Estampa integrada dentro de la foto:** no agrega franjas blancas ni extensiones fuera de la imagen; mantiene exactamente las dimensiones originales de tu foto. Incluye 4 estilos: *Inferior limpio*, *Etiqueta oscura*, *Franja translúcida* y *Cámara clásica*, con alineación izquierda, centro o derecha.
- **Conserva solo la fecha EXIF binaria** (`DateTimeOriginal` y `DateTimeDigitized`) dentro del JPEG exportado mediante `piexifjs` (sin `Make`, `Model` ni `GPS`).
- **Soporte por lotes:** sube una o varias fotos a la vez y envíalas juntas por correo.
- **Envío directo por email:** en iPhone abre la hoja nativa para adjuntar la(s) foto(s) a **Mail**, **Gmail** u **Outlook**; en escritorio descarga la(s) foto(s) y abre tu cliente de correo con el asunto y resumen ya escritos.
- **Botón «Copiar para Word»:** copia la imagen directamente al portapapeles para pegarla en Microsoft Word o en un correo.
- **100% privada y sin conexión:** todo el procesamiento ocurre localmente en tu teléfono; ninguna foto sale a servidores externos.

## Cómo instalarla en tu iPhone

1. Abre **[https://vg2fm95xdp-droid.github.io/fotofecha-iphone/](https://vg2fm95xdp-droid.github.io/fotofecha-iphone/)** en **Safari**.
2. Toca el botón **Compartir** (cuadro con flecha hacia arriba).
3. Elige **«Añadir a pantalla de inicio»** y pulsa **Añadir**.

Listo: quedará instalada con su icono personalizado de FotoFecha y abrirá a pantalla completa incluso sin internet en el trabajo.
