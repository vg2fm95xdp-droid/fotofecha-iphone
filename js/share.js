(function (global) {
  'use strict';

  function isIOS() {
    const ua = navigator.userAgent || '';
    const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return /iPhone|iPad|iPod/i.test(ua) || touchMac;
  }

  function isStandalone() {
    return window.navigator.standalone === true
      || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function canShareFiles(files) {
    if (!files || !files.length) return false;
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      return navigator.canShare({ files });
    } catch {
      return false;
    }
  }

  function buildEmailPayload(items, settings) {
    if (!items || !items.length) {
      return { subject: 'FotoFecha — Fotos con metadatos', body: '' };
    }

    const first = items[0];
    const firstParts = global.FotoFechaExif.formatDateParts(first.meta.date, settings);

    let subject;
    if (items.length === 1) {
      const noteTag = first.note && first.note.trim() ? ` — ${first.note.trim()}` : '';
      subject = `Foto ${firstParts.dayName} ${firstParts.dateFormatted} (${firstParts.timeFormatted})${noteTag}`;
    } else {
      subject = `${items.length} fotos con metadatos — ${firstParts.dayName} ${firstParts.dateFormatted}`;
    }

    const lines = [];
    if (items.length === 1) {
      lines.push('Foto preparada con metadatos verificados (lista para insertar en Microsoft Word):');
      lines.push('');
    } else {
      lines.push(`${items.length} fotos preparadas con metadatos verificados (listas para insertar en Microsoft Word):`);
      lines.push('');
    }

    items.forEach((item, idx) => {
      const parts = global.FotoFechaExif.formatDateParts(item.meta.date, settings);
      const header = items.length > 1 ? `Foto ${idx + 1}: ` : '';
      const fileLabel = item.stampedFile ? item.stampedFile.name : item.meta.originalFileName;
      lines.push(`${header}${parts.primaryLine}`);
      lines.push(`• Archivo: ${fileLabel}`);
      lines.push(`• Origen de fecha: ${item.meta.sourceLabel}`);
      if (item.note && item.note.trim()) {
        lines.push(`• Nota / Proyecto: ${item.note.trim()}`);
      }
      if (settings.showCamera && item.meta.camera) {
        lines.push(`• Cámara: ${item.meta.camera}`);
      }
      if (settings.showGps && item.meta.gps && item.meta.gps.formatted) {
        lines.push(`• GPS: ${item.meta.gps.formatted}`);
      }
      lines.push('');
    });

    lines.push('Generado con FotoFecha.');

    return {
      subject,
      body: lines.join('\n')
    };
  }

  /**
   * Calls navigator.share directly inside a click handler so iOS Safari preserves user gesture.
   */
  async function shareFilesViaOS(files, title, text) {
    if (!canShareFiles(files)) {
      return { fallbackNeeded: true };
    }

    try {
      await navigator.share({ files, title, text });
      return { shared: true };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { cancelled: true };
      }
      // Retry with files only in case target rejects combined title/text/files
      try {
        await navigator.share({ files });
        return { shared: true };
      } catch (err2) {
        if (err2 && err2.name === 'AbortError') {
          return { cancelled: true };
        }
        return { fallbackNeeded: true, error: err2 || err };
      }
    }
  }

  function openMailto(to, subject, body) {
    const recipient = encodeURIComponent(String(to || '').trim());
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body) params.push(`body=${encodeURIComponent(body)}`);
    const query = params.length ? `?${params.join('&')}` : '';
    const href = `mailto:${recipient}${query}`;

    const link = document.createElement('a');
    link.href = href;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function downloadFiles(files) {
    if (!files || !files.length) return;
    files.forEach((file, index) => {
      window.setTimeout(() => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, index * 250);
    });
  }

  async function copyImageToClipboard(pngBlobPromise) {
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof global.ClipboardItem !== 'function') {
      throw new Error('Tu navegador no permite copiar imágenes directamente. Usa «Guardar» o «Enviar por Email».');
    }

    // Passing a Promise inside ClipboardItem keeps the user gesture active on Safari
    const mimeItem = new global.ClipboardItem({
      'image/png': Promise.resolve(pngBlobPromise)
    });
    await navigator.clipboard.write([mimeItem]);
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    helper.remove();
    if (!ok) {
      throw new Error('No se pudo copiar el texto.');
    }
  }

  global.FotoFechaShare = {
    isIOS,
    isStandalone,
    canShareFiles,
    buildEmailPayload,
    shareFilesViaOS,
    openMailto,
    downloadFiles,
    copyImageToClipboard,
    copyTextToClipboard
  };
})(window);
